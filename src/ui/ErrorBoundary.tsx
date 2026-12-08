import { Component, type ReactNode } from 'react'

/** Last line of defence: show a reload button instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <p style={{ marginBottom: 12 }}>Something went wrong — probably a fresh update.</p>
        <button
          type="button"
          style={{
            minHeight: 48,
            padding: '0 20px',
            border: 0,
            borderRadius: 12,
            background: 'var(--accent)',
            color: 'var(--accent-text)',
            fontWeight: 800,
          }}
          onClick={() => window.location.reload()}
        >
          Reload Iron
        </button>
        <p style={{ marginTop: 12, color: 'var(--muted)', fontSize: 13 }}>
          Your workout in progress is saved on this phone.
        </p>
      </div>
    )
  }
}
