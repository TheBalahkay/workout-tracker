import { useState } from 'react'
import type { AppData, AppIndex } from '../../data/appData'
import { supabase } from '../../lib/supabase'
import { Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import type { Insights } from '../../data/insights'
import { CHANGELOG } from '../../content/changelog'
import { WhatsNew } from '../../ui/WhatsNew'
import { Coach } from './Coach'
import { Customize } from './Customize'
import { Exercises } from './Exercises'
import { Feedback } from './Feedback'
import { Invites } from './Invites'
import { Me } from './Me'
import { Recovery } from './Recovery'
import { Resources } from './Resources'
import { Learn } from './Learn'
import { Routines } from './Routines'
import styles from './more.module.css'

export type MorePage =
  | 'menu'
  | 'me'
  | 'feedback'
  | 'customize'
  | 'resources'
  | 'invites'
  | 'coach'
  | 'recovery'
  | 'routines'
  | 'exercises'
  | 'learn'

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  email: string
  /** Page to open on mount (e.g. Progress's level bar opens Me). */
  initialPage?: MorePage
}

interface Item {
  id: MorePage | 'news'
  title: string
  sub: string
}

export function More({ data, index, insights, email, initialPage = 'menu' }: Props) {
  const [page, setPage] = useState<MorePage>(initialPage)
  const [showNews, setShowNews] = useState(false)
  const back = () => {
    setPage('menu')
    window.scrollTo({ top: 0 })
  }

  if (page === 'me') return <Me data={data} insights={insights} email={email} onBack={back} />
  if (page === 'coach') return <Coach data={data} index={index} insights={insights} onBack={back} />
  if (page === 'feedback') return <Feedback data={data} onBack={back} />
  if (page === 'customize') return <Customize onBack={back} />
  if (page === 'resources') return <Resources data={data} onBack={back} />
  if (page === 'invites') return <Invites data={data} onBack={back} />
  if (page === 'recovery') return <Recovery data={data} onBack={back} />
  if (page === 'routines') return <Routines data={data} index={index} onBack={back} />
  if (page === 'exercises') return <Exercises data={data} index={index} onBack={back} />
  if (page === 'learn') return <Learn onBack={back} />

  const sections: { title: string; items: Item[] }[] = [
    {
      title: 'You',
      items: [
        { id: 'me', title: 'Me', sub: 'Level, stats, achievements and your profile' },
        { id: 'customize', title: 'Customize', sub: 'Color themes' },
      ],
    },
    {
      title: 'Training',
      items: [
        { id: 'routines', title: 'Routines & split', sub: 'Rotation order, edit or create routines, copy a friend’s' },
        { id: 'exercises', title: 'Exercise library', sub: 'Add exercises, targets, increments, form cues' },
        { id: 'recovery', title: 'Recovery', sub: 'Private recovery paths and pain check-ins' },
      ],
    },
    {
      title: 'Learn',
      items: [
        { id: 'learn', title: 'Learn', sub: 'New to lifting? Start here' },
        { id: 'resources', title: 'Resources', sub: 'Videos, articles and programs worth your time' },
        { id: 'coach', title: 'Coach with Gemini', sub: 'Copy a coaching prompt built from your training' },
      ],
    },
    {
      title: 'App',
      items: [
        { id: 'news', title: 'What’s new', sub: 'Release notes for every update' },
        {
          id: 'feedback',
          title: 'Send feedback',
          sub: data.profile.is_admin ? 'Report a bug or idea · triage everyone’s' : 'Report a bug or share an idea',
        },
        ...(data.profile.is_admin
          ? [{ id: 'invites' as const, title: 'Invite friends', sub: 'Admin · manage who can sign in' }]
          : []),
      ],
    },
  ]

  return (
    <div>
      {sections.map((section) => (
        <Section key={section.title} title={section.title}>
          <div className={ui.list}>
            {section.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={ui.row}
                onClick={() => {
                  if (item.id === 'news') return setShowNews(true)
                  setPage(item.id)
                  window.scrollTo({ top: 0 })
                }}
              >
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{item.title}</span>
                  <span className={ui.muted}>{item.sub}</span>
                </div>
                <span className={styles.chevron}>›</span>
              </button>
            ))}
          </div>
        </Section>
      ))}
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
