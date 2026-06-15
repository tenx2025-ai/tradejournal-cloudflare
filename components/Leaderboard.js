'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';

const money = (n) =>
  (n < 0 ? '-$' : '$') +
  Math.abs(Number(n) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

// Read-only leaderboard ranked by Net P&L. `highlightId` outlines the
// current user's own row. `onSelect` (admin only) makes rows clickable.
export function Leaderboard({ highlightId, onSelect }) {
  const supabase = createClient();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc('get_leaderboard');
      const rows = (data || []).map((r) => ({
        ...r,
        net_pnl: Number(r.net_pnl) || 0,
        closed_trades: Number(r.closed_trades) || 0,
        wins: Number(r.wins) || 0,
        losses: Number(r.losses) || 0,
      }));
      const sorted = rows.sort((a, b) => b.net_pnl - a.net_pnl);
      setRows(sorted);
      setLoading(false);
    })();
  }, [supabase]);

  if (loading)
    return (
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
        Loading leaderboard…
      </div>
    );

  if (rows.length === 0)
    return (
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
        No students yet.
      </div>
    );

  const medal = (i) => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`);

  // Show the top 10. If the current user ranks outside the top 10, append
  // their own row (with its true rank) so they can still see where they stand.
  const display = rows.slice(0, 10).map((r, i) => ({ row: r, rank: i }));
  const myRank = rows.findIndex((r) => r.id === highlightId);
  if (myRank >= 10) display.push({ row: rows[myRank], rank: myRank, gap: true });

  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '40px 1fr 0.8fr 0.7fr',
          gap: 8,
          padding: '0 12px 8px',
          fontSize: 11,
          color: 'var(--text-muted)',
        }}
      >
        <span>#</span>
        <span>Trader</span>
        <span style={{ textAlign: 'right' }}>Net P&L</span>
        <span style={{ textAlign: 'right' }}>Win %</span>
      </div>
      {display.map(({ row: r, rank: i, gap }) => {
        const winPct = r.closed_trades
          ? Math.round((r.wins / r.closed_trades) * 100)
          : 0;
        const isMe = r.id === highlightId;
        return (
          <div key={r.id}>
            {gap && (
              <div
                style={{
                  borderTop: '1px dashed var(--border)',
                  margin: '14px 0',
                }}
              />
            )}
          <div
            onClick={onSelect ? () => onSelect(r.id) : undefined}
            style={{
              display: 'grid',
              gridTemplateColumns: '40px 1fr 0.8fr 0.7fr',
              gap: 8,
              alignItems: 'center',
              padding: '12px',
              border: isMe
                ? '2px solid var(--accent)'
                : '1px solid var(--border)',
              borderRadius: 8,
              marginBottom: 6,
              fontSize: 13,
              background: isMe ? 'var(--surface-2)' : 'var(--surface)',
              cursor: onSelect ? 'pointer' : 'default',
            }}
          >
            <span style={{ fontWeight: 600, fontSize: i < 3 ? 16 : 13 }}>
              {medal(i)}
            </span>
            <span style={{ fontWeight: 500 }}>
              {r.full_name || 'Unnamed'}
              {isMe && (
                <span
                  style={{
                    marginLeft: 6,
                    fontSize: 11,
                    color: 'var(--accent)',
                  }}
                >
                  you
                </span>
              )}
            </span>
            <span
              style={{
                textAlign: 'right',
                fontWeight: 700,
                color:
                  r.net_pnl > 0
                    ? 'var(--success-fg)'
                    : r.net_pnl < 0
                    ? 'var(--danger-fg)'
                    : 'var(--text-muted)',
              }}
            >
              {money(r.net_pnl)}
            </span>
            <span style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
              {winPct}%
            </span>
          </div>
          </div>
        );
      })}
    </div>
  );
}