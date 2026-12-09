import { WEEKLY_MUSCLE_CAP, XP2 } from '../../domain/game'
import { BackHeader } from '../../ui/common'
import { RANK_COLORS } from '../../ui/constants'
import styles from './more.module.css'

const STAGES = [
  ['Beginner', '0–6 months', 'Every session', 'Add weight each workout. Simple linear progress works great.'],
  ['Novice', '6–18 months', 'Every 1–2 weeks', 'Still mostly linear. Small plateaus are normal — push through.'],
  [
    'Intermediate',
    '1.5–3 years',
    'Monthly',
    'Progress gets bumpy. Holding a weight for 3–4 sessions while the reps climb is normal, not a plateau.',
  ],
  ['Advanced', '3–5 years', 'Quarterly / per block', 'Periodization matters. Progress is measured in training blocks.'],
  ['Elite', '5+ years', 'Yearly', 'Marginal gains. Every pound is earned over months of deliberate work.'],
]

const LEVEL_NOTES = [
  'Can do the lift with reasonable form but hasn’t trained it consistently yet.',
  'A few months of consistent training. Linear progress is still working.',
  'One to two years in. Progress is non-linear — this is where most gym-goers live.',
  'Multiple years of dedicated training. Well above average strength.',
  'Competitive-level strength. Rare.',
]

