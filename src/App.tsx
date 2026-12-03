import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { SignIn } from './auth/SignIn'
import { useAuth, type Profile } from './auth/useAuth'
import { buildIndex, useAppData } from './data/appData'
import { supabase } from './lib/supabase'
import { Today } from './screens/Today'
import { useDraft } from './workout/draft'
import { flushOutbox, pendingCount } from './workout/save'
import { Summary } from './workout/Summary'
import { WorkoutScreen, type WorkoutResult } from './workout/WorkoutScreen'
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
  if (!auth.profile) {
    return <p className={styles.message}>Your account is signed in but has no profile. Ask Blake to check the invite list.</p>
  }
  return <Shell profile={auth.profile} email={auth.session.user.email ?? ''} />
}

/** Retries workouts that were saved offline, on launch and whenever the connection returns. */
function useOutboxSync() {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(pendingCount)

  useEffect(() => {
    const sync = async () => {
      if ((await flushOutbox()) > 0) void queryClient.invalidateQueries({ queryKey: ['appData'] })
      setPending(pendingCount())
    }
    void sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
  }, [queryClient])

  return { pending, refresh: () => setPending(pendingCount()) }
}

function Shell({ profile, email }: { profile: Profile; email: string }) {
  const [tab, setTab] = useState<TabId>('today')
  const [result, setResult] = useState<WorkoutResult | null>(null)
  const { data, error, refetch } = useAppData(profile.id)
  const index = useMemo(() => (data ? buildIndex(data) : null), [data])
  const draft = useDraft()
  const outbox = useOutboxSync()
  const current = TABS.find((t) => t.id === tab)!

  function renderToday() {
    if (!data || !index) return <Loading error={error} onRetry={() => void refetch()} />
    if (result) return <Summary result={result} onDone={() => setResult(null)} />
    if (draft) {
      return (
        <WorkoutScreen
          draft={draft}
          data={data}
          index={index}
          onFinished={(r) => {
            setResult(r)
            outbox.refresh()
          }}
        />
      )
    }
    return <Today profileId={profile.id} name={profile.display_name} data={data} index={index} pendingSync={outbox.pending} />
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{tab === 'today' && draft ? 'Workout' : current.label}</h1>
      </header>

      <main className={styles.main}>
        {tab === 'today' && renderToday()}
        {tab === 'more' && (
          <section className={styles.account}>
            <p className={styles.accountName}>{profile.display_name}</p>
            <p className={styles.accountEmail}>{email}</p>
            <button type="button" className={styles.signOut} onClick={() => supabase.auth.signOut()}>
              Sign out
            </button>
          </section>
        )}
        {tab !== 'today' && tab !== 'more' && <p className={styles.placeholder}>Coming soon.</p>}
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

function Loading({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  if (!error) return <p className={styles.placeholder}>Loading your training…</p>
  return (
    <div className={styles.message}>
      <p>Couldn't load your data. Check your connection.</p>
      <button type="button" className={styles.signOut} onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
