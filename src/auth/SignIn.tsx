import { useState } from 'react'
import { appUrl, supabase } from '../lib/supabase'
import styles from './SignIn.module.css'

export function SignIn({ error }: { error: string | null }) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function signIn() {
    setPending(true)
    setFailure(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: appUrl() },
    })
    if (error) {
      setFailure(error.message)
      setPending(false)
    }
  }

  const message = failure ?? error

  return (
    <main className={styles.screen}>
      <img className={styles.logo} src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      <h1 className={styles.title}>Iron</h1>
      <p className={styles.tagline}>Log lifts fast. Train with friends.</p>

      {message && (
        <p className={styles.error} role="alert">
          {message}
        </p>
      )}

      <button type="button" className={styles.google} onClick={signIn} disabled={pending}>
        {pending ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className={styles.note}>Invite only — use the Google account your invite was sent to.</p>
    </main>
  )
}
