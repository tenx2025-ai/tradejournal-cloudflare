'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { summarize } from '../../lib/trading';
import { TopBar } from '../../components/TopBar';
import { Leaderboard } from '../../components/Leaderboard';
import { PageSkeleton } from '../../components/Skeleton';

export default function Roster() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [role, setRole] = useState('');
  const [sortBy, setSortBy] = useState('winRate');
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const PAGE_SIZE = 20;

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        router.replace('/login');
        return;
      }
      const { data: me } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', u.user.id)
        .single();
      if (!me || (me.role !== 'admin' && me.role !== 'mentor')) {
        router.replace('/journal');
        return;
      }
      setRole(me.role);

      // RLS automatically limits this: admin sees all students,
      // mentor sees only their assigned students.
      const { data: students } = await supabase
        .from('profiles')
        .select('id, full_name, email, mobile, archived')
        .eq('role', 'student');

      // Fetch every student's trades in ONE query instead of one per student
      // (was N+1 — 1 + 1-per-student round-trips). Group locally, then reuse
      // the same summarize() so the stats are identical.
      const ids = (students || []).map((s) => s.id);
      let byStudent = {};
      if (ids.length) {
        const { data: trades } = await supabase
          .from('trades')
          .select('student_id, status, pips, rr_planned')
          .in('student_id', ids);
        byStudent = (trades || []).reduce((acc, t) => {
          (acc[t.student_id] ||= []).push(t);
          return acc;
        }, {});
      }
      const withStats = (students || []).map((st) => ({
        ...st,
        stats: summarize(byStudent[st.id] || []),
      }));
      setRows(withStats);
      setLoading(false);
    })();
  }, [supabase, router]);

  if (loading) return <PageSkeleton cards={3} />;

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  const visible = rows.filter((r) => (showArchived ? true : !r.archived));
  const archivedCount = rows.filter((r) => r.archived).length;
  // Search narrows the list by name or mobile; empty query shows everyone.
  const q = query.trim().toLowerCase();
  const matched = q
    ? visible.filter(
        (r) =>
          (r.full_name || '').toLowerCase().includes(q) ||
          (r.mobile || '').toLowerCase().includes(q)
      )
    : visible;
  const sorted = [...matched].sort(
    (a, b) => (b.stats[sortBy] || 0) - (a.stats[sortBy] || 0)
  );
  // Paginate to 20 per view. Clamp the page in case filters shrank the list.
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const paged = sorted.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const head = {
    display: 'grid',
    gridTemplateColumns: '1.4fr 1fr 0.7fr 0.7fr 0.7fr 0.6fr 0.6fr',
    gap: 8,
    padding: '0 12px 8px',
    fontSize: 11,
    color: 'var(--text-muted)',
  };
  const row = {
    ...head,
    padding: '12px',
    border: '1px solid var(--border)',
    borderRadius: 8,
    marginBottom: 6,
    fontSize: 13,
    color: 'var(--text)',
    alignItems: 'center',
    textDecoration: 'none',
  };

  return (
    <main style={ui.page}>
      <TopBar
        links={role === 'admin' ? [{ href: '/storage', label: '💾 Storage' }] : []}
        onLogout={logout}
      />

      <div style={{ ...ui.card, marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
          🏆 Leaderboard
        </div>
        <Leaderboard onSelect={(id) => router.push(`/student/${id}`)} />
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            All students
            <span style={{ marginLeft: 6, fontWeight: 400, color: 'var(--text-muted)' }}>
              ({visible.length})
            </span>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name or mobile…"
            style={{ ...ui.input, width: 240, maxWidth: '60vw' }}
          />
          {archivedCount > 0 && (
            <button
              onClick={() => {
                setShowArchived((s) => !s);
                setPage(0);
              }}
              style={{
                ...ui.buttonGhost,
                fontSize: 12,
                padding: '4px 10px',
              }}
            >
              {showArchived
                ? 'Hide archived'
                : `Show archived (${archivedCount})`}
            </button>
          )}
        </div>
        <select
          style={{ ...ui.input, width: 'auto' }}
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(0);
          }}
        >
          <option value="winRate">Sort: win rate</option>
          <option value="avgRR">Sort: avg R:R</option>
          <option value="totalPips">Sort: total pips</option>
          <option value="closed">Sort: trades</option>
        </select>
      </div>

      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ minWidth: 560 }}>
          <div style={head}>
            <span>Student</span>
            <span>Mobile</span>
            <span>Win rate</span>
            <span>Avg R:R</span>
            <span>Pips</span>
            <span>Trades</span>
            <span>Expect.</span>
          </div>

          {paged.map((st) => (
            <Link key={st.id} href={`/student/${st.id}`} style={row}>
              <span style={{ fontWeight: 600 }}>
                {st.full_name || 'Unnamed'}
                {st.archived && (
                  <span
                    style={{
                      marginLeft: 6,
                      fontSize: 10,
                      fontWeight: 500,
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '1px 6px',
                    }}
                  >
                    archived
                  </span>
                )}
              </span>
              <span style={{ color: 'var(--text)' }}>{st.mobile || '—'}</span>
              <span>{st.stats.winRate}%</span>
              <span>{st.stats.avgRR}</span>
              <span
                style={{
                  color:
                    st.stats.totalPips > 0
                      ? 'var(--success-fg)'
                      : st.stats.totalPips < 0
                      ? 'var(--danger-fg)'
                      : 'var(--text-muted)',
                }}
              >
                {st.stats.totalPips > 0 ? '+' : ''}
                {st.stats.totalPips}
              </span>
              <span>{st.stats.closed}</span>
              <span>{st.stats.expectancy}</span>
            </Link>
          ))}

          {sorted.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {q ? `No students match “${query.trim()}”.` : 'No students yet.'}
            </div>
          )}

          {pageCount > 1 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                marginTop: 12,
              }}
            >
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage === 0}
                style={{
                  ...ui.buttonGhost,
                  fontSize: 12,
                  padding: '4px 10px',
                  opacity: safePage === 0 ? 0.5 : 1,
                }}
              >
                Prev
              </button>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Page {safePage + 1} of {pageCount}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                disabled={safePage >= pageCount - 1}
                style={{
                  ...ui.buttonGhost,
                  fontSize: 12,
                  padding: '4px 10px',
                  opacity: safePage >= pageCount - 1 ? 0.5 : 1,
                }}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}