# Research: PWA bottom tab bar drifting off the bottom (2026-12-08)

Symptom (owner, installed iOS PWA): the fixed bottom tab bar no longer stays stuck to the bottom.

## Known iOS causes (all match our setup: viewport-fit=cover, black-translucent status bar, shell min-height 100dvh, fixed tab bar)
1. **Launch-height bug** (github.com/LivingSparks10/ios-pwa-status-bar-gap, measured on iOS 18.2, Dec 2026): a Home Screen app with `black-translucent` + `viewport-fit=cover` launched upright starts one status bar short (innerHeight 873 vs 932 on a 430×932 phone); a root sized with **100dvh or 100% stays short** and fixed bottom bars sit ~59 pt too high with an empty band below. Fix that worked 3/3 launches: in `@media (display-mode: standalone)` size `html, body` with **100vh**; iOS then grows the app to full height within ~0.4–0.9 s and fires `resize`. Rewriting meta tags / scrollTo / fake resize did not help.
2. **Keyboard-shrink bug** (dev.to/cederhook, iOS 17/18 standalone): after the software keyboard opens once, innerHeight / visualViewport / 100dvh shrink (e.g. 932→873) and never recover until force-quit; fixed bottom bar floats ~59 px high. interactive-widget, html/body position:fixed, height:100% chains did NOT fix it. What did: after input blur, if innerHeight is below the max seen, toggle display none→'' on a full-viewport element with a sync reflow — WebKit re-measures and the bar drops back.
3. **iOS 26.0** (Apple Developer Forums thread 799216): standalone apps miscalculated the bottom as if Safari's toolbar were present after the keyboard closed; **Safari 26.1 release notes: 'Fixed a bottom gap appearing on layouts with viewport-sized fixed containers on iOS (158055568)'**. A reply suggests scrolling a child container instead of the document as a workaround.
4. **Long-running sessions** (Apple Developer Forums 744327, iOS 17): fixed bottom bar shifts up after hours backgrounded + repeated <dialog> use; unresolved upstream. One reply fixed a drawer-induced shift with `html { min-height: calc(100% + env(safe-area-inset-top)) }`.

## Decisions for Iron
- Size `html, body` (and the shell) with 100vh in standalone, 100dvh in a browser tab (cause 1).
- Add a small viewport 'heal' after any input blur / visibility change that only runs when innerHeight is measurably below the max seen (cause 2 and 4).
- Ask the owner which iOS version and whether it starts after typing; keep this file updated with what fixed it on device.


## On-device evidence (owner screenshots, 2026-12-08, deployed build 71d6c97)
- Profile page scrolled down: the tab bar sits at ~62% of the screen height with page content visible
  below it. The achievement sheet's bottom edge sits at ~67% and its top is cut off under the status bar.
- Both fixed layers are laid out against a box about a **keyboard height** shorter than the screen.
  That matches cause 2 (the viewport stuck short after the keyboard), not the ~59 pt launch gap of cause 1.
  The sheet sized itself with `100dvh`, which still reported full height, so it was taller than that box.
- Fixes shipped:
  - Sheets size with `%` of their fixed containing block, not `dvh`, so they always fit the box they're in.
  - `src/lib/viewport.ts` heals when `innerHeight` is below the screen height. It checks after
    focusout, after a `<dialog>` closes, after a scroll ends, and on resume. It skips while typing or
    while a dialog is open, and stops retrying a height a heal couldn't change.
- To confirm on device: if the bar still floats, note the iOS version, and whether it starts after typing
  (a search, a comment or a set field) or after opening a sheet.
