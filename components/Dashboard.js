'use client';

import { useState } from 'react';
import { ui } from '../lib/ui';
import { useIsMobile } from '../lib/useIsMobile';
import {
  summarize,
  netPnl,
  maxDrawdown,
  avgWinLoss,
  journalScore,
  dailyPnl,
  monthlyPnl,
} from '../lib/trading';

const money = (n) =>
  (n < 0 ? '-$' : '$') +
  Math.abs(Number(n) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const moneyK = (n) => {
  const a = Math.abs(n);
  if (a >= 1000) return (n < 0 ? '-$' : '$') + (a / 1000).toFixed(1) + 'K';
  return money(n);
};

function MetricCard({ label, children }) {
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '16px 18px',
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
        {label}
      </div>
      {children}
    </div>
  );
}

// Spacious hexagonal radar for the 6 score axes (0-100 each).
function Radar({ axes }) {
  const keys = Object.keys(axes);
  const n = keys.length;
  const cx = 175,
    cy = 165,
    R = 115;
  const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i, r) => [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r];

  const rings = [0.2, 0.4, 0.6, 0.8, 1].map((f) =>
    keys.map((_, i) => pt(i, R * f).join(',')).join(' ')
  );
  const dataPoly = keys
    .map((k, i) => pt(i, (axes[k] / 100) * R).join(','))
    .join(' ');

  return (
    <svg viewBox="0 0 350 330" style={{ width: '100%', maxWidth: 360 }}>
      {rings.map((r, i) => (
        <polygon key={i} points={r} fill="none" stroke="var(--border)" strokeWidth="1" />
      ))}
      {keys.map((k, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" />;
      })}
      <polygon
        points={dataPoly}
        fill="rgba(245,197,24,0.22)"
        stroke="#f5c518"
        strokeWidth="2"
      />
      {keys.map((k, i) => {
        const r = (axes[k] / 100) * R;
        const [x, y] = pt(i, r);
        return <circle key={'d' + i} cx={x} cy={y} r="3" fill="#f5c518" />;
      })}
      {keys.map((k, i) => {
        const [x, y] = pt(i, R + 24);
        return (
          <text
            key={k}
            x={x}
            y={y}
            fontSize="12"
            fill="var(--text-muted)"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {k}
          </text>
        );
      })}
    </svg>
  );
}

// Horizontal gradient score bar (red -> yellow -> green) with marker.
function ScoreBar({ value }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ fontSize: 30, fontWeight: 800, minWidth: 64 }}>
        {value.toFixed(2)}
      </div>
      <div style={{ flex: 1 }}>
        <div
          style={{
            position: 'relative',
            height: 8,
            borderRadius: 4,
            background:
              'linear-gradient(90deg,#ef4444 0%,#f59e0b 35%,#eab308 50%,#84cc16 70%,#22c55e 100%)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: `calc(${pct}% - 7px)`,
              top: -3,
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: '#fff',
              border: '2px solid var(--surface)',
              boxShadow: '0 0 0 1px var(--border)',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 10,
            color: 'var(--text-muted)',
            marginTop: 4,
          }}
        >
          <span>0</span>
          <span>20</span>
          <span>40</span>
          <span>60</span>
          <span>80</span>
          <span>100</span>
        </div>
      </div>
    </div>
  );
}

