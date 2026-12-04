import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

// Both values are public by design; row-level security protects the data.
const SUPABASE_URL = 'https://txkxrvrnpcdwnofinkxp.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_XnBeyhveWoW6OaAulhdXIg_SbLFuco7'

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
})

export const appUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).href
