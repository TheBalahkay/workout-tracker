// iOS standalone apps can get stuck with a short viewport after the keyboard closes (or after a long
// time in the background): innerHeight stays roughly a keyboard shorter than the screen, so the fixed
// tab bar floats mid-screen and bottom sheets are cut off, until the app is force-quit. Hiding and
// re-showing a full-height element makes WebKit re-measure.
// Only runs when the viewport is measurably short, no field is focused (that would drop the keyboard)
// and no dialog is open. See docs/research/pwa-fixed-tab-bar.md.

const TOLERANCE_PX = 4

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const editing = () => {
  const el = document.activeElement
  return !!el && (el.matches('input, textarea, select') || (el as HTMLElement).isContentEditable)
}

/** Full-screen height for the current orientation: what an installed app should fill. */
const screenHeight = () => {
  const { width, height } = window.screen
  return window.innerWidth <= window.innerHeight || window.innerWidth < Math.max(width, height) - TOLERANCE_PX
    ? Math.max(width, height)
    : Math.min(width, height)
}

export function installViewportHeal(root: HTMLElement) {
  if (!isStandalone()) return
  // Tallest height seen per width, in case the screen size isn't what the app can fill.
  const tallest = new Map<number, number>()
  // A height a heal couldn't fix (e.g. the app really is that tall); don't retry until it changes.
  let unhealable: number | null = null
  const remember = () => {
    tallest.set(window.innerWidth, Math.max(tallest.get(window.innerWidth) ?? 0, window.innerHeight))
    if (window.innerHeight !== unhealable) unhealable = null
  }
  remember()
  window.addEventListener('resize', remember)

  const short = () => {
    const expected = Math.max(tallest.get(window.innerWidth) ?? 0, screenHeight())
    return expected - window.innerHeight > TOLERANCE_PX
  }

  let timer = 0
  const heal = () => {
    if (editing() || document.querySelector('dialog[open]') || !short()) return
    if (window.innerHeight === unhealable) return
    const before = window.innerHeight
    const scrollY = window.scrollY
    root.style.display = 'none'
    void root.offsetHeight // synchronous reflow between the two writes, so nothing paints
    root.style.display = ''
    window.scrollTo(0, scrollY)
    window.setTimeout(() => {
      if (window.innerHeight === before) unhealable = before
    }, 500)
  }
  // Debounced: give the keyboard / scroll / sheet time to settle before checking.
  const soon = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(heal, 300)
  }
  document.addEventListener('focusout', soon)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    unhealable = null
    soon()
  })
  // `close` doesn't bubble, so listen in the capture phase for every <dialog> (sheets, What's new).
  document.addEventListener('close', soon, true)
  window.addEventListener('scrollend', soon)
  window.addEventListener('pageshow', soon)
  soon()
}
