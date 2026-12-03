import { useState } from 'react'
import { SignIn } from './auth/SignIn'
import { useAuth, type Profile } from './auth/useAuth'
import { supabase } from './lib/supabase'
import styles from './App.module.css'

const TABS = [
  { id: 'today', label: 'Today', icon: '●' },
  { id: 'history', label: 'History', icon: '☰' },
  { id: 'progress', label: 'Progress', icon: '↗' },
  { id: 'group', label: 'Group', icon: '◆' },
  { id: 'more', label: 'More', icon: '⋯' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function App() {
  const auth = useAuth()

  if (auth.status === 'loading') return <div className={styles.splash} aria-busy="true" />
  if (auth.status === 'signed-out') return <SignIn error={auth.error} />
  return <Shell profile={auth.profile} email={auth.session.user.email ?? ''} />
}

function Shell({ profile, email }: { profile: Profile | null; email: string }) {
  const [tab, setTab] = useState<TabId>('today')
  const current = TABS.find((t) => t.id === tab)!

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{current.label}</h1>
      </header>

      <main className={styles.main}>
        {tab === 'more' ? (
          <section className={styles.account}>
            <p className={styles.accountName}>{profile?.display_name ?? email}</p>
            <p className={styles.accountEmail}>{email}</p>
            <button type="button" className={styles.signOut} onClick={() => supabase.auth.signOut()}>
              Sign out
            </button>
          </section>
        ) : (
          <p className={styles.placeholder}>
            Welcome{profile ? `, ${profile.display_name}` : ''}. This screen is coming soon.
          </p>
        )}
      </main>

      <nav className={styles.tabbar} aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.tab}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <span className={styles.tabIcon} aria-hidden="true">
              {t.icon}
            </span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
