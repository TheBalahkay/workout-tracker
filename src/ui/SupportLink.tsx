import styles from './common.module.css'

export const KOFI_URL = 'https://ko-fi.com/balahkay'

/** Optional, low-key support link. Iron is free with no ads and nothing locked. */
export function SupportLink() {
  return (
    <p className={styles.support}>
      Iron is free, ad-free, and stays that way.{' '}
      <a href={KOFI_URL} target="_blank" rel="noopener noreferrer">
        Support it on Ko-fi ☕
      </a>
    </p>
  )
}