// Compact month calendar with per-day $ and weekly totals.
function MiniCalendar({ trades }) {
  const isMobile = useIsMobile();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const pnlMap = dailyPnl(trades);
  // also count trades + win% per day
  const dayMeta = {};
  trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .forEach((t) => {
      const day = new Date(t.closed_at).toISOString().slice(0, 10);
      const m = (dayMeta[day] = dayMeta[day] || { count: 0, wins: 0 });
      m.count += 1;
      if (t.status === 'win') m.wins += 1;
    });

  const first = new Date(cursor.year, cursor.month, 1);
  const startWeekday = first.getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const monthName = first.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });

  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(
      d
    ).padStart(2, '0')}`;
    cells.push({ d, pnl: pnlMap[key], meta: dayMeta[key] });
  }
  // pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);

  // weekly totals
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    const wk = cells.slice(i, i + 7);
    const total = wk.reduce((s, c) => s + (c && c.pnl ? c.pnl : 0), 0);
    const days = wk.filter((c) => c && c.meta).length;
    weeks.push({ total, days });
  }

  function shift(delta) {
    let m = cursor.month + delta,
      y = cursor.year;
    if (m < 0) {
      m = 11;
      y--;
    } else if (m > 11) {
      m = 0;
      y++;
    }
    setCursor({ year: y, month: m });
  }

  function cellBg(pnl) {
    if (pnl === undefined) return 'var(--surface-2)';
    if (pnl > 0) return 'var(--success-bg)';
    if (pnl < 0) return 'var(--danger-bg)';
    return 'var(--info-bg)';
  }
  function cellFg(pnl) {
    if (pnl === undefined) return 'var(--text-muted)';
    if (pnl > 0) return 'var(--success-fg)';
    if (pnl < 0) return 'var(--danger-fg)';
    return 'var(--info-fg)';
  }

  // monthly totals for the header
  const monthTotal = cells.reduce((s, c) => s + (c && c.pnl ? c.pnl : 0), 0);
  const monthDays = cells.filter((c) => c && c.meta).length;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <button onClick={() => shift(-1)} style={navBtn}>
          ‹
        </button>
        <div style={{ fontWeight: 600, fontSize: 16 }}>{monthName}</div>
        <button onClick={() => shift(1)} style={navBtn}>
          ›
        </button>
        <button
          onClick={() => {
            const d = new Date();
            setCursor({ year: d.getFullYear(), month: d.getMonth() });
          }}
          style={{ ...navBtn, width: 'auto', padding: '0 12px', fontSize: 12 }}
        >
          This month
        </button>
        <div
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          <span>Monthly stats:</span>
          <span
            style={{
              fontWeight: 700,
              color:
                monthTotal > 0
                  ? 'var(--success-fg)'
                  : monthTotal < 0
                  ? 'var(--danger-fg)'
                  : 'var(--text)',
            }}
          >
            {moneyK(monthTotal)}
          </span>
          <span
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 20,
              padding: '2px 10px',
            }}
          >
            {monthDays} days
          </span>
        </div>
      </div>

      {isMobile ? (
        // Mobile: a readable vertical list of active trading days.
        (() => {
          const active = cells.filter((c) => c && c.pnl !== undefined);
          if (active.length === 0)
            return (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--text-muted)',
                  padding: '12px 2px',
                }}
              >
                No trades this month.
              </div>
            );
          const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {active.map((c) => {
                const date = new Date(cursor.year, cursor.month, c.d);
                return (
                  <div
                    key={c.d}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      background: cellBg(c.pnl),
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '12px 14px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>
                        {dow[date.getDay()]} {c.d}
                      </div>
                      {c.meta && (
                        <div
                          style={{ fontSize: 12, color: 'var(--text-muted)' }}
                        >
                          {c.meta.count}{' '}
                          {c.meta.count === 1 ? 'trade' : 'trades'} ·{' '}
                          {Math.round((c.meta.wins / c.meta.count) * 100)}% win
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 700,
                        color: cellFg(c.pnl),
                      }}
                    >
                      {money(c.pnl)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
        {/* calendar grid */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 4,
              marginBottom: 4,
            }}
          >
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div
                key={d}
                style={{
                  textAlign: 'center',
                  fontSize: 12,
                  fontWeight: 500,
                  color: 'var(--text-muted)',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '6px 0',
                }}
              >
                {d}
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 4,
            }}
          >
            {cells.map((c, i) => (
              <div
                key={i}
                style={{
                  minHeight: 92,
                  borderRadius: 8,
                  background: c ? cellBg(c.pnl) : 'transparent',
                  border: c ? '1px solid var(--border)' : 'none',
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {c && (
                  <>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-muted)',
                        textAlign: 'right',
                      }}
                    >
                      {c.d}
                    </div>
                    {c.pnl !== undefined && (
                      <div
                        style={{
                          flex: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          textAlign: 'center',
                          lineHeight: 1.3,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            color: cellFg(c.pnl),
                          }}
                        >
                          {moneyK(c.pnl)}
                        </div>
                        {c.meta && (
                          <div
                            style={{ fontSize: 10, color: 'var(--text-muted)' }}
                          >
                            {c.meta.count} {c.meta.count === 1 ? 'trade' : 'trades'}
                            <br />
                            {Math.round((c.meta.wins / c.meta.count) * 100)}%
                          </div>
                        )}
                      </div>
                    )}
                    {c.meta && (
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 5,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          width: 5,
                          height: 5,
                          borderRadius: '50%',
                          background: cellFg(c.pnl),
                          opacity: 0.7,
                        }}
                      />
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* weekly totals */}
        <div style={{ width: 104, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ height: 33 }} />
          {weeks.map((w, i) => (
            <div
              key={i}
              style={{
                minHeight: 92,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 3,
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Week {i + 1}
              </div>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color:
                    w.total > 0
                      ? 'var(--success-fg)'
                      : w.total < 0
                      ? 'var(--danger-fg)'
                      : 'var(--text-muted)',
                }}
              >
                {moneyK(w.total)}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {w.days} {w.days === 1 ? 'day' : 'days'}
              </div>
            </div>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}

const navBtn = {
  background: 'transparent',
  border: '1px solid var(--border)',
  borderRadius: 6,
  color: 'var(--text-muted)',
  cursor: 'pointer',
  fontSize: 14,
  width: 26,
  height: 26,
};

export function Dashboard({ trades }) {
  const sm = summarize(trades);
  const net = netPnl(trades);
  const dd = maxDrawdown(trades);
  const { avgWin, avgLoss } = avgWinLoss(trades);
  const score = journalScore(trades);

  // monthly bars
  const map = monthlyPnl(trades);
  const monthLabel = (ym) => {
    const [y, m] = ym.split('-');
    return new Date(Number(y), Number(m) - 1, 1).toLocaleString('default', {
      month: 'short',
      year: '2-digit',
    });
  };
  // Always show every month Jan–Dec of the current year, in order, even
  // months with no trades (they render as $0 bars).
  const chartYear = new Date().getFullYear();
  const bars = Array.from({ length: 12 }, (_, i) => {
    const ym = `${chartYear}-${String(i + 1).padStart(2, '0')}`;
    return { date: monthLabel(ym), pnl: Number((map[ym] || 0).toFixed(2)) };
  });

  return (
    <div style={{ marginBottom: 24 }}>
      {/* top metric cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <MetricCard label="Net P&L">
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              color: net > 0 ? 'var(--success-fg)' : net < 0 ? 'var(--danger-fg)' : 'var(--text)',
            }}
          >
            {money(net)}
          </div>
        </MetricCard>
        <MetricCard label="Trade win %">
          <div style={{ fontSize: 26, fontWeight: 700 }}>{sm.winRate}%</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {sm.wins}W · {sm.losses}L
          </div>
        </MetricCard>
        <MetricCard label="Max drawdown">
          <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--danger-fg)' }}>
            {money(dd)}
          </div>
        </MetricCard>
        <MetricCard label="Avg win / loss">
          <div style={{ fontSize: 26, fontWeight: 700 }}>
            {avgLoss ? (avgWin / avgLoss).toFixed(2) : '—'}
          </div>
          <div style={{ fontSize: 11 }}>
            <span style={{ color: 'var(--success-fg)' }}>{money(avgWin)}</span>{' '}
            <span style={{ color: 'var(--text-muted)' }}>/</span>{' '}
            <span style={{ color: 'var(--danger-fg)' }}>{money(avgLoss)}</span>
          </div>
        </MetricCard>
      </div>

      {/* score panel */}
      <div style={{ ...ui.card, marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
          JournalX score
        </div>
        <div
          style={{
            display: 'flex',
            gap: 24,
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: '0 1 320px', maxWidth: '100%', display: 'flex', justifyContent: 'center' }}>
            <Radar axes={score.axes} />
          </div>
          <div style={{ flex: '1 1 260px', minWidth: 200 }}>
            <div
              style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}
            >
              Your JournalX score
            </div>
            <ScoreBar value={score.overall} />
          </div>
        </div>
      </div>

      {/* calendar — full width */}
      <div style={{ ...ui.card, marginBottom: 16 }}>
        <MiniCalendar trades={trades} />
      </div>

      {/* net monthly P&L bars (lightweight, no chart library) */}
      <div style={ui.card}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
          Net monthly P&L
        </div>
        {bars.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Close a trade to see monthly P&L.
          </div>
        ) : (
          <MonthlyBars bars={bars} />
        )}
      </div>
    </div>
  );
}

// Pure-CSS monthly bar chart — green up, red down, zero baseline in the middle.
function MonthlyBars({ bars }) {
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.pnl)));
  const H = 150; // px total height for bars
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 10, overflowX: 'auto' }}>
      {bars.map((b, i) => {
        const frac = Math.abs(b.pnl) / max;
        const barH = Math.max(2, Math.round(frac * (H / 2)));
        const up = b.pnl >= 0;
        return (
          <div
            key={i}
            style={{
              flex: '1 0 44px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 44,
            }}
            title={`${b.date}: ${money(b.pnl)}`}
          >
            {/* top half (positive) */}
            <div
              style={{
                height: H / 2,
                display: 'flex',
                alignItems: 'flex-end',
                width: '100%',
                justifyContent: 'center',
              }}
            >
              {up && (
                <div
                  style={{
                    width: '70%',
                    height: barH,
                    background: '#22c55e',
                    borderRadius: '4px 4px 0 0',
                  }}
                />
              )}
            </div>
            {/* zero line */}
            <div style={{ width: '100%', height: 1, background: 'var(--border)' }} />
            {/* bottom half (negative) */}
            <div
              style={{
                height: H / 2,
                display: 'flex',
                alignItems: 'flex-start',
                width: '100%',
                justifyContent: 'center',
              }}
            >
              {!up && (
                <div
                  style={{
                    width: '70%',
                    height: barH,
                    background: '#ef4444',
                    borderRadius: '0 0 4px 4px',
                  }}
                />
              )}
            </div>
            <div
              style={{
                fontSize: 10,
                color: 'var(--text-muted)',
                marginTop: 6,
                whiteSpace: 'nowrap',
              }}
            >
              {b.date}
            </div>
            <div
              style={{
                fontSize: 10,
                fontWeight: 600,
                color: up ? 'var(--success-fg)' : 'var(--danger-fg)',
              }}
            >
              {moneyK(b.pnl)}
            </div>
          </div>
        );
      })}
    </div>
  );
}