import { useState } from 'react'
import type { AppData, AppIndex } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { supabase } from '../../lib/supabase'
import { BackHeader, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import type { Insights } from '../../data/insights'
import { SupportLink } from '../../ui/SupportLink'
import { Coach } from './Coach'
import { Exercises } from './Exercises'
import { Invites } from './Invites'
import { Rehab } from './Rehab'
import { Learn } from './Learn'
import { Routines } from './Routines'
import styles from './more.module.css'

type Page = 'menu' | 'invites' | 'coach' | 'rehab' | 'routines' | 'exercises' | 'profile' | 'learn'

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  email: string
}

export function More({ data, index, insights, email }: Props) {
  const [page, setPage] = useState<Page>('menu')
  const back = () => setPage('menu')

  if (page === 'coach') return <Coach data={data} index={index} insights={insights} onBack={back} />
  if (page === 'invites') return <Invites data={data} onBack={back} />
  if (page === 'rehab') return <Rehab data={data} onBack={back} />
  if (page === 'routines') return <Routines data={data} index={index} onBack={back} />
  if (page === 'exercises') return <Exercises data={data} index={index} onBack={back} />
  if (page === 'profile') return <Profile data={data} email={email} onBack={back} />
  if (page === 'learn') return <Learn onBack={back} />

  const items: { id: Page; title: string; sub: string }[] = [
    { id: 'coach', title: 'Coach with Gemini', sub: 'Copy a coaching prompt built from your training' },
    { id: 'rehab', title: 'Rehab & pain', sub: 'Private rehab ladders with comfort check-ins' },
    { id: 'routines', title: 'Routines & split', sub: 'Rotation order, edit or create routines, copy a friend’s' },
    { id: 'exercises', title: 'Exercise library', sub: 'Add exercises, targets, increments, form cues' },
    { id: 'profile', title: 'Profile', sub: 'Name, sex, height — used for standards and BMR' },
    { id: 'learn', title: 'Learn', sub: 'Progressive overload, e1RM, reading your charts' },
    ...(data.profile.is_admin
      ? [{ id: 'invites' as const, title: 'Invite friends', sub: 'Admin · manage who can sign in' }]
      : []),
  ]

  return (
    <div>
      <Section>
        <div className={ui.list}>
          {items.map((item) => (
            <button key={item.id} type="button" className={ui.row} onClick={() => setPage(item.id)}>
              <div className={styles.menuText}>
                <span className={styles.menuTitle}>{item.title}</span>
                <span className={ui.muted}>{item.sub}</span>
              </div>
              <span className={styles.chevron}>›</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Account">
        <div className={ui.card}>
          <p className={styles.menuTitle}>{data.profile.display_name}</p>
          <p className={ui.muted}>{email}</p>
        </div>
        <button type="button" className={ui.secondary} onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </Section>
      <SupportLink />
    </div>
  )
}

function Profile({ data, email, onBack }: { data: AppData; email: string; onBack: () => void }) {
  const p = data.profile
  const [name, setName] = useState(p.display_name)
  const [sex, setSex] = useState(p.sex ?? '')
  const [height, setHeight] = useState(p.height_in?.toString() ?? '')
  const [birthYear, setBirthYear] = useState(p.birth_year?.toString() ?? '')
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
