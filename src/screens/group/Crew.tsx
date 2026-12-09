import { useState } from 'react'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import type { buildGroupInsights } from '../../data/groupInsights'
import { api, useApi } from '../../data/mutations'
import { invitable, invitesFor, isIn, MAX_CREW, ownerOf, seatsLeft, type Crew } from '../../domain/crews'
import { plural } from '../../domain/format'
import type { Json } from '../../lib/database.types'
import { BackHeader, Empty, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { BossRaid } from './BossRaid'
import { ThisWeek } from './ThisWeek'
import styles from './group.module.css'

type Insights = ReturnType<typeof buildGroupInsights>

/** The Crew sub-tab: pending invites, the selected crew's boss, week and streaks. */
export function CrewSection({
  group,
  data,
  insights,
  crews,
  crew,
  onPick,
  onManage,
  onOpenProfile,
  colorOf,
}: {
  group: GroupData
  data: AppData
  insights: Insights
  /** Your crews, in join order. */
  crews: Crew[]
  crew: Crew | null
  onPick: (id: string) => void
  onManage: (id: string) => void
  onOpenProfile: (id: string) => void
  colorOf: Map<string, string>
}) {
  const me = data.profile.id
  const crewIds = new Set(crew?.members.map((m) => m.profileId))
  const members = insights.members.filter((m) => crewIds.has(m.id))

  return (
    <>
      <PendingInvites group={group} me={me} />
      {!crew ? (
        <Section title="Crews">
          <Empty>
            A crew is a few friends who take on a weekly boss together. Your workouts count in every crew you’re in.
          </Empty>
          <StartCrew onCreated={onPick} />
        </Section>
      ) : (
        <>
          {crews.length > 1 &&
            (crews.length <= 3 ? (
              <Segmented options={crews.map((c) => ({ id: c.id, label: c.name }))} value={crew.id} onChange={onPick} />
            ) : (
              <select className={ui.select} value={crew.id} onChange={(e) => onPick(e.target.value)} aria-label="Crew">
                {crews.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ))}
          <button type="button" className={`${ui.row} ${styles.crewHead}`} onClick={() => onManage(crew.id)}>
            <span className={styles.crewName}>{crew.name}</span>
            <span className={ui.muted}>
              {plural(crew.members.length, 'member')}
              {crew.invites.length > 0 && ` · ${crew.invites.length} invited`}
            </span>
            <span className={styles.crewManage}>Manage ›</span>
          </button>
          <BossRaid group={group} data={data} crew={crew} colorOf={colorOf} />
          <ThisWeek group={group} data={data} crew={crew} colorOf={colorOf} />
          <Section title="Streaks · 2+ sessions a week">
            <div className={ui.list}>
              {members.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  className={`${styles.member} ${m.id === me ? styles.me : ''}`}
                  onClick={() => onOpenProfile(m.id)}
                >
                  <span className={styles.rankNo}>{i + 1}</span>
                  <span className={styles.dot} style={{ background: colorOf.get(m.id) }} />
                  <span className={styles.memberName}>{m.name}</span>
                  <span className={styles.memberMeta}>
                    {m.streak.thisWeek}/2 this week · {plural(m.workoutsThisMonth, 'workout')} / 30d
                  </span>
                  <span className={styles.streakNo}>{m.streak.current}</span>
                </button>
              ))}
            </div>
          </Section>
        </>
      )}
    </>
  )
}

