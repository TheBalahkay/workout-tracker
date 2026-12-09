import { useState } from 'react'
import { profileDisplay, withProfileDisplay, type AppData, type AppIndex } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { supabase } from '../../lib/supabase'
import { BackHeader, Section, WipBadge } from '../../ui/common'
import ui from '../../ui/common.module.css'
import type { Insights } from '../../data/insights'
import { CHANGELOG } from '../../content/changelog'
import { WhatsNew } from '../../ui/WhatsNew'
import { Coach } from './Coach'
import { Customize } from './Customize'
import { Exercises } from './Exercises'
import { Feedback } from './Feedback'
import { Invites } from './Invites'
import { Rehab } from './Rehab'
import { Resources } from './Resources'
import { Learn } from './Learn'
import { Routines } from './Routines'
import styles from './more.module.css'

type Page =
  | 'menu'
  | 'feedback'
  | 'customize'
  | 'resources'
  | 'invites'
  | 'coach'
  | 'rehab'
  | 'routines'
  | 'exercises'
  | 'profile'
  | 'learn'

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  email: string
}

export function More({ data, index, insights, email }: Props) {
  const [page, setPage] = useState<Page>('menu')
  const [showNews, setShowNews] = useState(false)
  const back = () => setPage('menu')

  if (page === 'coach') return <Coach data={data} index={index} insights={insights} onBack={back} />
  if (page === 'feedback') return <Feedback data={data} onBack={back} />
  if (page === 'customize') return <Customize onBack={back} />
  if (page === 'resources') return <Resources data={data} onBack={back} />
  if (page === 'invites') return <Invites data={data} onBack={back} />
  if (page === 'rehab') return <Rehab data={data} onBack={back} />
  if (page === 'routines') return <Routines data={data} index={index} onBack={back} />
  if (page === 'exercises') return <Exercises data={data} index={index} onBack={back} />
  if (page === 'profile') return <Profile data={data} email={email} onBack={back} />
  if (page === 'learn') return <Learn onBack={back} />

  const items: { id: Page; title: string; sub: string; wip?: boolean }[] = [
    { id: 'coach', title: 'Coach with Gemini', sub: 'Copy a coaching prompt built from your training' },
    { id: 'rehab', title: 'Rehab & pain', sub: 'Private rehab ladders with comfort check-ins', wip: true },
    { id: 'routines', title: 'Routines & split', sub: 'Rotation order, edit or create routines, copy a friend’s' },
    { id: 'exercises', title: 'Exercise library', sub: 'Add exercises, targets, increments, form cues' },
    {
      id: 'feedback',
      title: 'Send feedback',
      sub: data.profile.is_admin ? 'Report a bug or idea · triage everyone’s' : 'Report a bug or share an idea',
    },
    { id: 'customize', title: 'Customize', sub: 'Color themes' },
    { id: 'profile', title: 'Profile', sub: 'Name, sex, height — used for standards and BMR' },
    { id: 'learn', title: 'Learn', sub: 'New to lifting? Start here' },
    { id: 'resources', title: 'Resources', sub: 'Videos, articles and programs worth your time' },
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
                <span className={styles.menuTitle}>
                  {item.title} {item.wip && <WipBadge />}
                </span>
                <span className={ui.muted}>{item.sub}</span>
              </div>
              <span className={styles.chevron}>›</span>
            </button>
          ))}
        </div>
      </Section>
      <button
        type="button"
        className={ui.secondary}
        style={{ width: '100%', marginBottom: 20 }}
        onClick={() => setShowNews(true)}
      >
        What’s new in Iron
      </button>
      {showNews && <WhatsNew releases={CHANGELOG} onClose={() => setShowNews(false)} />}
      <Section title="Account">
        <div className={ui.card}>
          <p className={styles.menuTitle}>{data.profile.display_name}</p>
          <p className={ui.muted}>{email}</p>
        </div>
        <button type="button" className={ui.secondary} onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </Section>
    </div>
  )
}

function Profile({ data, email, onBack }: { data: AppData; email: string; onBack: () => void }) {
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
          <p className={ui.muted}>Showcased achievements are picked in Progress → Achievements.</p>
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
