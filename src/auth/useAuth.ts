import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'

export type Profile = Database['public']['Tables']['profiles']['Row']

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out'; error: string | null }
  | { status: 'signed-in'; session: Session; profile: Profile | null }

const INVITE_ONLY_MESSAGE =
  "That Google account isn't on the invite list yet. Ask Blake to add your email, then try again."

/** Reads an OAuth error that Supabase put on the redirect URL, then removes it from the address bar. */
function takeRedirectError(): string | null {
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const description = url.searchParams.get('error_description') ?? hash.get('error_description')
  if (!description) return null

  window.history.replaceState(null, '', url.pathname)
  return /database error saving new user/i.test(description) ? INVITE_ONLY_MESSAGE : description
}

const redirectError = takeRedirectError()

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    async function apply(session: Session | null) {
      if (!session) {
        setState({ status: 'signed-out', error: redirectError })
        return
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('auth_user_id', session.user.id)
        .maybeSingle()
      setState({ status: 'signed-in', session, profile })
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer so the Supabase auth lock is released before we query.
      setTimeout(() => void apply(session), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return state
}