export function Learn({ onBack }: { onBack: () => void }) {
  return (
    <div className={styles.learn}>
      <BackHeader title="Learn" onBack={onBack} />
      <p>
        New to lifting, or just want to know why the app does what it does? Start here. None of this is complicated, and
        you don’t need to memorise it — the app handles the math. It just helps to know what it’s doing.
      </p>

      <h3>What is progressive overload?</h3>
      <p>
        Progressive overload is the single most important principle in strength training. It simply means doing a little
        more work over time — more weight, more reps, more sets — to give your body a reason to keep adapting.
      </p>
      <p>Without it, you plateau. Your body gets used to what you do and stops changing unless you ask for more.</p>
      <p className={styles.callout}>
        <strong>How Iron does it:</strong> every exercise has a target rep count and a weight increment. When you hit
        the target on every set, the next session’s goal goes up by the increment — you’ll see “Level up” on the card.
        Fall short and you train the same weight again (“Same weight”) until you get it. That’s it. Show up, tap ✓, and
        the app tells you what to do next time.
      </p>

      <h3>Training stages</h3>
      <p>
        How fast you progress changes a lot as you get stronger. Knowing your stage helps you set realistic expectations
        — and stops you from thinking something is wrong when it isn’t.
      </p>
      <div className={styles.stages}>
        {STAGES.map(([stage, time, rate, note]) => (
          <div key={stage}>
            <strong>{stage}</strong>
            <span>
              {time} · progress {rate.toLowerCase()}
            </span>
            <p>{note}</p>
          </div>
        ))}
      </div>
      <p className={styles.callout}>
        <strong>The intermediate trap:</strong> most people assume that if they aren’t adding weight every session,
        something’s wrong. At the intermediate stage, holding the same weight for several sessions while you work up the
        reps <em>is</em> progress. Iron shows “Same weight” to say exactly that.
      </p>

      <h3>Different exercises each week?</h3>
      <p>
        If you rotate exercises (conjugate or concurrent-style training), that’s fine — progress is tracked per
        exercise. Even if you don’t touch a lift for two weeks, Iron remembers your last session and fills in the right
        goal when it comes back around.
      </p>

      <h3>Estimated 1-rep max (e1RM)</h3>
      <p>
        Your e1RM is an estimate of the most you could lift for a single rep, worked out from the sets you actually did
        (the Epley formula):
      </p>
      <p className={styles.callout}>
        e1RM = weight × (1 + reps ÷ 30)
        <br />
        8 reps × 145 lbs → 145 × (1 + 8/30) ≈ 184 lbs
        <br />6 reps × 155 lbs → 155 × (1 + 6/30) ≈ 186 lbs
      </p>
      <p>
        Even though the second set used more weight for fewer reps, the e1RM shows you’re actually slightly stronger.
        That’s why the e1RM chart is so useful when you change rep ranges: if the line goes up, you’re getting stronger,
        even when the number on the bar doesn’t move every session.
      </p>

      <h3>How to read your charts</h3>
      <ul>
        <li>
          <strong>Top weight</strong> — the raw weight you lifted. Simple and direct.
        </li>
        <li>
          <strong>e1RM</strong> — strength normalised across rep schemes. Better for comparing over time.
        </li>
        <li>
          <strong>Trend line</strong> (dashed) — the straight line through your data. Sloping up means you’re
          progressing overall, even if individual sessions zigzag.
        </li>
        <li>
          <strong>Flat or dipping?</strong> Not necessarily bad. It could be a deload, a new rep range, a busy month, or
          a niggle. Look at the whole picture.
        </li>
        <li>
          <strong>Pink dots</strong> are PRs. <strong>Grey dots</strong> are sessions you marked as not counted.
        </li>
      </ul>

      <h3>Strength standards</h3>
      <p>
        The ranks use body-weight-relative tables (ExRx / Symmetric Strength). They’re scaled to <em>your</em> body
        weight, so a 170 lb lifter and a 220 lb lifter are measured against different numbers. Your best e1RM decides
        the rank.
      </p>
      <div className={styles.stages}>
        {['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'].map((level, i) => (
          <div key={level}>
            <strong style={{ color: RANK_COLORS[i] }}>{level}</strong>
            <p>{LEVEL_NOTES[i]}</p>
          </div>
        ))}
      </div>
      <p>
        Use these as context, not gospel. Your leverages, limb length and training history all affect where you land.
        The number that matters most is your own trend over time.
      </p>

      <h3>When an old PR doesn’t tell the truth</h3>
      <p>
        Maybe that PR was done with sloppy form, or before an injury. Open the lift in Progress (or the workout in
        History) and mark it as <strong>not counted</strong> — it stays on your chart, but it stops being the number to
        beat. You can also set a “count PRs from” date to start a fresh baseline.
      </p>

      <h3>Weekly volume: are you doing enough?</h3>
      <p>
        Progress → Muscles counts your sets per muscle each week. The main muscle an exercise works gets a full set;
        helpers get half a set. Around 4 hard sets a week per muscle is a common minimum for maintaining and building.
        Way past 14 is usually more than you need — a good place to trim if you’re tired or short on time. Both numbers
        are adjustable.
      </p>

      <h3>Pain, recovery and listening to your body</h3>
      <p>
        Tap <strong>Pain</strong> on an exercise to rate how it felt, 0–10. If something keeps hurting — the last two
        times you did an exercise, or across exercises for the same muscle — Iron will mention it and suggest options:
        tweak your form, go lighter for a couple of weeks, add some recovery work, or swap the exercise.
      </p>
      <p className={styles.callout}>
        Pain and recovery notes are private — only you see them. Iron spots patterns; it doesn’t diagnose. If pain is
        sharp, getting worse, or sticking around, see a professional.
      </p>

      <h3>XP and levels</h3>
      <p>
        +{XP2.set} XP per working set (3+ reps at a real weight), doubled when every set hits its target — that’s the
        moment the app bumps your weight. +{XP2.workout} per workout, +{XP2.pr} per PR, and +{XP2.streakWeek} for every
        week you train at least twice. Sets beyond {WEEKLY_MUSCLE_CAP} a week for one muscle don’t earn XP, so junk
        volume can’t farm levels. Notice what that rewards: showing up and progressing.
      </p>

      <h3>Want a second opinion?</h3>
      <p>
        More → Coach with Gemini builds a summary of your training and copies it so you can paste it into Gemini for
        feedback. Nothing leaves your phone until you paste it.
      </p>
    </div>
  )
}
