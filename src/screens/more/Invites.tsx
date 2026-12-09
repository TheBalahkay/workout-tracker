import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { AppData } from '../../data/appData'
import { api } from '../../data/mutations'
import { BackHeader, Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './more.module.css'

const APP_LINK = 'https://thebalahkay.github.io/workout-tracker/'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
        Iron is invite-only. Add a friend’s email here, then send them the link. They sign in with Google (if it’s a
        Google account) or with a code emailed to that address. Anyone not on the list is turned away at sign-in.
      </p>

      <Section title="Invite">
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
