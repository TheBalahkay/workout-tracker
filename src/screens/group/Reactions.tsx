import { useQueryClient } from '@tanstack/react-query'
import type { GroupData } from '../../data/groupData'
import { supabase } from '../../lib/supabase'
import styles from './group.module.css'

const EMOJI = [
  { id: 'fire', glyph: '🔥', label: 'Fire' },
  { id: 'muscle', glyph: '💪', label: 'Strong' },
  { id: 'shield', glyph: '🛡️', label: 'Solid recovery' },
  { id: 'skull', glyph: '💀', label: 'Brutal' },
] as const

/** One-tap reactions on a workout. Tapping again removes yours. */
export function Reactions({ group, sessionId, me }: { group: GroupData; sessionId: string; me: string }) {
  const queryClient = useQueryClient()
  const mine = (emoji: string) =>
    group.reactions.some((r) => r.session_id === sessionId && r.profile_id === me && r.emoji === emoji)
  const count = (emoji: string) => group.reactions.filter((r) => r.session_id === sessionId && r.emoji === emoji).length

  async function toggle(emoji: string) {
    const on = mine(emoji)
    // Optimistic: update the cached group data, then sync.
    queryClient.setQueryData<GroupData>(
      ['group'],
      (g) =>
        g && {
          ...g,
          reactions: on
            ? g.reactions.filter((r) => !(r.session_id === sessionId && r.profile_id === me && r.emoji === emoji))
            : [...g.reactions, { session_id: sessionId, profile_id: me, emoji }],
        },
    )
    const { error } = on
      ? await supabase.from('reactions').delete().match({ session_id: sessionId, profile_id: me, emoji })
      : await supabase.from('reactions').insert({ session_id: sessionId, profile_id: me, emoji })
    if (error) void queryClient.invalidateQueries({ queryKey: ['group'] })
  }

  return (
    <div className={styles.reactions} onClick={(e) => e.stopPropagation()}>
      {EMOJI.map((e) => (
        <button key={e.id} type="button" aria-pressed={mine(e.id)} aria-label={e.label} onClick={() => toggle(e.id)}>
          {e.glyph}
          {count(e.id) > 0 && <span>{count(e.id)}</span>}
        </button>
      ))}
    </div>
  )
}
