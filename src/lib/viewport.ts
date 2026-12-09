// iOS standalone apps can get stuck with a short viewport after the keyboard closes (or after a long
// time in the background): innerHeight stays low, and the fixed tab bar floats above the bottom until
// the app is force-quit. Hiding and re-showing a full-height element makes WebKit re-measure.
// Only runs when the viewport is measurably short and no field is focused (that would drop focus).
// See docs/research/pwa-fixed-tab-bar.md.

const TOLERANCE_PX = 4

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const editing = () => {
  const el = document.activeElement
  return !!el && (el.matches('input, textarea, select') || (el as HTMLElement).isContentEditable)
}

export function installViewportHeal(root: HTMLElement) {
  if (!isStandalone()) return
  // Tallest height seen per width, so rotating doesn't look like shrinking.
  const tallest = new Map<number, number>()
  const remember = () =>
    tallest.set(window.innerWidth, Math.max(tallest.get(window.innerWidth) ?? 0, window.innerHeight))
  remember()
  window.addEventListener('resize', remember)

  const heal = () => {
    const max = tallest.get(window.innerWidth) ?? 0
    if (editing() || max - window.innerHeight <= TOLERANCE_PX) return
    const scrollY = window.scrollY
    root.style.display = 'none'
    void root.offsetHeight // synchronous reflow between the two writes, so nothing paints
    root.style.display = ''
    window.scrollTo(0, scrollY)
  }
  // Give the keyboard time to finish closing before checking.
  document.addEventListener('focusout', () => window.setTimeout(heal, 300))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') window.setTimeout(heal, 300)
  })
}
