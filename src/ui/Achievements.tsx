import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  CATEGORY_LABELS,
  isPublic,
  MAX_SHOWCASE,
  showcase,
  type AchievementCategory,
  type AchievementState,
} from '../domain/achievements'
import { LEVELS } from '../domain/standards'
import type { ShowcasePicks } from '../data/mutations'
import { BackHeader, Empty, ProgressBar } from './common'
import styles from './Achievements.module.css'

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const compact = (x: number) => (x >= 1000 ? `${Math.round(x / 100) / 10}K`.replace('.0K', 'K') : String(x))

/** The big glyph on a medal: the tier's threshold ("100"), rank ("ELITE") or lap count ("×5"). */
function medalLabel(s: AchievementState): string {
  if (s.def.repeat) return `×${Math.max(1, s.tier)}`
  const at = s.tiers[Math.max(0, s.tier - 1)].at
  if (s.def.id === 'rank') return at === 4 ? 'ELITE' : LEVELS[at].slice(0, 3).toUpperCase()
  return compact(at)
}

/** Hexagonal medal; the fill deepens with each tier. */
export function Medal({ state, size = 56 }: { state: AchievementState; size?: number }) {
  const earned = state.tier > 0
  const strength = state.tierCount ? state.tier / state.tierCount : Math.min(1, 0.35 + state.tier * 0.13)
  const style = { '--size': `${size}px`, '--tier': `${Math.round(strength * 100)}%` } as CSSProperties
  return (
    <span className={`${styles.medal} ${earned ? '' : styles.locked}`} style={style} aria-hidden="true">
      <span className={styles.face}>
        <span className={styles.glyph}>{medalLabel(state)}</span>
      </span>
      {state.tierCount !== null && state.tierCount > 1 && (
        <span className={styles.pips}>
          {state.tiers.map((t, i) => (
            <i key={t.at} className={i < state.tier ? styles.pipOn : undefined} />
          ))}
        </span>
      )}
    </span>
  )
}

function Tile({
  state,
  onOpen,
  showProgress,
}: {
  state: AchievementState
  onOpen: () => void
  showProgress?: boolean
}) {
  return (
    <button type="button" className={styles.tile} onClick={onOpen}>
      <Medal state={state} />
      <span className={styles.tileTitle}>{state.title}</span>
      {state.tier > 0 && state.earnedOn ? (
        <span className={styles.tileSub}>{formatDate(state.earnedOn)}</span>
      ) : (
        <span className={styles.tileSub}>{state.def.name}</span>
      )}
      {showProgress && state.next && (
        <span className={styles.tileBar}>
          <ProgressBar value={state.next.progress} />
        </span>
      )}
    </button>
  )
}

/** Up to three showcased badges for a profile or player card. Tapping one explains it. */
export function Showcase({
  states,
  picked,
  onOpen,
  empty,
}: {
  states: AchievementState[]
  picked: string[]
  onOpen: (s: AchievementState) => void
  empty?: string
}) {
  const shown = showcase(states, picked)
  if (!shown.length) return empty ? <p className={styles.empty}>{empty}</p> : null
  return (
    <div className={styles.showcase}>
      {shown.map((s) => (
        <Tile key={s.def.id} state={s} onOpen={() => onOpen(s)} />
      ))}
    </div>
  )
}

interface SheetProps {
  state: AchievementState
  onClose: () => void
  /** Present only on your own achievements. */
  pick?: ShowcasePicks
}

