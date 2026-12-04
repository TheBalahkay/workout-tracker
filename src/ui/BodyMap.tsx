import type { ReactElement } from 'react'
import { MUSCLE_LABEL, type MuscleId } from '../domain/muscles'
import styles from './BodyMap.module.css'

type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r?: number }
  | { kind: 'path'; d: string }

const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({ kind: 'ellipse', cx, cy, rx, ry })
const rect = (x: number, y: number, w: number, h: number, r = 4): Shape => ({ kind: 'rect', x, y, w, h, r })
const path = (d: string): Shape => ({ kind: 'path', d })
/** Left shape plus its mirror on the right (figure centre x = 60). */
const pair = (s: Shape): Shape[] => {
  if (s.kind === 'ellipse') return [s, { ...s, cx: 120 - s.cx }]
  if (s.kind === 'rect') return [s, { ...s, x: 120 - s.x - s.w }]
  return [s]
}

// Stylised figures on a 120 × 220 grid. Order matters: later shapes draw on top.
const FRONT: [MuscleId, Shape[]][] = [
  ['quads', pair(ellipse(49, 128, 9.5, 22))],
  ['adductors', pair(ellipse(56.5, 117, 3, 12))],
  ['tibialis', pair(ellipse(48.5, 172, 4.5, 16))],
  ['hip_flexors', pair(rect(46, 96, 9, 8, 3))],
  ['obliques', pair(rect(42, 62, 7, 30, 3))],
  ['abs', [rect(50.5, 60, 19, 34, 4)]],
  ['chest', pair(rect(41, 40, 18.5, 18, 6))],
  ['front_delts', pair(ellipse(37, 46, 7.5, 7))],
  ['side_delts', pair(ellipse(29.5, 51, 4, 7))],
  ['biceps', pair(ellipse(31, 69, 5.5, 11))],
  ['forearms', pair(ellipse(27, 95, 4.8, 13))],
]

const BACK: [MuscleId, Shape[]][] = [
  ['hamstrings', pair(ellipse(49, 134, 9.5, 19))],
  ['calves', pair(ellipse(48.5, 170, 6, 14))],
  ['glutes', pair(ellipse(51, 104, 10, 10))],
  ['lower_back', [rect(53, 72, 14, 20, 3)]],
  ['lats', [path('M42 56 L52 64 L52 88 L43 80 Z'), path('M78 56 L68 64 L68 88 L77 80 Z')]],
  ['upper_back', [rect(46, 52, 28, 11, 4)]],
  ['traps', [path('M60 30 L78 44 L60 52 L42 44 Z')]],
  ['rear_delts', pair(ellipse(37, 46, 7.5, 7))],
  ['side_delts', pair(ellipse(29.5, 51, 4, 7))],
  ['triceps', pair(ellipse(31, 69, 5.5, 11))],
  ['forearms', pair(ellipse(27, 95, 4.8, 13))],
]

function Silhouette() {
  return (
    <g className={styles.silhouette}>
      <circle cx={60} cy={17} r={11} />
      <rect x={55} y={26} width={10} height={8} rx={2} />
      <rect x={36} y={36} width={48} height={64} rx={14} />
      <rect x={24} y={42} width={14} height={68} rx={7} />
      <rect x={82} y={42} width={14} height={68} rx={7} />
      <rect x={39} y={96} width={20} height={100} rx={9} />
      <rect x={61} y={96} width={20} height={100} rx={9} />
      <ellipse cx={47} cy={200} rx={8} ry={4} />
      <ellipse cx={73} cy={200} rx={8} ry={4} />
    </g>
  )
}

function draw(shape: Shape, key: number, props: object): ReactElement {
  if (shape.kind === 'ellipse')
    return <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...props} />
  if (shape.kind === 'rect')
    return <rect key={key} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} {...props} />
  return <path key={key} d={shape.d} {...props} />
}

interface Props {
  colorOf: (muscle: MuscleId) => string
  selected: MuscleId | null
  onSelect: (muscle: MuscleId) => void
}

export function BodyMap({ colorOf, selected, onSelect }: Props) {
  const figure = (label: string, regions: [MuscleId, Shape[]][]) => (
    <figure className={styles.figure}>
      <svg viewBox="0 0 120 210" role="group" aria-label={`${label} muscles`}>
        <Silhouette />
        {regions.map(([muscle, shapes]) => (
          <g
            key={muscle}
            role="button"
            tabIndex={0}
            aria-label={MUSCLE_LABEL[muscle]}
            aria-pressed={selected === muscle}
            className={`${styles.muscle} ${selected === muscle ? styles.selected : ''}`}
            onClick={() => onSelect(muscle)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(muscle)}
          >
            {shapes.map((s, i) => draw(s, i, { fill: colorOf(muscle) }))}
          </g>
        ))}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  )

  return (
    <div className={styles.map}>
      {figure('Front', FRONT)}
      {figure('Back', BACK)}
    </div>
  )
}
