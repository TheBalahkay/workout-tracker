import { Suspense, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { SignIn } from './auth/SignIn'
import { supabase } from './lib/supabase'
import { useAuth, type Profile } from './auth/useAuth'
import { buildIndex, useAppData, type Session } from './data/appData'
import { buildInsights } from './data/insights'
import { History } from './screens/History'
import { More, type MorePage } from './screens/more/More'
import { Today } from './screens/Today'
import { SupportLink } from './ui/SupportLink'
import { unseenReleases } from './content/changelog'
import { WhatsNew } from './ui/WhatsNew'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { UpdatePrompt } from './ui/UpdatePrompt'
import { lazyWithReload } from './lazyWithReload'
import { editSessionDraft, useDraft } from './workout/draft'
import { flushOutbox, pendingCount } from './workout/save'
import { Summary } from './workout/Summary'
import { WorkoutScreen, type WorkoutResult } from './workout/WorkoutScreen'
import styles from './App.module.css'

// Chart-heavy tabs load on demand so the logging flow stays small and fast.
const Progress = lazyWithReload(() => import('./screens/progress/Progress'))
const Group = lazyWithReload(() => import('./screens/group/Group'))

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
    return (
      <div className={styles.message}>
        <p>
          {auth.error ??
            `${auth.session.user.email ?? 'This account'} isn’t on the invite list yet. Ask whoever invited you for an invite link, open it, then sign in again.`}
        </p>
        <button type="button" className={styles.signOut} onClick={() => void supabase.auth.signOut()}>
          Sign out
        </button>
      </div>
    )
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
  // Which More page opens when the More tab mounts (the tab bar always lands on the menu).
  const [morePage, setMorePage] = useState<MorePage>('menu')
  const [result, setResult] = useState<WorkoutResult | null>(null)
  const { data, error, refetch } = useAppData(profile.id)
  const index = useMemo(() => (data ? buildIndex(data) : null), [data])
  const insights = useMemo(() => (data && index ? buildInsights(data, index) : null), [data, index])
  const draft = useDraft()
  const outbox = useOutboxSync()
  const [releases, setReleases] = useState(unseenReleases)
  const inWorkout = !!draft && !result
  const current = TABS.find((t) => t.id === tab)!

  const editSession = (session: Session) => {
    if (!data) return
    if (draft && !confirm('You have a workout in progress. Replace it with this one?')) return
    const title = session.routine?.name ?? 'Workout'
    const bodyWeight = data.bodyWeights.find((b) => b.measured_on === session.performed_on)?.weight_lbs ?? null
    editSessionDraft(session, data, title, bodyWeight)
    setResult(null)
    setTab('today')
  }

  function renderTab() {
    if (!data || !index || !insights) return <Loading error={error} onRetry={() => void refetch()} />
    switch (tab) {
      case 'today':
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
        return (
          <Today
            profileId={profile.id}
            name={data.profile.display_name}
            data={data}
            index={index}
            pendingSync={outbox.pending}
          />
        )
      case 'history':
        return <History data={data} index={index} insights={insights} onEdit={editSession} />
      case 'progress':
        return (
          <Progress
            data={data}
            index={index}
            insights={insights}
            onOpenMe={() => {
              setMorePage('me')
              setTab('more')
              window.scrollTo({ top: 0 })
            }}
          />
        )
      case 'group':
        return <Group data={data} index={index} onStartWorkout={() => setTab('today')} />
      case 'more':
        return <More data={data} index={index} insights={insights} email={email} initialPage={morePage} />
    }
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{tab === 'today' && draft ? 'Workout' : current.label}</h1>
      </header>

      <main className={styles.main}>
        <ErrorBoundary>
          <Suspense fallback={<p className={styles.placeholder}>Loading…</p>}>{renderTab()}</Suspense>
        </ErrorBoundary>
        {!(tab === 'today' && draft && !result) && <SupportLink />}
      </main>

      <UpdatePrompt />
      {releases.length > 0 && !inWorkout && <WhatsNew releases={releases} onClose={() => setReleases([])} />}

      <nav className={styles.tabbar} aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.tab}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => {
              setTab(t.id)
              setMorePage('menu')
              window.scrollTo({ top: 0 })
            }}
          >
            <span className={styles.tabIcon} aria-hidden="true">
              {t.icon}
            </span>
            {t.label}
            {t.id === 'today' && draft && tab !== 'today' && (
              <span className={styles.badge} aria-label="Workout in progress" />
            )}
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