/** Bottom sheet explaining one achievement: what it means, how each tier is earned, dates, next tier. */
export function AchievementSheet({ state, onClose, pick }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const { def, next } = state
  const isPicked = pick?.picked.includes(def.id) ?? false
  const full = (pick?.picked.length ?? 0) >= MAX_SHOWCASE
  // Open-ended ladders (landmark laps) show the last few laps plus the next one.
  const tiers = def.repeat ? state.tiers.slice(-4) : state.tiers

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      onCancel={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      aria-labelledby="achievement-title"
    >
      <div className={styles.sheetHead}>
        <Medal state={state} size={84} />
        <div>
          <p className={styles.kicker}>{CATEGORY_LABELS[def.category]}</p>
          <h2 id="achievement-title" className={styles.sheetTitle}>
            {state.title}
          </h2>
          <p className={styles.muted}>
            {state.tier > 0 && state.earnedOn ? `Earned ${formatDate(state.earnedOn)}` : 'Not earned yet'}
            {state.tierCount !== null && ` · tier ${state.tier} of ${state.tierCount}`}
          </p>
        </div>
      </div>

      <div className={styles.sheetBody}>
        <p className={styles.explain}>{state.explain}</p>
        <p className={styles.muted}>{def.description}</p>

        {next && (
          <div className={styles.next}>
            <ProgressBar value={next.progress} />
            <p>
              Next: <strong>{next.tier.name}</strong>
              {next.toGo && <span className={styles.muted}> · {next.toGo} to go</span>}
              <br />
              <span className={styles.muted}>{def.howEarned(next.tier.at)}</span>
            </p>
          </div>
        )}
        {!next && <p className={styles.maxed}>Every tier earned. Legend.</p>}

        <h3 className={styles.ladderHead}>How it’s earned</h3>
        <ol className={styles.ladder}>
          {tiers.map((t) => (
            <li key={t.at} className={t.earnedOn ? styles.done : undefined}>
              <span className={styles.check} aria-hidden="true">
                {t.earnedOn ? '✓' : ''}
              </span>
              <span>
                <strong>{t.name}</strong>
                <span className={styles.muted}> — {def.howEarned(t.at)}</span>
              </span>
              <span className={styles.date}>{t.earnedOn ? formatDate(t.earnedOn) : ''}</span>
            </li>
          ))}
        </ol>

        {def.private && (
          <p className={styles.private}>Only you can see this — it comes from your private Recovery logs.</p>
        )}
      </div>

      <div className={styles.actions}>
        {pick && !def.private && state.tier > 0 && (
          <button
            type="button"
            className={styles.secondary}
            disabled={pick.saving || (!isPicked && full)}
            onClick={() => pick.toggle(def.id)}
          >
            {isPicked ? 'Unpin from my showcase' : full ? `${MAX_SHOWCASE} already pinned` : 'Pin to my showcase'}
          </button>
        )}
        <button type="button" className={styles.primary} onClick={onClose}>
          Got it
        </button>
      </div>
    </dialog>
  )
}

const ORDER: AchievementCategory[] = ['consistency', 'progress', 'strength', 'engine', 'tracks', 'recovery']

/**
 * Every achievement, grouped by category. Your own view shows locked ones with progress and lets you
 * pick the showcase; a friend's view shows only what they've earned (never private ones).
 */
export function AchievementCatalog({
  states,
  picked,
  name,
  onBack,
  pick,
}: {
  states: AchievementState[]
  picked: string[]
  /** Set when viewing a friend's achievements. */
  name?: string
  onBack: () => void
  pick?: SheetProps['pick']
}) {
  const [open, setOpen] = useState<string | null>(null)
  const own = !name
  const visible = own ? states : states.filter((s) => s.tier > 0 && isPublic(s))
  const earned = states.filter((s) => s.tier > 0 && (own || isPublic(s))).length
  const openState = visible.find((s) => s.def.id === open)

  return (
    <div>
      <BackHeader title={name ? `${name}’s achievements` : 'Achievements'} onBack={onBack} />
      <p className={styles.summary}>
        <strong>{earned}</strong> {own ? `of ${states.length} earned` : 'earned'}
      </p>

      {own && (
        <section className={styles.block}>
          <h3 className={styles.kicker}>Showcase</h3>
          <Showcase states={states} picked={picked} onOpen={(s) => setOpen(s.def.id)} />
          <p className={styles.muted}>
            {picked.length
              ? `${picked.length} of ${MAX_SHOWCASE} pinned; open slots show your latest. Tap a badge to pin or unpin it.`
              : `Friends see your ${MAX_SHOWCASE} latest badges. Tap any badge to pin it here instead.`}
          </p>
        </section>
      )}

      {visible.length === 0 && <Empty>No achievements yet.</Empty>}
      {ORDER.map((cat) => {
        const list = visible.filter((s) => s.def.category === cat)
        if (!list.length) return null
        return (
          <section key={cat} className={styles.block}>
            <h3 className={styles.kicker}>
              {CATEGORY_LABELS[cat]}
              {cat === 'recovery' && <span className={styles.lock}> · only you</span>}
            </h3>
            <div className={styles.grid}>
              {list.map((s) => (
                <Tile key={s.def.id} state={s} onOpen={() => setOpen(s.def.id)} showProgress={own} />
              ))}
            </div>
          </section>
        )
      })}

      {openState && <AchievementSheet state={openState} onClose={() => setOpen(null)} pick={pick} />}
    </div>
  )
}
