import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AppData } from '../../data/appData'
import { useGroupData } from '../../data/groupData'
import { supabase } from '../../lib/supabase'
import { BackHeader, Empty, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './more.module.css'

const KINDS = [
  { id: 'bug', label: 'Bug' },
  { id: 'idea', label: 'Idea' },
  { id: 'other', label: 'Other' },
] as const
type Kind = (typeof KINDS)[number]['id']
const STATUSES = ['new', 'planned', 'done', 'wont_do'] as const
const STATUS_LABEL: Record<string, string> = { new: 'New', planned: 'Planned', done: 'Done', wont_do: 'Won’t do' }
const REPO = 'https://github.com/TheBalahkay/workout-tracker'

async function listFeedback() {
  const { data, error } = await supabase.from('feedback').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Send feedback; admins also triage everything and turn items into GitHub issues. */
export function Feedback({ data, onBack }: { data: AppData; onBack: () => void }) {
  const queryClient = useQueryClient()
  const feedback = useQuery({ queryKey: ['feedback'], queryFn: listFeedback })
  const group = useGroupData(data.profile.is_admin)
  const [kind, setKind] = useState<Kind>('idea')
  const [body, setBody] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<string>('new')
  const isAdmin = data.profile.is_admin
  const names = new Map((group.data?.profiles ?? []).map((p) => [p.id, p.display_name]))
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['feedback'] })

  async function submit() {
    setBusy(true)
    const { error } = await supabase.from('feedback').insert({
      profile_id: data.profile.id,
      kind,
      body: body.trim(),
      context: `${navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.userAgent.includes('Android') ? 'Android' : 'Desktop'} · ${window.matchMedia('(display-mode: standalone)').matches ? 'home-screen app' : 'browser'}`,
    })
    setBusy(false)
    if (error) return alert('Couldn’t send — check your connection and try again.')
    setBody('')
    setSent(true)
    void refresh()
  }

  async function setStatus(id: string, status: string) {
    await supabase.from('feedback').update({ status }).eq('id', id)
    void refresh()
  }

  const all = feedback.data ?? []
  const mine = all.filter((f) => f.profile_id === data.profile.id)
  const triage = all.filter((f) => filter === 'all' || f.status === filter)

  return (
    <div>
      <BackHeader title="Feedback" onBack={onBack} />
      <p className={styles.hint}>Found a bug or have an idea? Tell us — it goes straight to the build list.</p>

      <Section>
        <Segmented options={KINDS} value={kind} onChange={setKind} />
        <textarea
          className={`${ui.input} ${styles.textarea}`}
          style={{ minHeight: 120 }}
          maxLength={2000}
          placeholder={
            kind === 'bug'
              ? 'What happened, and what did you expect? Which screen?'
              : 'What would make Iron better for you?'
          }
          value={body}
          onChange={(e) => {
            setBody(e.target.value)
            setSent(false)
          }}
        />
        <button type="button" className={ui.primary} disabled={!body.trim() || busy} onClick={submit}>
          {busy ? 'Sending…' : 'Send feedback'}
        </button>
        {sent && <p className={styles.ok}>Thanks — got it.</p>}
      </Section>

      {!isAdmin && mine.length > 0 && (
        <Section title="Your feedback">
          <div className={ui.list}>
            {mine.map((f) => (
              <div key={f.id} className={ui.card}>
                <p className={styles.feedbackMeta}>
                  <span className={`${ui.chip} ${ui.chipMuted}`}>{f.kind}</span>
                  <span className={ui.muted}>{f.created_at.slice(0, 10)}</span>
                  <span className={`${ui.chip} ${f.status === 'done' ? ui.chipLevel : ui.chipMuted}`}>
                    {STATUS_LABEL[f.status]}
                  </span>
                </p>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {isAdmin && (
        <Section title={`Triage · ${all.filter((f) => f.status === 'new').length} new`}>
          <Segmented
            options={[...STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s] })), { id: 'all', label: 'All' }]}
            value={filter}
            onChange={setFilter}
          />
          {triage.length === 0 && <Empty>Nothing here.</Empty>}
          <div className={ui.list}>
            {triage.map((f) => {
              const who = names.get(f.profile_id) ?? 'Someone'
              const title = `[${f.kind}] ${f.body.split('\n')[0].slice(0, 70)}`
              const issueBody = `${f.body}\n\n---\nFrom ${who} via in-app feedback, ${f.created_at.slice(0, 10)}${f.context ? ` (${f.context})` : ''}.`
              const issueUrl = `${REPO}/issues/new?${new URLSearchParams({ title, body: issueBody, labels: f.kind === 'bug' ? 'bug' : 'enhancement' })}`
              return (
                <div key={f.id} className={`${ui.card} ${styles.form}`}>
                  <p className={styles.feedbackMeta}>
                    <span className={`${ui.chip} ${ui.chipMuted}`}>{f.kind}</span>
                    <strong>{who}</strong>
                    <span className={ui.muted}>{f.created_at.slice(0, 10)}</span>
                  </p>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{f.body}</p>
                  {f.context && <p className={ui.muted}>{f.context}</p>}
                  <div className={ui.grid2}>
                    <select
                      className={ui.select}
                      value={f.status}
                      onChange={(e) => setStatus(f.id, e.target.value)}
                      aria-label="Status"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                    <a
                      className={`${ui.secondary} ${styles.bigLink}`}
                      href={issueUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => f.status === 'new' && setStatus(f.id, 'planned')}
                    >
                      Make issue ↗
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
          <p className={styles.hint}>
            “Make issue” opens a pre-filled GitHub issue (the repo is public, so check it before posting) and marks the
            item planned.
          </p>
        </Section>
      )}
    </div>
  )
}
