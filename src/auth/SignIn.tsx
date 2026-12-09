import { useState } from 'react'
import { appUrl, supabase } from '../lib/supabase'
import { pendingInvite } from './useAuth'
import styles from './SignIn.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Supabase's raw errors, in words a lifter understands. */
function friendly(message: string): string {
  // private.handle_new_user() rejects sign-ups that aren't on the invite list.
  if (/database error|invite-only|not on the list/i.test(message))
    return pendingInvite()
      ? 'That invite link has expired or been used up. Ask for a new one.'
      : 'That email isn’t on the invite list yet. Ask whoever invited you for an invite link.'
  if (/rate limit|security purposes|seconds/i.test(message)) return 'Too many tries. Wait a minute, then try again.'
  if (/expired|invalid/i.test(message)) return 'That code didn’t work. Check it, or send a new one.'
  return message
}

export function SignIn({ error }: { error: string | null }) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')

  async function signInWithGoogle() {
    setPending(true)
    setFailure(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: appUrl() },
    })
    if (error) {
      setFailure(friendly(error.message))
      setPending(false)
    }
  }

  // Email sign-in uses a one-time code typed into the app, so it also works in the installed app
  // (a magic link would open in Safari, outside it). The email may also carry a link; either works.
  async function sendCode() {
    const value = email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(value)) return setFailure('That doesn’t look like an email address.')
    setPending(true)
    setFailure(null)
    // An invite link's code rides along as sign-up metadata; the database redeems it.
    const invite = pendingInvite()
    const { error } = await supabase.auth.signInWithOtp({
      email: value,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: appUrl(),
        data: invite ? { invite_code: invite } : undefined,
      },
    })
    setPending(false)
    if (error) return setFailure(friendly(error.message))
    setSentTo(value)
    setCode('')
  }

  async function verify() {
    if (!sentTo) return
    setPending(true)
    setFailure(null)
    const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' })
    setPending(false)
    if (error) setFailure(friendly(error.message))
  }

  const message = failure ?? error

  return (
    <main className={styles.screen}>
      <img className={styles.logo} src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      <h1 className={styles.title}>Iron</h1>
      <p className={styles.tagline}>Log lifts fast. Train with friends.</p>

      {pendingInvite() && !message && (
        <p className={styles.invite}>You’ve been invited. Sign in with Google or your email to join.</p>
      )}
      {message && (
        <p className={styles.error} role="alert">
          {message}
        </p>
      )}

      {sentTo ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault()
            void verify()
          }}
        >
          <p className={styles.note}>
            We emailed a sign-in code to <strong>{sentTo}</strong>. Enter it here, or tap the link in the email.
          </p>
          <input
            className={styles.input}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            placeholder="Code"
            aria-label="Sign-in code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className={styles.primary} disabled={pending || code.length < 6}>
            {pending ? 'Checking…' : 'Sign in'}
          </button>
          <div className={styles.links}>
            <button type="button" className={styles.link} disabled={pending} onClick={() => void sendCode()}>
              Send a new code
            </button>
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                setSentTo(null)
                setFailure(null)
              }}
            >
              Use a different email
            </button>
          </div>
        </form>
      ) : (
        <>
          <button type="button" className={styles.primary} onClick={signInWithGoogle} disabled={pending}>
            {pending ? 'Opening…' : 'Continue with Google'}
          </button>
          <p className={styles.divider}>or</p>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault()
              void sendCode()
            }}
          >
            <input
              className={styles.input}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="you@example.com"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className={styles.secondary} disabled={pending || !email.trim()}>
              Email me a sign-in code
            </button>
          </form>
          {!pendingInvite() && (
            <p className={styles.note}>Invite only — open your invite link, or use the email you were invited with.</p>
          )}
        </>
      )}
    </main>
  )
}
