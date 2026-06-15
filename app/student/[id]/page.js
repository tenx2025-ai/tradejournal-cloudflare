'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase';
import { ui } from '../../../lib/ui';
import { TopBar } from '../../../components/TopBar';
import { Dashboard } from '../../../components/Dashboard';
import { PageSkeleton } from '../../../components/Skeleton';

export default function StudentDetail() {
  const router = useRouter();
  const params = useParams();
  const supabase = createClient();
  const studentId = params.id;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [trades, setTrades] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [myRole, setMyRole] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState(null); // trade id being deleted
  const [confirmDel, setConfirmDel] = useState(null); // trade pending delete confirm
  const [delErr, setDelErr] = useState('');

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
      setMyRole(me.role);
      // RLS allows this read only if you're admin or this student's mentor.
      const { data: st } = await supabase
        .from('profiles')
        .select('id, full_name, email, mobile, archived')
        .eq('id', studentId)
        .single();
      setStudent(st);
      const { data: tr } = await supabase
        .from('trades')
        .select('*')
        .eq('student_id', studentId)
        .order('opened_at', { ascending: false });
      setTrades(tr || []);
      setLoading(false);
    })();
  }, [supabase, router, studentId]);

  if (loading) return <PageSkeleton cards={3} />;

  async function toggleArchive() {
    if (!student) return;
    const next = !student.archived;
    setBusy(true);
    const { error } = await supabase
      .from('profiles')
      .update({ archived: next })
      .eq('id', student.id);
    setBusy(false);
    if (!error) setStudent({ ...student, archived: next });
  }

  // Admin-only: permanently delete one of this student's trades.
  async function deleteTrade(t) {
    setConfirmDel(null);
    setDeletingId(t.id);
    setDelErr('');
    // Optimistically drop the row from the list immediately.
    const prev = trades;
    setTrades((ts) => ts.filter((x) => x.id !== t.id));
    setViewing((v) => (v && v.id === t.id ? null : v));

    // Remove any screenshots from storage so we don't leave orphaned files.
    const paths = [t.shot_before, t.shot_after, t.shot_mt5]
      .filter(Boolean)
      .map((url) => url.split('/screenshots/')[1])
      .filter(Boolean);
    if (paths.length) {
      await supabase.storage.from('screenshots').remove(paths);
    }

    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', t.id)
      .eq('student_id', studentId);
    setDeletingId(null);
    if (error) {
      // Roll back the optimistic removal.
      setTrades(prev);
      setDelErr(error.message);
    }
  }
  if (!student)
    return (
      <main style={ui.page}>
        <p>Student not found or you don&rsquo;t have access.</p>
        <Link href="/roster" style={ui.buttonGhost}>
          Back to roster
        </Link>
      </main>
    );

  return (
    <main style={ui.page}>
      <TopBar
        links={[{ href: '/roster', label: '← Roster' }]}
        onLogout={async () => {
          await supabase.auth.signOut();
          router.replace('/login');
        }}
      />

      {/* student profile info */}
      <div style={{ ...ui.card, marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 8,
          }}
        >
          <div style={{ fontSize: 20, fontWeight: 600 }}>
            {student.full_name || 'Unnamed'}
            {student.archived && (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: 11,
                  fontWeight: 500,
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: '2px 8px',
                  verticalAlign: 'middle',
                }}
              >
                archived
              </span>
            )}
          </div>
          {myRole === 'admin' && (
            <button
              onClick={toggleArchive}
              disabled={busy}
              style={{
                ...ui.buttonGhost,
                fontSize: 13,
                opacity: busy ? 0.6 : 1,
                color: student.archived ? 'var(--success-fg)' : 'var(--text)',
              }}
            >
              {busy
                ? 'Saving…'
                : student.archived
                ? 'Un-archive student'
                : 'Archive student'}
            </button>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            gap: 24,
            flexWrap: 'wrap',
            fontSize: 14,
            color: 'var(--text-muted)',
          }}
        >
          <span>
            Mobile:{' '}
            <span style={{ color: 'var(--text)' }}>{student.mobile || '—'}</span>
          </span>
          <span>
            Trades:{' '}
            <span style={{ color: 'var(--text)' }}>{trades.length}</span>
          </span>
        </div>
      </div>

      {/* full dashboard for this student */}
      <Dashboard trades={trades} />

      <div style={{ fontWeight: 600, margin: '8px 0 12px' }}>Trades</div>
      {trades.map((t) => {
        const pill = ui.statusPill(t.status);
        return (
          <div
            key={t.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 14px',
              border: '1px solid var(--border)',
              borderRadius: 8,
              marginBottom: 8,
              fontSize: 13,
              flexWrap: 'wrap',
            }}
          >
            <b style={{ minWidth: 64 }}>{t.pair}</b>
            <span
              style={{ color: 'var(--text-muted)', textTransform: 'capitalize', minWidth: 42 }}
            >
              {t.direction}
            </span>
            <span style={pill}>
              {t.status === 'breakeven' ? 'B/E' : t.status}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>R:R {t.rr_planned}</span>
            {t.screenshot_url && (
              <a
                href={t.screenshot_url}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent)' }}
              >
                screenshot
              </a>
            )}
            <button
              style={{ ...ui.buttonGhost, marginLeft: 'auto' }}
              onClick={() => setViewing(t)}
            >
              View
            </button>
            {myRole === 'admin' && (
              <button
                style={{
                  ...ui.buttonGhost,
                  color: 'var(--danger-fg)',
                  opacity: deletingId === t.id ? 0.6 : 1,
                }}
                disabled={deletingId === t.id}
                onClick={() => setConfirmDel(t)}
              >
                {deletingId === t.id ? 'Deleting…' : 'Delete'}
              </button>
            )}
          </div>
        );
      })}

      {delErr && (
        <div style={{ fontSize: 13, color: 'var(--danger-fg)', marginBottom: 8 }}>
          Could not delete trade: {delErr}
        </div>
      )}

      {/* trade detail panel */}
      {viewing && (
        <div
          onClick={() => setViewing(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              borderRadius: 12,
              padding: 24,
              width: '100%',
              maxWidth: 460,
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 600 }}>
                {viewing.pair} · {viewing.direction}
              </div>
              <button style={ui.buttonGhost} onClick={() => setViewing(null)}>
                Close
              </button>
            </div>

            {[
              ['Before chart', viewing.shot_before],
              ['After chart', viewing.shot_after],
              ['MT5 history', viewing.shot_mt5],
            ]
              .filter(([, url]) => url)
              .map(([lbl, url]) => (
                <div key={lbl} style={{ marginBottom: 12 }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--text-muted)',
                      marginBottom: 4,
                    }}
                  >
                    {lbl}
                  </div>
                  <a href={url} target="_blank" rel="noreferrer">
                    <img
                      src={url}
                      alt={lbl}
                      loading="lazy"
                      decoding="async"
                      style={{
                        width: '100%',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                      }}
                    />
                  </a>
                </div>
              ))}

            {[
              ['Status', viewing.status],
              ['Entry', viewing.entry],
              ['Stop loss', viewing.stop_loss],
              ['Take profit', viewing.take_profit],
              ['Lot size', viewing.lot_size],
              [
                'Risk amount',
                viewing.risk_amount == null ? '—' : `$${viewing.risk_amount}`,
              ],
              ['R:R', viewing.rr_planned],
              [
                'Result',
                viewing.result_label ||
                  (viewing.status === 'open' ? 'still open' : '—'),
              ],
              ['Opened', new Date(viewing.opened_at).toLocaleString()],
            ].map(([k, v]) => (
              <div
                key={k}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                <span style={{ color: 'var(--text-muted)' }}>{k}</span>
                <span
                  style={{
                    fontWeight: 500,
                    textTransform: k === 'Status' ? 'capitalize' : 'none',
                  }}
                >
                  {v}
                </span>
              </div>
            ))}

            {viewing.notes && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Notes
                </div>
                <div style={{ fontSize: 14 }}>{viewing.notes}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* delete confirmation */}
      {confirmDel && (
        <div
          onClick={() => setConfirmDel(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              borderRadius: 12,
              padding: 24,
              width: '100%',
              maxWidth: 380,
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>
              Delete this trade?
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 20 }}>
              {confirmDel.pair} · {confirmDel.direction} · R:R{' '}
              {confirmDel.rr_planned}. This permanently removes the trade and its
              screenshots and can&rsquo;t be undone.
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button style={ui.buttonGhost} onClick={() => setConfirmDel(null)}>
                Cancel
              </button>
              <button
                style={{ ...ui.button, background: 'var(--danger-fg)', color: '#fff' }}
                onClick={() => deleteTrade(confirmDel)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}