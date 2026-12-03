#!/usr/bin/env python3
"""One-time import of the legacy Google Sheet (downloaded as .xlsx) into Supabase.

Usage:
    python3 scripts/import_sheet.py "archive/Workout Log App DB.xlsx" archive/import.sql
    NODE_USE_SYSTEM_CA=1 npx -y supabase@2.122.1 db query --linked -f archive/import.sql

Writes SQL only; it never talks to the database itself. The output contains personal data and must
stay in archive/ (gitignored). IDs are deterministic (uuid5), so re-running is safe.

Legacy cardio (the Conditioning tab) is intentionally not imported yet — cardio is being redesigned.
"""

import re
import sys
import uuid
import zipfile
import datetime as dt
import xml.etree.ElementTree as ET
from collections import defaultdict

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
ID_NAMESPACE = uuid.UUID("6d1f5a52-4c1b-4f0e-9a43-6f0b3f1e2a77")
OWNER_EMAIL = "balahkay.b@gmail.com"
DISPLAY_NAMES = {"balahkay.b@gmail.com": "Blake", "victor.r.howard@gmail.com": "Victor"}
ROTATION = {"A": 1, "C": 2, "D": 3}
MUSCLE_FIXES = {"lays": "Lats", "calves": "Calves"}

# Legacy Log columns (0-based)
DATE, USER, EXERCISE, BODY_WT, NOTES = 0, 1, 2, 3, 12
SET_COLS = [(4, 5, 6), (7, 8, 9), (16, 17, 18), (19, 20, 21), (22, 23, 24)]


def read_xlsx(path):
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = {}
    for s in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS):
        target = rels[s.get(f"{{{NS['r']}}}id")].lstrip("/")
        path_ = target if target.startswith("xl/") else f"xl/{target}"
        rows = []
        for row in ET.fromstring(z.read(path_)).iter(f"{{{NS['m']}}}row"):
            vals = {}
            for c in row.findall("m:c", NS):
                col = 0
                for ch in re.match(r"[A-Z]+", c.get("r")).group():
                    col = col * 26 + ord(ch) - 64
                v, t = c.find("m:v", NS), c.get("t")
                if t == "s" and v is not None:
                    vals[col - 1] = shared[int(v.text)]
                elif t == "inlineStr":
                    vals[col - 1] = "".join(x.text or "" for x in c.iter(f"{{{NS['m']}}}t"))
                else:
                    vals[col - 1] = v.text if v is not None else ""
            if vals:
                rows.append([vals.get(i, "") for i in range(max(vals) + 1)])
        sheets[s.get("name")] = rows
    return sheets


def cell(row, i):
    return row[i].strip() if i < len(row) and row[i] is not None else ""


