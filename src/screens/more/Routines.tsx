import { useState } from 'react'
import type { AppData, AppIndex, Routine } from '../../data/appData'
import { useGroupData } from '../../data/groupData'
import { api, useApi } from '../../data/mutations'
import { plural } from '../../domain/format'
import { BackHeader, Empty, RoutineTags, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { RoutineEditor } from './RoutineEditor'
import styles from './more.module.css'

interface Props {
  data: AppData
  index: AppIndex
  onBack: () => void
}

export function Routines({ data, index, onBack }: Props) {
  const [editing, setEditing] = useState<Routine | 'new' | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const rotationApi = useApi(api.setRotation)
  const copyApi = useApi(api.saveRoutine)
  const group = useGroupData()

  if (editing) {
    return (
      <RoutineEditor
        data={data}
        index={index}
        routine={editing === 'new' ? null : editing}
        onDone={() => setEditing(null)}
      />
    )
  }

  const rotation = data.routines
    .filter((r) => r.rotation_position !== null)
    .sort((a, b) => a.rotation_position! - b.rotation_position!)
  const outside = data.routines.filter((r) => r.rotation_position === null)
  const ids = rotation.map((r) => r.id)
  const setRotation = (next: string[]) => rotationApi.mutate([next])
  const move = (i: number, dir: -1 | 1) => {
    const next = [...ids]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setRotation(next)
  }

  const allTags = [...new Set(data.routines.flatMap((r) => r.tags))].sort()
  const visible = tag ? data.routines.filter((r) => r.tags.includes(tag)) : data.routines
  const friends = (group.data?.routines ?? []).filter((r) => r.owner_id !== data.profile.id)
  const ownerName = new Map((group.data?.profiles ?? []).map((p) => [p.id, p.display_name]))

  return (
    <div>
      <BackHeader title="Routines" onBack={onBack} />

      <Section title="Your split (in order)">
        {rotation.length === 0 && <Empty>Add routines below to build your rotation.</Empty>}
        <ol className={styles.rotation}>
          {rotation.map((r, i) => (
            <li key={r.id} className={styles.rotationRow}>
              <span className={styles.rotationNo}>{String.fromCharCode(65 + i)}</span>
              <span className={styles.rotationName}>{r.name}</span>
              <button
                type="button"
                disabled={i === 0 || rotationApi.isPending}
                onClick={() => move(i, -1)}
                aria-label={`Move ${r.name} up`}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === rotation.length - 1 || rotationApi.isPending}
                onClick={() => move(i, 1)}
                aria-label={`Move ${r.name} down`}
              >
                ↓
              </button>
              <button
                type="button"
                disabled={rotationApi.isPending}
                onClick={() => setRotation(ids.filter((id) => id !== r.id))}
                aria-label={`Remove ${r.name} from the split`}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
        {outside.length > 0 && (
          <>
            <p className={styles.hint}>Not in the split:</p>
            <div className={ui.list}>
              {outside.map((r) => (
                <div key={r.id} className={styles.outsideRow}>
                  <span className={styles.rotationName}>{r.name}</span>
                  <button
                    type="button"
                    className={ui.secondary}
                    disabled={rotationApi.isPending}
                    onClick={() => setRotation([...ids, r.id])}
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {rotationApi.isError && <p className={styles.error}>Couldn’t update the split — try again.</p>}
        <p className={styles.hint}>Today suggests the next routine in this order, wrapping around.</p>
      </Section>

      <Section
        title="Your routines"
        action={
          <button type="button" className={styles.linkButton} onClick={() => setEditing('new')}>
            + New
          </button>
        }
      >
        {allTags.length > 0 && (
          <div className={styles.tagFilter}>
            <button
              type="button"
              className={`${ui.chip} ${tag === null ? ui.chipLevel : ui.chipMuted}`}
              onClick={() => setTag(null)}
            >
              All
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                type="button"
                className={`${ui.chip} ${tag === t ? ui.chipLevel : ui.chipMuted}`}
                onClick={() => setTag(tag === t ? null : t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <div className={ui.list}>
          {visible.map((r) => (
            <button key={r.id} type="button" className={ui.row} onClick={() => setEditing(r)}>
              <div className={styles.menuText}>
                <span className={styles.menuTitle}>{r.name}</span>
                <RoutineTags tags={r.tags} />
                <span className={ui.muted}>
                  {r.routine_items.map((it) => index.exercisesById.get(it.exercise_id)?.name).join(' · ') ||
                    'No exercises yet'}
                </span>
              </div>
              <span className={styles.chevron}>›</span>
            </button>
          ))}
        </div>
      </Section>

      {friends.length > 0 && (
        <Section title="Friends’ routines">
          <div className={ui.list}>
            {friends.map((r) => (
              <div key={r.id} className={ui.row}>
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{r.name}</span>
                  <RoutineTags tags={r.tags} />
                  <span className={ui.muted}>
                    by {ownerName.get(r.owner_id) ?? 'a friend'} · {plural(r.routine_items.length, 'exercise')}
                  </span>
                </div>
                <button
                  type="button"
                  className={ui.secondary}
                  disabled={copyApi.isPending}
                  onClick={() =>
                    copyApi.mutate([
                      {
                        name: `${r.name} (copy)`,
                        notes: r.notes,
                        tags: r.tags,
                        forked_from: r.id,
                        items: r.routine_items.map(({ exercise_id, set_count, target_reps, superset_group }) => ({
                          exercise_id,
                          set_count,
                          target_reps,
                          superset_group,
                        })),
                      },
                    ])
                  }
                >
                  Copy
                </button>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
