import { useState } from 'react'
import { profileDisplay, type AppData } from '../../data/appData'
import { useMyCharacter } from '../../data/character'
import type { Insights } from '../../data/insights'
import { useShowcasePicks } from '../../data/mutations'
import { TRACKS } from '../../domain/landmarks'
import { AchievementCatalog, AchievementSheet, Showcase } from '../../ui/Achievements'
import { BackHeader, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { LevelCard } from '../../ui/LevelCard'
import { StatRadar } from '../../ui/StatRadar'
import { TrackCard } from '../../ui/TrackCard'
import { EditProfile } from './EditProfile'
import styles from './more.module.css'

/**
 * Me: the one home for your level, stats, achievements and activity tracks, plus profile editing.
 * Friends see the public version of this as your profile in Group.
 */
export function Me({
  data,
  insights,
  email,
  onBack,
}: {
  data: AppData
  insights: Insights
  email: string
  onBack: () => void
}) {
  const character = useMyCharacter(data)
  const picks = useShowcasePicks(data)
  const [page, setPage] = useState<'me' | 'edit' | 'achievements'>('me')
  const [badge, setBadge] = useState<string | null>(null)
  const open = (next: typeof page) => {
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  if (page === 'edit') return <EditProfile data={data} email={email} onBack={() => open('me')} />
  if (page === 'achievements') {
    return (
      <AchievementCatalog
        states={character.achievements}
        picked={picks.picked}
        pick={picks}
        onBack={() => open('me')}
      />
    )
  }

  const p = data.profile
  const display = profileDisplay(p.preferences)
  const earned = character.achievements.filter((a) => a.tier > 0).length
  const openBadge = character.achievements.find((a) => a.def.id === badge)
  const hidden = [
    !p.show_split && 'split',
    !display.showStats && 'stat web',
    !display.showTracks && 'activity tracks',
  ].filter(Boolean)

  return (
    <div>
      <BackHeader
        title={p.display_name}
        onBack={onBack}
        action={
          <button type="button" className={styles.linkButton} onClick={() => open('edit')}>
            Edit profile
          </button>
        }
      />
      {p.bio ? (
        <p className={styles.meBio}>{p.bio}</p>
      ) : (
        <p className={ui.muted}>No bio yet — add one in Edit profile.</p>
      )}
      <p className={styles.hint}>
        {hidden.length ? `Hidden from friends: ${hidden.join(', ')}.` : 'Friends see all of this on your profile.'}
      </p>

      <LevelCard insights={insights}>
        <StatRadar stats={character.stats} />
      </LevelCard>

      <Section title="Achievements">
        <Showcase
          states={character.achievements}
          picked={picks.picked}
          onOpen={(s) => setBadge(s.def.id)}
          empty="Achievements unlock as you train — your first workout earns one."
        />
        <button type="button" className={ui.linkRow} onClick={() => open('achievements')}>
          All achievements · {earned} of {character.achievements.length} <span aria-hidden="true">›</span>
        </button>
      </Section>

      {TRACKS.map((t) => (
        <TrackCard
          key={t.id}
          track={t}
          sessions={data.sessions}
          exercises={data.exercises}
          achievements={character.achievements}
          onOpen={(s) => setBadge(s.def.id)}
        />
      ))}
      {openBadge && <AchievementSheet state={openBadge} onClose={() => setBadge(null)} pick={picks} />}
    </div>
  )
}
