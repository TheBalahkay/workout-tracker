import { useState } from 'react'
import { profileDisplay, withProfileDisplay, type AppData } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { BackHeader } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './more.module.css'

/** Name, bio, what friends can see, and the body stats used for standards and BMR. */
export function EditProfile({ data, email, onBack }: { data: AppData; email: string; onBack: () => void }) {
  const p = data.profile
  const [name, setName] = useState(p.display_name)
  const [sex, setSex] = useState(p.sex ?? '')
  const [height, setHeight] = useState(p.height_in?.toString() ?? '')
  const [birthYear, setBirthYear] = useState(p.birth_year?.toString() ?? '')
  const [bio, setBio] = useState(p.bio ?? '')
  const [showSplit, setShowSplit] = useState(p.show_split)
  const display = profileDisplay(p.preferences)
  const [showStats, setShowStats] = useState(display.showStats)
  const [showTracks, setShowTracks] = useState(display.showTracks)
  const save = useApi(api.updateProfile)

  return (
    <div>
      <BackHeader title="Profile" onBack={onBack} />
      <div className={styles.form}>
        <label className={ui.label}>
          Display name (shown to friends)
          <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className={ui.label}>
          Bio (shown on your profile)
          <textarea
            className={`${ui.input} ${styles.textarea}`}
            maxLength={280}
            placeholder="Goals, current focus, favourite lift…"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </label>
        <fieldset className={styles.fieldset}>
          <legend className={ui.label}>Friends can see on my profile</legend>
          <label className={styles.check}>
            <input type="checkbox" checked={showSplit} onChange={(e) => setShowSplit(e.target.checked)} />
            My current split
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={showStats} onChange={(e) => setShowStats(e.target.checked)} />
            My stat web (Push / Pull / Legs / Core / Engine / Consistency)
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={showTracks} onChange={(e) => setShowTracks(e.target.checked)} />
            My activity tracks (landmark climbs)
          </label>
          <p className={ui.muted}>Pick showcased badges in Me → Achievements.</p>
        </fieldset>
        <label className={ui.label}>
          Sex (for strength standards and BMR)
          <select className={ui.select} value={sex} onChange={(e) => setSex(e.target.value)}>
            <option value="">Not set</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
        <div className={ui.grid2}>
          <label className={ui.label}>
            Height (inches)
            <input
              className={ui.input}
              inputMode="decimal"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </label>
          <label className={ui.label}>
            Birth year
            <input
              className={ui.input}
              inputMode="numeric"
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
            />
          </label>
        </div>
        <p className={ui.muted}>{email}</p>
        <button
          type="button"
          className={ui.primary}
          disabled={!name.trim() || save.isPending}
          onClick={() =>
            save.mutate(
              [
                p.id,
                {
                  display_name: name.trim(),
                  bio: bio.trim() || null,
                  show_split: showSplit,
                  preferences: withProfileDisplay(p.preferences, { showStats, showTracks }),
                  sex: sex === 'male' || sex === 'female' ? sex : null,
                  height_in: height ? Number(height) : null,
                  birth_year: birthYear ? Number(birthYear) : null,
                },
              ],
              { onSuccess: onBack },
            )
          }
        >
          Save
        </button>
        {save.isError && <p className={styles.error}>Couldn’t save — check the values and try again.</p>}
      </div>
    </div>
  )
}
