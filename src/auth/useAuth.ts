import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'

export type Profile = Database['public']['Tables']['profiles']['Row']

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out'; error: string | null }
  | { status: 'signed-in'; session: Session; profile: Profile | null; error: string | null }

const INVITE_ONLY_MESSAGE =
  "That email isn't on the invite list yet. Ask whoever invited you for an invite link, then try again."

/** Reads an OAuth error that Supabase put on the redirect URL, then removes it from the address bar. */
function takeRedirectError(): string | null {
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const description = url.searchParams.get('error_description') ?? hash.get('error_description')
  if (!description) return null

  window.history.replaceState(null, '', url.pathname)
  return /database error saving new user/i.test(description) ? INVITE_ONLY_MESSAGE : description
}

const INVITE_KEY = 'iron.inviteCode'

/**
 * An invite link (`?invite=CODE`) is kept until sign-in finishes. It has to survive the Google
 * redirect, so it lives in localStorage rather than in memory.
 */
function takeInviteFromUrl() {
  const url = new URL(window.location.href)
  const code = url.searchParams.get('invite')
  if (!code) return
  if (/^[A-Za-z0-9]{10,40}$/.test(code)) localStorage.setItem(INVITE_KEY, code)
  url.searchParams.delete('invite')
  window.history.replaceState(null, '', url.pathname + url.search + url.hash)
}

export const pendingInvite = () => localStorage.getItem(INVITE_KEY)

const redirectError = takeRedirectError()
takeInviteFromUrl()

async function profileFor(userId: string) {
  const { data } = await supabase.from('profiles').select('*').eq('auth_user_id', userId).maybeSingle()
  return data
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    async function apply(session: Session | null) {
      if (!session) {
        setState({ status: 'signed-out', error: redirectError })
        return
      }
      let profile = await profileFor(session.user.id)
      let error: string | null = null
      // No profile yet: a Google sign-up arriving through an invite link, or an email added to the
      // list after this account was created. redeem_invite() covers both.
      if (!profile) {
        const { error: redeemError } = await supabase.rpc('redeem_invite', { p_code: pendingInvite() ?? '' })
        if (redeemError) error = /expired|used up|turned off/i.test(redeemError.message) ? redeemError.message : null
        else profile = await profileFor(session.user.id)
      }
      if (profile) localStorage.removeItem(INVITE_KEY)
      setState({ status: 'signed-in', session, profile, error })
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer so the Supabase auth lock is released before we query.
      setTimeout(() => void apply(session), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return state
}
