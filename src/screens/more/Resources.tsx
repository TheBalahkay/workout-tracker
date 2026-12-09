import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { AppData } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { BackHeader, Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './more.module.css'

const KINDS = [
  { id: 'video', label: 'Video', icon: '▶' },
  { id: 'article', label: 'Article', icon: '¶' },
  { id: 'program', label: 'Program', icon: '☰' },
  { id: 'other', label: 'Other', icon: '↗' },
] as const

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Curated videos, articles and programs. Everyone can browse; admins add and remove. */
export function Resources({ data, onBack }: { data: AppData; onBack: () => void }) {
  const resources = useQuery({ queryKey: ['resources'], queryFn: api.listResources, staleTime: 5 * 60_000 })
  const remove = useApi(api.deleteResource)
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const isAdmin = data.profile.is_admin

  const all = resources.data ?? []
  const tags = [...new Set(all.flatMap((r) => r.tags))].sort()
  const q = query.trim().toLowerCase()
  const list = all.filter(
    (r) =>
      (!tag || r.tags.includes(tag)) &&
      (!q || r.title.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q)),
  )

  return (
    <div>
      <BackHeader
        title="Resources"
        onBack={onBack}
        action={
          isAdmin && !adding ? (
            <button type="button" className={styles.linkButton} onClick={() => setAdding(true)}>
              + Add
            </button>
          ) : undefined
        }
      />
      <p className={styles.hint}>Videos, articles and programs worth your time.</p>

      {adding && <AddResource data={data} onDone={() => setAdding(false)} />}

      <Section>
        <input
          className={ui.input}
          type="search"
          placeholder="Search resources"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {tags.length > 0 && (
          <div className={styles.tagFilter}>
            <button
              type="button"
              className={`${ui.chip} ${tag === null ? ui.chipLevel : ui.chipMuted}`}
              onClick={() => setTag(null)}
            >
              All
            </button>
            {tags.map((t) => (
              <button
                key={t}
                type="button"
                className={`${ui.chip} ${tag === t ? ui.chipLevel : ui.chipMuted}`}
                onClick={() => setTag(tag === t ? null : t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {resources.isPending && <p className={ui.muted}>Loading…</p>}
        {!resources.isPending && list.length === 0 && (
          <Empty>
            {all.length ? 'Nothing matches.' : isAdmin ? 'Nothing here yet — tap + Add.' : 'Nothing here yet.'}
          </Empty>
        )}
        <div className={ui.list}>
          {list.map((r) => {
            const kind = KINDS.find((k) => k.id === r.kind) ?? KINDS[3]
            return (
              <div key={r.id} className={`${ui.card} ${styles.resource}`}>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className={styles.resourceLink}>
                  <span className={styles.resourceIcon} aria-hidden="true">
                    {kind.icon}
                  </span>
                  <span className={styles.menuText}>
                    <span className={styles.menuTitle}>{r.title}</span>
                    <span className={ui.muted}>
                      {kind.label} · {host(r.url)}
                    </span>
                  </span>
                  <span className={styles.chevron}>↗</span>
                </a>
                {r.description && <p className={styles.resourceDesc}>{r.description}</p>}
                {(r.tags.length > 0 || isAdmin) && (
                  <div className={styles.resourceFoot}>
                    <span className={styles.tagFilter}>
                      {r.tags.map((t) => (
                        <span key={t} className={`${ui.chip} ${ui.chipMuted}`}>
                          {t}
                        </span>
                      ))}
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        className={styles.removeLink}
                        onClick={() => confirm(`Remove “${r.title}”?`) && remove.mutate([r.id])}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}

function AddResource({ data, onDone }: { data: AppData; onDone: () => void }) {
  const add = useApi(api.addResource)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [kind, setKind] = useState('video')
  const [tags, setTags] = useState('')
  const [description, setDescription] = useState('')
  const validUrl = /^https?:\/\/\S+$/.test(url.trim())

  return (
    <div className={`${ui.card} ${styles.form}`}>
      <input
        className={ui.input}
        type="url"
        inputMode="url"
        autoCapitalize="none"
        placeholder="https://youtube.com/…"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value)
          if (/youtu\.?be/.test(e.target.value)) setKind('video')
        }}
      />
      <input className={ui.input} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <select className={ui.select} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type">
        {KINDS.map((k) => (
          <option key={k.id} value={k.id}>
            {k.label}
          </option>
        ))}
      </select>
      <input
        className={ui.input}
        placeholder="Tags, comma separated (e.g. knees, recovery, beginner)"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
      />
      <textarea
        className={`${ui.input} ${styles.textarea}`}
        placeholder="Why it’s worth watching (optional)"
        maxLength={500}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      {add.isError && <p className={styles.error}>Couldn’t save — check the link and try again.</p>}
      <div className={ui.grid2}>
        <button type="button" className={ui.secondary} onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={!title.trim() || !validUrl || add.isPending}
          onClick={() =>
            add.mutate(
              [
                {
                  title: title.trim(),
                  url: url.trim(),
                  kind,
                  tags: tags
                    .split(',')
                    .map((t) => t.trim().toLowerCase())
                    .filter(Boolean),
                  description: description.trim() || null,
                  created_by: data.profile.id,
                },
              ],
              { onSuccess: onDone },
            )
          }
        >
          {add.isPending ? 'Saving…' : 'Add resource'}
        </button>
      </div>
    </div>
  )
}
