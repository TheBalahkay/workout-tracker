interface Props {
  values: number[]
  width?: number
  height?: number
  /** Lower is better (e.g. times). */
  invert?: boolean
}

/** Tiny SVG trend line for lists — no chart library, cheap to render dozens of. */
export function Sparkline({ values, width = 84, height = 32, invert = false }: Props) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden="true" />

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pad = 3
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2)
    const norm = (v - min) / span
    const y = pad + (invert ? norm : 1 - norm) * (height - pad * 2)
    return [x, y] as const
  })
  const rising = invert ? values.at(-1)! < values[0] : values.at(-1)! > values[0]
  const color = rising ? 'var(--accent)' : 'var(--muted)'
  const [lx, ly] = pts.at(-1)!

  return (
    <svg width={width} height={height} aria-hidden="true">
      <polyline
        points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lx} cy={ly} r={3} fill={color} />
    </svg>
  )
}
