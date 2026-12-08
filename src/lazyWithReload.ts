import { lazy, type ComponentType } from 'react'

const KEY = 'iron.chunkReloaded'

/**
 * lazy() that survives a redeploy: if an old build asks for a chunk that no longer exists, reload once
 * to pick up the new build instead of crashing. The in-progress workout lives in localStorage, so a
 * reload never loses data.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load()
      sessionStorage.removeItem(KEY)
      return mod
    } catch (error) {
      if (!sessionStorage.getItem(KEY)) {
        sessionStorage.setItem(KEY, '1')
        window.location.reload()
        return new Promise<never>(() => {})
      }
      throw error
    }
  })
}
