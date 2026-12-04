import { XP } from '../../domain/xp'
import { BackHeader } from '../../ui/common'
import styles from './more.module.css'

const STAGES = [
  ['Beginner', '0–6 months', 'Every session', 'Add weight each workout. Linear progression works.'],
  ['Novice', '6–18 months', 'Every 1–2 weeks', 'Still mostly linear. Small plateaus are normal.'],
  ['Intermediate', '1.5–3 years', 'Monthly', 'Holding a weight for 3–4 sessions while reps climb is progress.'],
  ['Advanced', '3–5 years', 'Per training block', 'Periodization becomes necessary.'],
  ['Elite', '5+ years', 'Yearly', 'Every pound is earned over months.'],
]

export function Learn({ onBack }: { onBack: () => void }) {
  return (
    <div className={styles.learn}>
      <BackHeader title="Learn" onBack={onBack} />

      <h3>Progressive overload</h3>
      <p>
        Do a little more over time — more weight, more reps, more sets — so your body keeps adapting. Without it, you
        plateau.
      </p>
      <p className={styles.callout}>
        <strong>How Iron does it:</strong> each exercise has a target rep count and a weight increment. When every set
        hits the target, the next goal adds the increment (“Level up”). Fall short and you repeat the weight (“Same
        weight”) until you get it.
      </p>

      <h3>Training stages</h3>
      <div className={styles.stages}>
        {STAGES.map(([stage, time, rate, note]) => (
          <div key={stage}>
            <strong>{stage}</strong>
            <span>
              {time} · {rate}
            </span>
            <p>{note}</p>
          </div>
        ))}
      </div>

      <h3>Estimated 1-rep max (e1RM)</h3>
      <p>An estimate of the most you could lift once, from the sets you actually did (Epley formula):</p>
      <p className={styles.callout}>
        e1RM = weight × (1 + reps ÷ 30)
        <br />
        145 × 8 → ~184 · 155 × 6 → ~186
      </p>
      <p>
        More weight for fewer reps can still be about the same strength — e1RM shows it. A rising e1RM line means you
        are getting stronger, even when the bar weight doesn’t move every session.
      </p>

      <h3>Reading your charts</h3>
      <ul>
        <li>
          <strong>Pink dots</strong> are PRs. <strong>Grey dots</strong> are sessions you marked as not counted.
        </li>
        <li>
          <strong>The dashed line</strong> is your trend. Sloping up means overall progress, even if individual sessions
          zigzag.
        </li>
        <li>A flat stretch isn’t failure — deloads, new rep ranges and life happen. Look at the whole picture.</li>
      </ul>

      <h3>PR controls</h3>
      <p>
        If an old PR was done with bad form or before an injury, open the lift in Progress (or the workout in History)
        and mark it as not counted. You can also set a “count PRs from” date to start a fresh baseline.
      </p>

      <h3>Strength standards</h3>
      <p>
        Your best e1RM is compared with body-weight-relative thresholds (ExRx / Symmetric Strength) to give each lift a
        rank from Beginner to Elite, each with its own color: slate, emerald, blue, purple, amber. Set your sex and log
        your body weight for accurate ranks.
      </p>

      <h3>Weekly muscle volume</h3>
      <p>
        Progress → Muscles counts <strong>fractional sets</strong> per muscle each week: an exercise’s primary mover
        gets 1 set, secondary movers ½ set. Around 4 hard sets a week per muscle is a common minimum dose for
        maintaining and building; much more than ~14 is worth trimming if recovery or time is tight. Both numbers are
        adjustable, and you can count only hard sets (RIR 3 or less).
      </p>
      <p>
        The body map switches between this week’s volume and your strength rank per muscle (the best rank of a lift that
        trains it).
      </p>

      <h3>Pain notes and rehab</h3>
      <p>
        Tap <strong>Pain</strong> on any exercise to rate discomfort 0–10. If pain shows up the last two times you did
        an exercise, or on several days across exercises for the same muscle, Iron points it out and suggests options:
        adjust form, go lighter for a couple of weeks, add rehab work, or swap the exercise.
      </p>
      <p>
        Rehab tracks (More → Rehab) are step-by-step ladders you can add as a warm-up, finisher, or daily routine. Two
        comfortable sessions (2/10 or less) suggest stepping up; a spike suggests easing off. You always decide.
      </p>
      <p className={styles.callout}>
        Pain and rehab data are private — only you can see them. Iron spots patterns; it does not diagnose. See a
        professional for pain that is sharp, worsening, or lasts.
      </p>

      <h3>Coach with Gemini</h3>
      <p>
        More → Coach with Gemini builds a prompt from your recent training, volume, lifts and pain notes, copies it, and
        opens Gemini. Nothing leaves your phone until you paste it.
      </p>

      <h3>XP and levels</h3>
      <p>
        +{XP.set} XP per set, +{XP.workout} per workout, +{XP.pr} per PR and +{XP.streakWeek} for every week you train
        at least twice. Consistency levels you up fastest.
      </p>
    </div>
  )
}
