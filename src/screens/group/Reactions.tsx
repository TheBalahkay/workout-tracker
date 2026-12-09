import { useRef, useState, type PointerEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { GroupData } from '../../data/groupData'
import { supabase } from '../../lib/supabase'
import styles from './group.module.css'

const KUDOS = { id: 'kudos', glyph: '👏', label: 'Kudos' } as const
const EXTRA = [
  { id: 'fire', glyph: '🔥', label: 'Fire' },
  { id: 'muscle', glyph: '💪', label: 'Strong' },
  { id: 'shield', glyph: '🛡️', label: 'Solid recovery' },
  { id: 'skull', glyph: '💀', label: 'Brutal' },
] as const

const LONG_PRESS_MS = 450
const MOVE_CANCEL_PX = 10

function useReactions(group: GroupData, sessionId: string, me: string) {
  const queryClient = useQueryClient()
  const here = group.reactions.filter((r) => r.session_id === sessionId)
  const mine = (emoji: string) => here.some((r) => r.profile_id === me && r.emoji === emoji)
  const count = (emoji: string) => here.filter((r) => r.emoji === emoji).length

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
  return { mine, count, toggle }
}

/**
 * Recognition costs one tap: kudos. Long-press (or right-click) opens the other reactions and Comment.
 * `full` shows every reaction inline — used on the workout page, so nothing is long-press-only.
 */
export function Reactions({
  group,
  sessionId,
  me,
  full = false,
  onComment,
}: {
  group: GroupData
  sessionId: string
  me: string
  full?: boolean
  onComment?: () => void
}) {
  const { mine, count, toggle } = useReactions(group, sessionId, me)
  const [open, setOpen] = useState(false)
  const press = useRef<{ x: number; y: number; timer: number; long: boolean } | null>(null)

  const cancel = () => {
    if (press.current) window.clearTimeout(press.current.timer)
  }
  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      cancel()
      press.current = {
        x: e.clientX,
        y: e.clientY,
        long: false,
        timer: window.setTimeout(() => {
          if (!press.current) return
          press.current.long = true
          navigator.vibrate?.(10)
          setOpen(true)
        }, LONG_PRESS_MS),
      }
    },
    onPointerMove: (e: PointerEvent) => {
      const p = press.current
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_CANCEL_PX) cancel()
    },
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onPointerUp: cancel,
    onContextMenu: (e: { preventDefault: () => void }) => {
      e.preventDefault()
      cancel()
      setOpen(true)
    },
    onClick: () => {
      const wasLong = press.current?.long
      press.current = null
      if (!wasLong) void toggle(KUDOS.id)
    },
  }

  const kudos = count(KUDOS.id)
  const others = EXTRA.filter((r) => count(r.id) > 0)

  return (
    <div className={styles.reactions} onClick={(e) => e.stopPropagation()}>
      <div className={styles.kudosWrap}>
        <button
          type="button"
          className={styles.kudos}
          aria-pressed={mine(KUDOS.id)}
          aria-label={`${kudos} kudos. ${mine(KUDOS.id) ? 'Tap to take back' : 'Tap to give kudos'}${full ? '' : '; long-press for more'}`}
          aria-haspopup={full ? undefined : 'menu'}
          {...(full ? { onClick: () => void toggle(KUDOS.id) } : handlers)}
        >
          {KUDOS.glyph} {mine(KUDOS.id) ? 'Kudos given' : 'Kudos'}
          {kudos > 0 && <span>{kudos}</span>}
        </button>
        {open && !full && (
          <>
            <button type="button" className={styles.bubbleBackdrop} aria-label="Close" onClick={() => setOpen(false)} />
            <div className={styles.bubble} role="menu">
              {EXTRA.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={mine(r.id)}
                  aria-label={r.label}
                  onClick={() => {
                    void toggle(r.id)
                    setOpen(false)
                  }}
                >
                  {r.glyph}
                </button>
              ))}
              {onComment && (
                <button
                  type="button"
                  role="menuitem"
                  className={styles.bubbleComment}
                  onClick={() => {
                    setOpen(false)
                    onComment()
                  }}
                >
                  💬 Comment
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {full
        ? EXTRA.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={mine(r.id)}
              aria-label={r.label}
              onClick={() => toggle(r.id)}
            >
              {r.glyph}
              {count(r.id) > 0 && <span>{count(r.id)}</span>}
            </button>
          ))
        : others.length > 0 && (
            <span className={styles.reactionSummary} aria-label="Other reactions">
              {others.map((r) => (
                <span key={r.id}>
                  {r.glyph}
                  {count(r.id) > 1 && count(r.id)}
                </span>
              ))}
            </span>
          )}
    </div>
  )
}
