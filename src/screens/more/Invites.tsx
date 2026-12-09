import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { AppData } from '../../data/appData'
import { api } from '../../data/mutations'
import { BackHeader, Empty, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './more.module.css'

const APP_LINK = 'https://thebalahkay.github.io/workout-tracker/'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DAYS = [
  { id: '1', label: '1 day' },
  { id: '7', label: '1 week' },
  { id: '30', label: '30 days' },
] as const
const USES = [
  { id: '1', label: '1 person' },
  { id: '5', label: '5' },
  { id: '20', label: '20' },
] as const

const linkFor = (code: string) => `${APP_LINK}?invite=${code}`

async function share(text: string, onCopied: () => void) {
  if (navigator.share) await navigator.share({ title: 'Iron', text }).catch(() => {})
  else await navigator.clipboard.writeText(text).then(onCopied)
}

/** Admin: shareable sign-up links (expire, limited uses, revocable). */
function InviteLinks({ data }: { data: AppData }) {
  const links = useQuery({ queryKey: ['inviteLinks'], queryFn: api.listInviteLinks })
  const [days, setDays] = useState<(typeof DAYS)[number]['id']>('7')
  const [uses, setUses] = useState<(typeof USES)[number]['id']>('5')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const now = Date.now()
  const live = (links.data ?? []).filter((l) => !l.revoked_at && Date.parse(l.expires_at) > now && l.uses < l.max_uses)
  const message = (code: string) =>
    `Join me on Iron, my workout tracker: ${linkFor(code)}\nOpen the link, then sign in with Google or your email.`

  async function create() {
    setBusy(true)
    setError(null)
    try {
      // iOS only opens the share sheet straight from a tap, so the new link gets its own Share button.
      await api.createInviteLink(data.profile.id, Number(days), Number(uses))
      await links.refetch()
    } catch {
      setError('Couldn’t make a link — try again.')
    }
    setBusy(false)
  }

  return (
    <Section title="Invite link">
      <div className={styles.form}>
        <span className={ui.label}>Works for</span>
        <Segmented options={DAYS} value={days} onChange={setDays} />
        <span className={ui.label}>How many people can join with it</span>
        <Segmented options={USES} value={uses} onChange={setUses} />
        <button type="button" className={ui.primary} disabled={busy} onClick={create}>
          {busy ? 'Making…' : 'Make an invite link'}
        </button>
        {error && <p className={styles.error}>{error}</p>}
      </div>
      {live.length > 0 && (
        <div className={ui.list}>
          {live.map((l) => (
            <div key={l.code} className={ui.row}>
              <div className={styles.menuText}>
                <span className={styles.menuTitle}>
                  {l.uses} of {l.max_uses} joined
                </span>
                <span className={ui.muted}>
                  Expires {new Date(l.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <button
                type="button"
                className={ui.secondary}
                onClick={() => share(message(l.code), () => setCopied(l.code))}
              >
                {copied === l.code ? 'Copied' : 'Share'}
              </button>
              <button
                type="button"
                className={ui.danger}
                onClick={async () => {
                  if (!confirm('Turn this link off? Nobody else can join with it.')) return
                  await api.revokeInviteLink(l.code)
                  await links.refetch()
                }}
              >
                Turn off
              </button>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

/** Admin-only: manage who can sign in. Sign-up is rejected for any email not on this list. */
export function Invites({ data, onBack }: { data: AppData; onBack: () => void }) {
  const members = useQuery({ queryKey: ['members'], queryFn: api.listMembers })
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const who = email.trim() || 'the email I invited'
  const message = `Join me on Iron, my workout tracker: ${APP_LINK}\nSign in with ${who}: tap “Continue with Google” if it’s a Google account, or type it in and tap “Email me a sign-in code”.`

  async function invite() {
    const value = email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(value)) return setError('That doesn’t look like an email address.')
    setBusy(true)
    setError(null)
    try {
      await api.inviteMember(value, data.profile.id)
      await members.refetch()
    } catch (e) {
      setError(
        /duplicate|unique/i.test((e as { message?: string }).message ?? '')
          ? 'Already invited.'
          : 'Couldn’t invite — try again.',
      )
    }
    setBusy(false)
  }

  return (
    <div>
      <BackHeader title="Invite friends" onBack={onBack} />
      <p className={styles.hint}>
        Iron is invite-only. Easiest: make an invite link and text it. Whoever opens it can sign up with Google or an
        emailed code, until the link expires or runs out of uses. Or add one email at a time below. Anyone without
        either is turned away at sign-in.
      </p>

      <InviteLinks data={data} />

      <Section title="Or add one email">
        <div className={styles.form}>
          <input
            className={ui.input}
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="friend@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="button" className={ui.primary} disabled={busy || !email.trim()} onClick={invite}>
            {busy ? 'Adding…' : 'Add to invite list'}
          </button>
          {error && <p className={styles.error}>{error}</p>}
          <button
            type="button"
            className={ui.secondary}
            onClick={async () => {
              if (navigator.share) await navigator.share({ title: 'Iron', text: message }).catch(() => {})
              else await navigator.clipboard.writeText(message).then(() => setCopied(true))
            }}
          >
            {copied ? 'Message copied' : 'Share invite message'}
          </button>
        </div>
      </Section>

      <Section title={`On the list · ${members.data?.length ?? '…'}`}>
        {members.isError && <Empty>Only admins can see the invite list.</Empty>}
        <div className={ui.list}>
          {(members.data ?? []).map((m) => (
            <div key={m.email} className={ui.row}>
              <div className={styles.menuText}>
                <span className={styles.menuTitle}>{m.name ?? m.email}</span>
                <span className={ui.muted}>
                  {m.name ? `${m.email} · ` : ''}
                  {m.joined ? 'Joined' : `Invited ${m.added_at.slice(0, 10)} · hasn’t signed in yet`}
                </span>
              </div>
              {m.email !== data.profile.email && (
                <button
                  type="button"
                  className={ui.danger}
                  onClick={async () => {
                    if (
                      !confirm(`Remove ${m.email}? They can’t sign up again until re-invited. Existing data is kept.`)
                    )
                      return
                    await api.removeMember(m.email)
                    await members.refetch()
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
