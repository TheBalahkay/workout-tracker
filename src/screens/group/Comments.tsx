import { useState } from 'react'
import type { Comment } from '../../data/groupData'
import { api, useApi } from '../../data/mutations'
import ui from '../../ui/common.module.css'
import styles from './group.module.css'

interface Props {
  sessionId: string
  sessionOwnerId: string
  comments: Comment[]
  me: string
  names: Map<string, string>
  /** Lifts in the workout, so a comment can be about one of them. */
  lifts: { id: string; name: string }[]
}

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function Comments({ sessionId, sessionOwnerId, comments, me, names, lifts }: Props) {
  const [body, setBody] = useState('')
  const [target, setTarget] = useState('')
  const add = useApi(api.addComment)
  const remove = useApi(api.deleteComment)
  const liftName = new Map(lifts.map((l) => [l.id, l.name]))

  return (
    <section className={styles.comments}>
      <h3 className={ui.kicker}>Comments · {comments.length}</h3>
      {comments.length === 0 && <p className={ui.muted}>No comments yet. Say something nice.</p>}
      <ul className={styles.commentList}>
        {comments.map((c) => (
          <li key={c.id} className={styles.comment}>
            <p className={styles.commentMeta}>
              <strong>{names.get(c.author_id) ?? 'Someone'}</strong>
              {c.session_exercise_id && liftName.has(c.session_exercise_id) && (
                <span className={`${ui.chip} ${ui.chipMuted}`}>{liftName.get(c.session_exercise_id)}</span>
              )}
              <span className={ui.muted}>{when(c.created_at)}</span>
            </p>
            <p>{c.body}</p>
            {(c.author_id === me || sessionOwnerId === me) && (
              <button
                type="button"
                className={styles.commentDelete}
                disabled={remove.isPending}
                onClick={() => confirm('Delete this comment?') && remove.mutate([c.id])}
              >
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className={styles.commentForm}>
        {lifts.length > 0 && (
          <select className={ui.select} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="About">
            <option value="">About the whole workout</option>
            {lifts.map((l) => (
              <option key={l.id} value={l.id}>
                About {l.name}
              </option>
            ))}
          </select>
        )}
        <textarea
          className={`${ui.input} ${styles.commentInput}`}
          placeholder="Nice PR! / How did that feel?"
          maxLength={500}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button
          type="button"
          className={ui.primary}
          disabled={!body.trim() || add.isPending}
          onClick={() =>
            add.mutate(
              [{ author_id: me, session_id: sessionId, session_exercise_id: target || null, body: body.trim() }],
              { onSuccess: () => setBody('') },
            )
          }
        >
          {add.isPending ? 'Posting…' : 'Post comment'}
        </button>
        {add.isError && <p className={ui.errorText}>Couldn’t post — try again.</p>}
      </div>
    </section>
  )
}
