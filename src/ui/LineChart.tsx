import { useEffect, useRef } from 'react'
import {
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartDataset,
} from 'chart.js'

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip)

export interface Series {
  label: string
  data: (number | null)[]
  color: string
  /** Per-point colors, e.g. pink for PRs, grey for excluded logs. */
  pointColors?: string[]
  pointRadius?: number[]
  dashed?: boolean
  fill?: boolean
}

interface Props {
  labels: string[]
  series: Series[]
  height?: number
  formatValue?: (n: number) => string
  /** Lower is better (e.g. times) — flips the y axis so "up" always means progress. */
  invert?: boolean
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** ISO dates become "M/D"; any other label (e.g. "Mon") is shown as-is. */
const shortDate = (label: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(label)) return label
  const [, m, d] = label.split('-').map(Number)
  return `${m}/${d}`
}

export function LineChart({ labels, series, height = 220, formatValue = String, invert = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvas.current) return
    const muted = css('--muted')
    const grid = css('--border')

    // Theme colors arrive as CSS variables; Chart.js needs literal values.
    const resolve = (c: string) => (c.startsWith('var(') ? css(c.slice(4, -1)) : c)
    const datasets: ChartDataset<'line'>[] = series.map((raw) => {
      const s = { ...raw, color: resolve(raw.color), pointColors: raw.pointColors?.map(resolve) }
      return {
        label: s.label,
        data: s.data,
        borderColor: s.color,
        backgroundColor: s.fill ? `${s.color}22` : s.color,
        fill: s.fill ? 'origin' : false,
        borderWidth: s.dashed ? 1.5 : 2.5,
        borderDash: s.dashed ? [6, 5] : undefined,
        pointRadius: s.pointRadius ?? (s.dashed ? 0 : 3),
        pointHoverRadius: 6,
        pointBackgroundColor: s.pointColors ?? s.color,
        pointBorderColor: s.pointColors ?? s.color,
        tension: 0.3,
        spanGaps: true,
      }
    })

    const chart = new Chart(canvas.current, {
      type: 'line',
      data: { labels: labels.map(shortDate), datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: (item) => !series[item.datasetIndex]?.dashed,
            callbacks: {
              title: (items) => labels[items[0].dataIndex],
              label: (item) => `${item.dataset.label}: ${formatValue(item.parsed.y ?? 0)}`,
            },
          },
        },
        scales: {
          x: { ticks: { color: muted, maxRotation: 0, autoSkipPadding: 16 }, grid: { display: false } },
          y: {
            reverse: invert,
            ticks: { color: muted, callback: (v) => formatValue(Number(v)) },
            grid: { color: grid },
            border: { display: false },
          },
        },
      },
    })
    return () => chart.destroy()
  }, [labels, series, formatValue, invert])

  return (
    <div style={{ position: 'relative', height }}>
      <canvas ref={canvas} />
    </div>
  )
}
