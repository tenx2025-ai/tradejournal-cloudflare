// lib/ui.js — shared, theme-aware style helpers (use CSS variables from theme.js)

export const ui = {
  page: {
    maxWidth: 960,
    margin: '0 auto',
    padding: '10px 16px 24px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    color: 'var(--text)',
  },
  card: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid var(--border)',
    borderRadius: 8,
    fontSize: 14,
    boxSizing: 'border-box',
    background: 'var(--surface)',
    color: 'var(--text)',
  },
  readonly: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid var(--border)',
    borderRadius: 8,
    fontSize: 14,
    boxSizing: 'border-box',
    background: 'var(--surface-2)',
    color: 'var(--text-muted)',
    display: 'flex',
    alignItems: 'center',
  },
  label: {
    display: 'block',
    fontSize: 12,
    color: 'var(--text-muted)',
    margin: '0 0 4px',
  },
  button: {
    padding: '10px 16px',
    background: 'var(--accent)',
    color: 'var(--accent-contrast)',
    border: 'none',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  buttonGhost: {
    padding: '8px 14px',
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    fontSize: 13,
    cursor: 'pointer',
  },
  error: { color: 'var(--danger-fg)', fontSize: 13, marginTop: 8 },
  pill: (bg, fg) => ({
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 6,
    background: bg,
    color: fg,
  }),
  // Theme-aware pill colors by trade status
  statusPill: (status) => {
    const map = {
      open: ['var(--info-bg)', 'var(--info-fg)'],
      win: ['var(--success-bg)', 'var(--success-fg)'],
      loss: ['var(--danger-bg)', 'var(--danger-fg)'],
      breakeven: ['var(--neutral-bg)', 'var(--neutral-fg)'],
    };
    const [bg, fg] = map[status] || map.breakeven;
    return {
      fontSize: 11,
      fontWeight: 600,
      padding: '2px 8px',
      borderRadius: 6,
      background: bg,
      color: fg,
    };
  },
};