function PendingInvites({ group, me }: { group: GroupData; me: string }) {
  const accept = useApi(api.acceptCrewInvite)
  const decline = useApi(api.dropCrewInvite)
  const pending = invitesFor(group.crews, me)
  if (pending.length === 0) return null
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const busy = accept.isPending || decline.isPending
  return (
    <Section title="Crew invites">
      <div className={ui.list}>
        {pending.map((c) => {
          const by = c.invites.find((i) => i.profileId === me)!.invitedBy
          return (
            <div key={c.id} className={`${ui.card} ${styles.invite}`}>
              <p>
                <strong>{names.get(by) ?? 'Someone'}</strong> invited you to <strong>{c.name}</strong>
              </p>
              <p className={ui.muted}>{plural(c.members.length, 'member')}</p>
              <div className={ui.grid2}>
                <button type="button" className={ui.primary} disabled={busy} onClick={() => accept.mutate([c.id])}>
                  Join
                </button>
                <button
                  type="button"
                  className={ui.secondary}
                  disabled={busy}
                  onClick={() => decline.mutate([c.id, me])}
                >
                  Decline
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {(accept.error || decline.error) && <p className={ui.errorText}>Couldn’t update the invite. Try again.</p>}
    </Section>
  )
}

function StartCrew({ onCreated }: { onCreated: (id: string) => void }) {
  const [name, setName] = useState('')
  const create = useApi(api.createCrew)
  return (
    <form
      className={styles.crewForm}
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        create.mutate([name.trim()], {
          onSuccess: (id) => {
            setName('')
            onCreated(id)
          },
        })
      }}
    >
      <input
        className={ui.input}
        value={name}
        maxLength={40}
        placeholder="Crew name"
        aria-label="New crew name"
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" className={ui.primary} disabled={!name.trim() || create.isPending}>
        Start a crew
      </button>
      {create.error && <p className={ui.errorText}>Couldn’t start the crew. Try again.</p>}
    </form>
  )
}

/** One crew's members, invites and settings. */
export function CrewManage({
  group,
  data,
  crew,
  crewCount,
  isMain,
  onBack,
  onPick,
}: {
  group: GroupData
  data: AppData
  crew: Crew
  crewCount: number
  isMain: boolean
  onBack: () => void
  onPick: (id: string) => void
}) {
  const me = data.profile.id
  const owner = ownerOf(crew)
  const amOwner = owner === me
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const [name, setName] = useState(crew.name)
  const rename = useApi(api.renameCrew)
  const invite = useApi(api.inviteToCrew)
  const drop = useApi(api.dropCrewInvite)
  const remove = useApi(api.removeFromCrew)
  const setMain = useApi(api.updateProfile)
  const candidates = invitable(
    crew,
    group.profiles.map((p) => ({ id: p.id, name: p.display_name, signedIn: p.signed_in })),
  ).sort((a, b) => a.name.localeCompare(b.name))
  const error = rename.error || invite.error || drop.error || remove.error || setMain.error

  const leave = () => {
    const last = crew.members.length === 1
    const msg = last
      ? `Leave ${crew.name}? You’re the last member, so the crew will be deleted.`
      : `Leave ${crew.name}?${amOwner ? ' The longest-standing member becomes the owner.' : ''}`
    if (window.confirm(msg)) remove.mutate([crew.id, me], { onSuccess: onBack })
  }

  return (
    <div>
      <BackHeader title={crew.name} onBack={onBack} />

      {amOwner && (
        <Section title="Name">
          <form
            className={styles.crewForm}
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim() && name.trim() !== crew.name) rename.mutate([crew.id, name])
            }}
          >
            <input
              className={ui.input}
              value={name}
              maxLength={40}
              aria-label="Crew name"
              onChange={(e) => setName(e.target.value)}
            />
            <button
              type="submit"
              className={ui.secondary}
              disabled={!name.trim() || name.trim() === crew.name || rename.isPending}
            >
              Rename
            </button>
          </form>
        </Section>
      )}

      {crewCount > 1 && (
        <Section title="Main crew">
          {isMain ? (
            <p className={ui.muted}>This is your main crew. The Crew tab opens here.</p>
          ) : (
            <button
              type="button"
              className={ui.secondary}
              disabled={setMain.isPending}
              onClick={() =>
                setMain.mutate(
                  [
                    me,
                    {
                      preferences: {
                        ...((data.profile.preferences ?? {}) as { [key: string]: Json | undefined }),
                        mainCrew: crew.id,
                      },
                    },
                  ],
                  { onSuccess: () => onPick(crew.id) },
                )
              }
            >
              Make this my main crew
            </button>
          )}
        </Section>
      )}

      <Section title={`Members · ${crew.members.length} of ${MAX_CREW}`}>
        <div className={ui.list}>
          {[...crew.members]
            .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
            .map((m) => (
              <div key={m.profileId} className={`${ui.row} ${m.profileId === me ? styles.me : ''}`}>
                <span className={styles.crewName}>{names.get(m.profileId)}</span>
                {m.role === 'owner' && <span className={`${ui.chip} ${ui.chipLevel}`}>Owner</span>}
                {amOwner && m.profileId !== me && (
                  <button
                    type="button"
                    className={`${ui.danger} ${styles.crewAction}`}
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Remove ${names.get(m.profileId)} from ${crew.name}?`))
                        remove.mutate([crew.id, m.profileId])
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
        </div>
      </Section>

      {crew.invites.length > 0 && (
        <Section title="Invited">
          <div className={ui.list}>
            {crew.invites.map((i) => (
              <div key={i.profileId} className={ui.row}>
                <span className={styles.crewName}>{names.get(i.profileId)}</span>
                <span className={ui.muted}>waiting</span>
                {(amOwner || i.invitedBy === me) && (
                  <button
                    type="button"
                    className={`${ui.secondary} ${styles.crewAction}`}
                    disabled={drop.isPending}
                    onClick={() => drop.mutate([crew.id, i.profileId])}
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Invite">
        {seatsLeft(crew) === 0 ? (
          <Empty>This crew is full ({MAX_CREW} seats, invites included).</Empty>
        ) : candidates.length === 0 ? (
          <Empty>Everyone who has signed in is already here or invited. Friends show up once they sign in.</Empty>
        ) : (
          <div className={ui.list}>
            {candidates.map((p) => (
              <div key={p.id} className={ui.row}>
                <span className={styles.crewName}>{p.name}</span>
                <button
                  type="button"
                  className={`${ui.primary} ${styles.crewAction}`}
                  disabled={invite.isPending}
                  onClick={() => invite.mutate([crew.id, p.id, me])}
                >
                  Invite
                </button>
              </div>
            ))}
            <p className={ui.muted}>They’ll see the invite in their Crew tab and can join or decline.</p>
          </div>
        )}
      </Section>

      {error && <p className={ui.errorText}>That didn’t save. Check your connection and try again.</p>}

      <Section title="Another crew">
        <StartCrew onCreated={onPick} />
      </Section>

      {isIn(crew, me) && (
        <Section>
          <button type="button" className={ui.danger} onClick={leave} disabled={remove.isPending}>
            Leave {crew.name}
          </button>
        </Section>
      )}
    </div>
  )
}