def num(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return int(f) if f.is_integer() else f


def excel_date(v):
    n = num(v)
    if n is None:
        return None
    return (dt.date(1899, 12, 30) + dt.timedelta(days=int(n))).isoformat()


def uid(*parts):
    return str(uuid.uuid5(ID_NAMESPACE, "|".join(str(p) for p in parts)))


def sql(v):
    if v is None or v == "":
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "array[" + ", ".join(sql(x) for x in v) + "]::text[]" if v else "'{}'::text[]"
    return "'" + str(v).replace("'", "''") + "'"


def insert(table, cols, rows, conflict, overriding=False):
    if not rows:
        return ""
    values = ",\n  ".join("(" + ", ".join(sql(v) for v in r) + ")" for r in rows)
    override = " overriding system value" if overriding else ""
    return (f"insert into public.{table} ({', '.join(cols)}){override} values\n  {values}\n"
            f"on conflict {conflict} do nothing;\n\n")


def main(xlsx_path, out_path):
    sheets = read_xlsx(xlsx_path)
    log = [r for r in sheets["Log"][1:] if cell(r, USER)]
    workouts = [r for r in sheets["Workouts"][1:] if cell(r, 0)]
    exercises_sheet = [r for r in sheets["Exercises"][1:] if cell(r, 0)]
    settings_sheet = [r for r in sheets["UserSettings"][1:] if cell(r, 0)]

    emails = sorted({cell(r, USER).lower() for r in log} | {cell(r, 4).lower() for r in workouts if cell(r, 4)}
                    | {cell(r, 0).lower() for r in settings_sheet})
    profile_id = {e: uid("profile", e) for e in emails}
    owner = profile_id[OWNER_EMAIL]

    # Exercises — dedupe case-insensitively; first definition wins.
    exercise_rows, exercise_id, ex_meta = [], {}, {}
    def add_exercise(name, target=None, inc=0, unit="lbs", category="strength", muscles="", cues=""):
        key = name.lower()
        if key in exercise_id:
            return
        exercise_id[key] = len(exercise_id) + 1
        groups = [MUSCLE_FIXES.get(m.strip().lower(), m.strip()) for m in muscles.split(",") if m.strip()]
        ex_meta[key] = {"unit": unit, "target": target}
        exercise_rows.append([exercise_id[key], name, unit, category, groups, target, inc, cues or None, owner])

    for r in exercises_sheet:
        add_exercise(cell(r, 0), num(cell(r, 1)), num(cell(r, 2)) or 0, cell(r, 3) or "lbs",
                     (cell(r, 4) or "Strength").lower(), cell(r, 5), cell(r, 6))
    for r in log:
        if cell(r, EXERCISE):
            add_exercise(cell(r, EXERCISE))
    for r in workouts:
        add_exercise(cell(r, 3))

    def ex(name):
        return exercise_id[name.lower()]

    # Personal settings
    settings_rows = []
    for r in settings_sheet:
        name = cell(r, 1)
        if name.lower() not in exercise_id:
            continue
        inc_unit = cell(r, 6)
        settings_rows.append([profile_id[cell(r, 0).lower()], ex(name), num(cell(r, 3)), num(cell(r, 2)),
                              "reps" if inc_unit == "reps" else None, cell(r, 5) or None])

    # Routines
    routine_groups = defaultdict(list)
    for r in workouts:
        creator = (cell(r, 4) or OWNER_EMAIL).lower()
        routine_groups[(cell(r, 0), creator)].append(r)
    routine_rows, item_rows, routine_exercises = [], [], {}
    lateral_raise_targets = {"A": 20, "C": 15}
    for (wid, creator), rs in routine_groups.items():
        rid, pid = uid("routine", creator, wid), profile_id[creator]
        name = next((cell(r, 1) for r in rs if cell(r, 1)), wid)
        rotation = ROTATION.get(wid) if creator == OWNER_EMAIL else None
        routine_rows.append([rid, pid, name, rotation])
        rs.sort(key=lambda r: num(cell(r, 2)) or 0)
        routine_exercises[rid] = (pid, {cell(r, 3).lower() for r in rs})
        for pos, r in enumerate(rs, 1):
            target = lateral_raise_targets.get(wid) if cell(r, 3) == "DB Lateral Raises" else None
            superset = num(cell(r, 5)) or None
            item_rows.append([uid("item", rid, pos), rid, pid, pos, ex(cell(r, 3)),
                              int(num(cell(r, 6)) or 2), target, superset])

    # Sessions, exercises, sets, body weights
    by_day = defaultdict(list)
    body_weights = {}
    for r in log:
        email, day = cell(r, USER).lower(), excel_date(cell(r, DATE))
        if not day:
            continue
        bw = num(cell(r, BODY_WT))
        if bw and (email, day) not in body_weights:
            body_weights[(email, day)] = bw
        if cell(r, EXERCISE):
            by_day[(email, day)].append(r)

    session_rows, sx_rows, set_rows = [], [], []
    for (email, day), rs in sorted(by_day.items(), key=lambda kv: kv[0][1]):
        pid = profile_id[email]
        sid = uid("session", email, day)
        names = {cell(r, EXERCISE).lower() for r in rs}
        best, best_score = None, 0.0
        for rid, (owner_pid, rex) in routine_exercises.items():
            if owner_pid != pid:
                continue
            score = len(names & rex) / len(names | rex)
            if score > best_score:
                best, best_score = rid, score
        session_rows.append([sid, pid, best if best_score >= 0.4 else None, day])
        for pos, r in enumerate(rs, 1):
            name = cell(r, EXERCISE)
            sxid = uid("session_exercise", sid, pos)
            sx_rows.append([sxid, sid, pid, pos, ex(name), cell(r, NOTES) or None])
            timed = ex_meta[name.lower()]["unit"] == "sec"
            set_no = 0
            for reps_c, wt_c, rir_c in SET_COLS:
                reps, wt, rir = num(cell(r, reps_c)), num(cell(r, wt_c)), num(cell(r, rir_c))
                if not reps and not wt:
                    continue
                set_no += 1
                set_rows.append([uid("set", sxid, set_no), sxid, pid, set_no, reps or None,
                                 None if timed or not wt else wt,
                                 int(rir) if rir is not None else None,
                                 int(wt) if timed and wt else None])

    bw_rows = [[profile_id[e], d, w] for (e, d), w in sorted(body_weights.items())]

    out = ["begin;\n\n"]
    out.append(insert("members", ["email"], [[e] for e in emails], "(email)"))
    out.append(insert("profiles", ["id", "email", "display_name", "is_admin"],
                      [[profile_id[e], e, DISPLAY_NAMES.get(e, e.split("@")[0]), e == OWNER_EMAIL] for e in emails],
                      "(id)"))
    out.append(insert("exercises", ["id", "name", "unit", "category", "muscle_groups", "target_reps",
                                    "weight_increment", "cues", "created_by"], exercise_rows, "(id)", overriding=True))
    out.append(f"select setval(pg_get_serial_sequence('public.exercises', 'id'), {len(exercise_id)});\n\n")
    out.append(insert("exercise_settings", ["profile_id", "exercise_id", "target_reps", "weight_increment",
                                            "progression", "cues"], settings_rows, "(profile_id, exercise_id)"))
    out.append(insert("routines", ["id", "owner_id", "name", "rotation_position"], routine_rows, "(id)"))
    out.append(insert("routine_items", ["id", "routine_id", "owner_id", "position", "exercise_id", "set_count",
                                        "target_reps", "superset_group"], item_rows, "(id)"))
    out.append(insert("sessions", ["id", "profile_id", "routine_id", "performed_on"], session_rows, "(id)"))
    out.append(insert("session_exercises", ["id", "session_id", "profile_id", "position", "exercise_id", "notes"],
                      sx_rows, "(id)"))
    out.append(insert("sets", ["id", "session_exercise_id", "profile_id", "set_number", "reps", "weight", "rir",
                               "duration_sec"], set_rows, "(id)"))
    out.append(insert("body_weights", ["profile_id", "measured_on", "weight_lbs"], bw_rows,
                      "(profile_id, measured_on)"))
    out.append("commit;\n")

    with open(out_path, "w") as f:
        f.write("".join(out))

    print(f"members/profiles: {len(emails)}  exercises: {len(exercise_rows)}  settings: {len(settings_rows)}")
    print(f"routines: {len(routine_rows)}  routine items: {len(item_rows)}")
    print(f"sessions: {len(session_rows)}  session exercises: {len(sx_rows)}  sets: {len(set_rows)}  "
          f"body weights: {len(bw_rows)}")
    matched = sum(1 for s in session_rows if s[2])
    print(f"sessions matched to a routine: {matched}/{len(session_rows)}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
