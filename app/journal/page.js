'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { plannedRR, validateLevels } from '../../lib/trading';
import { TopBar } from '../../components/TopBar';
import { PageSkeleton } from '../../components/Skeleton';

// Shrink a phone photo before upload so saving is fast even on mobile data.
// Max 1000px on the long side, JPEG quality 0.7. Returns a Blob.
// Tuned for chart screenshots: still clearly readable, ~40-50% smaller
// files than 1200px/0.8 — stretches Supabase storage and bandwidth.
function resizeImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.onload = () => {
        const maxSide = 1000;
        let { width, height } = img;
        if (width > height && width > maxSide) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else if (height > maxSide) {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          'image/jpeg',
          0.7
        );
      };
      img.onerror = () => resolve(file); // fall back to original on any error
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

// A labeled screenshot picker chip. Shows the label, ✓ when a file is chosen.
function ShotButton({ label, file, onPick }) {
  return (
    <label
      style={{
        fontSize: 13,
        cursor: 'pointer',
        padding: '8px 12px',
        border: '1px solid var(--border)',
        borderRadius: 8,
        background: file ? 'var(--surface-2)' : 'var(--surface)',
        color: 'var(--text)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
      }}
    >
      📎 {label}
      {file ? ' ✓' : ''}
      <input
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => onPick(e.target.files[0] || null)}
      />
    </label>
  );
}

export default function Journal() {
  const router = useRouter();
  const supabase = createClient();

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null); // trade shown in detail panel

  // form state
  const [pair] = useState('XAUUSD'); // locked to XAUUSD
  const [direction, setDirection] = useState('long');
  const [lot, setLot] = useState('0.10');
  const [entry, setEntry] = useState('');
  const [sl, setSl] = useState('');
  const [tp, setTp] = useState('');
  const [result, setResult] = useState('open'); // open | TP | SL | BE
  const [shotBefore, setShotBefore] = useState(null);
  const [shotAfter, setShotAfter] = useState(null);
  const [shotMt5, setShotMt5] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null); // trade being edited (in modal)
  const [editForm, setEditForm] = useState({});
  const [editShots, setEditShots] = useState({ before: null, after: null, mt5: null });
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState('');
  const [deletingId, setDeletingId] = useState(null); // trade id being deleted
  const [marking, setMarking] = useState(false); // marking a result (TP/SL/BE)
  const [confirmDel, setConfirmDel] = useState(null); // trade pending delete confirm
  const [delErr, setDelErr] = useState('');

  const loadTrades = useCallback(
    async (uid) => {
      const { data } = await supabase
        .from('trades')
        .select('*')
        .eq('student_id', uid)
        .order('opened_at', { ascending: false });
      setTrades(data || []);
    },
    [supabase]
  );

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        router.replace('/login');
        return;
      }
      setUser(u.user);
      const { data: p } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', u.user.id)
        .single();
      setProfile(p);
      await loadTrades(u.user.id);
      setLoading(false);
    })();
  }, [supabase, router, loadTrades]);

  const liveRR =
    entry && sl && tp
      ? plannedRR(Number(entry), Number(sl), Number(tp))
      : '—';

  // Risk ($) = |Entry - SL| x Lot x 100 (XAUUSD: 1 lot = 100 oz)
  const riskValue =
    entry && sl && lot
      ? Math.abs(Number(entry) - Number(sl)) * Number(lot) * 100
      : null;
  const liveRisk = riskValue == null ? '—' : `$${riskValue.toFixed(2)}`;

  // Upload one image to storage, return its public URL (or null).
  async function uploadShot(fileObj) {
    if (!fileObj) return null;
    const resized = await resizeImage(fileObj);
    const path = `${user.id}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.jpg`;
    const { error: upErr } = await supabase.storage
      .from('screenshots')
      .upload(path, resized, { contentType: 'image/jpeg' });
    if (upErr) return null;
    const { data: pub } = supabase.storage
      .from('screenshots')
      .getPublicUrl(path);
    return pub.publicUrl;
  }

  async function addTrade() {
    setFormErr('');
    if (!entry || !sl || !tp) {
      setFormErr('Enter entry, stop loss and take profit.');
      return;
    }
    const e = Number(entry),
      s = Number(sl),
      t = Number(tp);
    const errs = validateLevels({ direction, entry: e, sl: s, tp: t });
    if (errs.length) {
      setFormErr(errs[0]);
      return;
    }
    setSaving(true);

    const [urlBefore, urlAfter, urlMt5] = await Promise.all([
      uploadShot(shotBefore),
      uploadShot(shotAfter),
      uploadShot(shotMt5),
    ]);

    // Map the chosen result to a status. TP=win, SL=loss, BE=breakeven, open=open.
    const statusMap = { open: 'open', TP: 'win', SL: 'loss', BE: 'breakeven' };
    const status = statusMap[result] || 'open';
    const rr = plannedRR(e, s, t);
    const riskAmt = riskValue == null ? null : Number(riskValue.toFixed(2));
    // dollar P&L: win = +risk*rr, loss = -risk, else 0
    const pnl =
      status === 'win'
        ? Number(((riskAmt || 0) * rr).toFixed(2))
        : status === 'loss'
        ? Number((-(riskAmt || 0)).toFixed(2))
        : 0;

    const { data: inserted, error } = await supabase
      .from('trades')
      .insert({
        student_id: user.id,
        pair,
        direction,
        entry: e,
        stop_loss: s,
        take_profit: t,
        lot_size: Number(lot) || 0.01,
        risk_amount: riskAmt,
        rr_planned: rr,
        result_label: result === 'open' ? null : result,
        status,
        closed_at: status === 'open' ? null : new Date().toISOString(),
        pnl_dollar: pnl,
        shot_before: urlBefore,
        shot_after: urlAfter,
        shot_mt5: urlMt5,
      })
      .select()
      .single();
    setSaving(false);
    if (error) {
      setFormErr(error.message);
      return;
    }
    setEntry('');
    setSl('');
    setTp('');
    setResult('open');
    setShotBefore(null);
    setShotAfter(null);
    setShotMt5(null);
    // Prepend the new trade locally (list is sorted newest-first) instead of
    // re-fetching the whole table.
    if (inserted) setTrades((ts) => [inserted, ...ts]);
    // Logging a trade counts as activity — auto-reactivate if archived.
    if (profile?.archived) {
      await supabase.from('profiles').update({ archived: false }).eq('id', user.id);
      setProfile((p) => ({ ...p, archived: false }));
    }
  }

  async function markResult(tr, label) {
    const statusMap = { TP: 'win', SL: 'loss', BE: 'breakeven' };
    const status = statusMap[label];
    const closed_at = new Date().toISOString();
    // win = +risk*rr, loss = -risk, breakeven = 0
    const risk = tr.risk_amount || 0;
    const pnl =
      status === 'win'
        ? Number((risk * (tr.rr_planned || 0)).toFixed(2))
        : status === 'loss'
        ? Number((-risk).toFixed(2))
        : 0;
    const patch = { result_label: label, status, closed_at, pnl_dollar: pnl };

    setMarking(true);
    // Optimistically patch the row; roll back to a fresh load on failure.
    setTrades((ts) => ts.map((x) => (x.id === tr.id ? { ...x, ...patch } : x)));
    setViewing(null);
    const { error } = await supabase.from('trades').update(patch).eq('id', tr.id);
    setMarking(false);
    if (error) await loadTrades(user.id);
  }

  function openEdit(tr) {
    setEditErr('');
    setEditing(tr);
    setEditForm({
      direction: tr.direction,
      lot: String(tr.lot_size),
      entry: String(tr.entry),
      sl: String(tr.stop_loss),
      tp: String(tr.take_profit),
      result: tr.result_label || (tr.status === 'open' ? 'open' : 'open'),
    });
    setEditShots({ before: null, after: null, mt5: null });
  }

  async function saveEdit() {
    setEditErr('');
    const e = Number(editForm.entry),
      s = Number(editForm.sl),
      t = Number(editForm.tp);
    if (!e || !s || !t) {
      setEditErr('Entry, stop loss and take profit are required.');
      return;
    }
    const errs = validateLevels({ direction: editForm.direction, entry: e, sl: s, tp: t });
    if (errs.length) {
      setEditErr(errs[0]);
      return;
    }
    setEditSaving(true);

    // upload any newly chosen screenshots; keep existing if none chosen
    const [nb, na, nm] = await Promise.all([
      uploadShot(editShots.before),
      uploadShot(editShots.after),
      uploadShot(editShots.mt5),
    ]);

    const statusMap = { open: 'open', TP: 'win', SL: 'loss', BE: 'breakeven' };
    const status = statusMap[editForm.result] || 'open';
    const rr = plannedRR(e, s, t);
    const lot = Number(editForm.lot) || 0.01;
    const risk = Math.abs(e - s) * lot * 100;
    const riskAmt = Number(risk.toFixed(2));
    const pnl =
      status === 'win'
        ? Number((riskAmt * rr).toFixed(2))
        : status === 'loss'
        ? Number((-riskAmt).toFixed(2))
        : 0;

    const update = {
      direction: editForm.direction,
      lot_size: lot,
      entry: e,
      stop_loss: s,
      take_profit: t,
      risk_amount: riskAmt,
      rr_planned: rr,
      result_label: editForm.result === 'open' ? null : editForm.result,
      status,
      closed_at: status === 'open' ? null : (editing.closed_at || new Date().toISOString()),
      pnl_dollar: pnl,
    };
    if (nb) update.shot_before = nb;
    if (na) update.shot_after = na;
    if (nm) update.shot_mt5 = nm;

    const editId = editing.id;
    const { error } = await supabase.from('trades').update(update).eq('id', editId);
    setEditSaving(false);
    if (error) {
      setEditErr(error.message);
      return;
    }
    setEditing(null);
    // Patch the edited row in place rather than re-fetching everything.
    setTrades((ts) =>
      ts.map((x) => (x.id === editId ? { ...x, ...update } : x))
    );
  }

  async function deleteTrade(tr) {
    setConfirmDel(null);
    setDeletingId(tr.id);
    // Optimistically drop the row from the list immediately.
    const prev = trades;
    setTrades((ts) => ts.filter((x) => x.id !== tr.id));
    setViewing((v) => (v && v.id === tr.id ? null : v));

    // Remove any screenshots from storage so we don't leave orphaned files.
    const paths = [tr.shot_before, tr.shot_after, tr.shot_mt5]
      .filter(Boolean)
      .map((url) => url.split('/screenshots/')[1])
      .filter(Boolean);
    if (paths.length) {
      await supabase.storage.from('screenshots').remove(paths);
    }

    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', tr.id)
      .eq('student_id', user.id);
    setDeletingId(null);
    if (error) {
      // Roll back the optimistic removal.
      setTrades(prev);
      setDelErr(error.message);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) return <PageSkeleton cards={4} />;

  const isStaff = profile?.role === 'admin' || profile?.role === 'mentor';

  const links = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/profile', label: 'Profile' },
  ];
  if (isStaff) links.push({ href: '/roster', label: 'Roster' });
  else links.splice(1, 0, { href: '/leaderboard', label: 'Leaderboard' });

  return (
    <main style={ui.page}>
      <TopBar
        title={`Welcome, ${profile?.full_name || 'trader'}`}
        links={links}
        onLogout={logout}
        userName={profile?.full_name || ''}
      />

      {/* entry form */}
      <div style={ui.card}>
        <div style={{ fontWeight: 600, marginBottom: 14 }}>Log a trade</div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))',
            gap: 12,
          }}
        >
          <div>
            <label style={ui.label}>Pair</label>
            <div
              style={{
                ...ui.input,
                display: 'flex',
                alignItems: 'center',
                background: 'var(--surface-2)',
                fontWeight: 600,
              }}
            >
              XAUUSD
            </div>
          </div>
          <div>
            <label style={ui.label}>Direction</label>
            <select
              style={ui.input}
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
            >
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </div>
          <div>
            <label style={ui.label}>Lot size</label>
            <input
              style={ui.input}
              type="number"
              step="0.01"
              value={lot}
              onChange={(e) => setLot(e.target.value)}
            />
          </div>
          <div>
            <label style={ui.label}>Entry</label>
            <input
              style={ui.input}
              type="number"
              step="0.00001"
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
            />
          </div>
          <div>
            <label style={ui.label}>Stop loss</label>
            <input
              style={ui.input}
              type="number"
              step="0.00001"
              value={sl}
              onChange={(e) => setSl(e.target.value)}
            />
          </div>
          <div>
            <label style={ui.label}>Take profit</label>
            <input
              style={ui.input}
              type="number"
              step="0.00001"
              value={tp}
              onChange={(e) => setTp(e.target.value)}
            />
          </div>
          <div>
            <label style={ui.label}>Risk amount (auto)</label>
            <div
              style={{
                ...ui.input,
                display: 'flex',
                alignItems: 'center',
                background: 'var(--surface-2)',
                color: 'var(--text-muted)',
              }}
            >
              {liveRisk}
            </div>
          </div>
          <div>
            <label style={ui.label}>R:R (auto)</label>
            <div
              style={{
                ...ui.input,
                display: 'flex',
                alignItems: 'center',
                background: 'var(--surface-2)',
                color: 'var(--text-muted)',
              }}
            >
              {liveRR}
            </div>
          </div>
          <div>
            <label style={ui.label}>Result</label>
            <select
              style={ui.input}
              value={result}
              onChange={(e) => setResult(e.target.value)}
            >
              <option value="open">Open (not closed)</option>
              <option value="TP">TP (hit take profit)</option>
              <option value="SL">SL (hit stop loss)</option>
              <option value="BE">BE (break even)</option>
            </select>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginTop: 14,
            flexWrap: 'wrap',
          }}
        >
          <ShotButton
            label="Before chart"
            file={shotBefore}
            onPick={setShotBefore}
          />
          <ShotButton
            label="After chart"
            file={shotAfter}
            onPick={setShotAfter}
          />
          <ShotButton label="MT5 history" file={shotMt5} onPick={setShotMt5} />
          <button
            style={{ ...ui.button, marginLeft: 'auto' }}
            onClick={addTrade}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Add trade'}
          </button>
        </div>
        {formErr && <div style={ui.error}>{formErr}</div>}
      </div>

      {/* trade list */}
      <div style={{ fontWeight: 600, margin: '8px 0 12px' }}>My trades</div>
      {trades.length === 0 && (
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          No trades yet. Log your first above.
        </div>
      )}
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
            <span style={{ color: 'var(--text-muted)', textTransform: 'capitalize', minWidth: 42 }}>
              {t.direction}
            </span>
            <span style={pill}>
              {t.status === 'breakeven' ? 'B/E' : t.status}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>R:R {t.rr_planned}</span>
            <span style={{ marginLeft: 'auto' }}>
              {t.status === 'open' ? (
                <span style={{ color: 'var(--text-muted)' }}>open</span>
              ) : (
                <b
                  style={{
                    color:
                      (t.pnl_dollar || 0) > 0
                        ? 'var(--success-fg)'
                        : (t.pnl_dollar || 0) < 0
                        ? 'var(--danger-fg)'
                        : 'var(--text-muted)',
                  }}
                >
                  {(t.pnl_dollar || 0) > 0 ? '+' : ''}${t.pnl_dollar || 0}
                </b>
              )}
            </span>
            <button style={ui.buttonGhost} onClick={() => setViewing(t)}>
              View
            </button>
            <button style={ui.buttonGhost} onClick={() => openEdit(t)}>
              Edit
            </button>
            <button
              style={{
                ...ui.buttonGhost,
                color: 'var(--danger-fg)',
                opacity: deletingId === t.id ? 0.6 : 1,
              }}
              disabled={deletingId === t.id}
              onClick={() => {
                setDelErr('');
                setConfirmDel(t);
              }}
            >
              {deletingId === t.id ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        );
      })}

      {/* trade detail panel */}
      {viewing && (
        <div
          onClick={() => {
            setViewing(null);
          }}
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
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  style={{ ...ui.buttonGhost, color: 'var(--danger-fg)' }}
                  disabled={deletingId === viewing.id}
                  onClick={() => {
                    setDelErr('');
                    setConfirmDel(viewing);
                  }}
                >
                  {deletingId === viewing.id ? 'Deleting…' : 'Delete'}
                </button>
                <button
                  style={ui.buttonGhost}
                  onClick={() => {
                    setViewing(null);
                  }}
                >
                  Close
                </button>
              </div>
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
                'P&L',
                viewing.status === 'open'
                  ? 'still open'
                  : `${(viewing.pnl_dollar || 0) > 0 ? '+' : ''}$${
                      viewing.pnl_dollar || 0
                    }`,
              ],
              [
                'Result',
                viewing.result_label || (viewing.status === 'open' ? 'still open' : '—'),
              ],
              [
                'Opened',
                new Date(viewing.opened_at).toLocaleString(),
              ],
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

            {/* mark a result, only while still open */}
            {viewing.status === 'open' && (
              <div
                style={{
                  marginTop: 20,
                  paddingTop: 16,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  Mark result
                </div>
                <div style={{ display: 'flex', gap: 8, opacity: marking ? 0.6 : 1 }}>
                  <button
                    style={ui.button}
                    disabled={marking}
                    onClick={() => markResult(viewing, 'TP')}
                  >
                    TP
                  </button>
                  <button
                    style={{ ...ui.button, background: 'var(--danger-fg)' }}
                    disabled={marking}
                    onClick={() => markResult(viewing, 'SL')}
                  >
                    SL
                  </button>
                  <button
                    style={ui.buttonGhost}
                    disabled={marking}
                    onClick={() => markResult(viewing, 'BE')}
                  >
                    BE
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* edit trade modal */}
      {editing && (
        <div
          onClick={() => setEditing(null)}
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
              <div style={{ fontSize: 18, fontWeight: 600 }}>Edit trade</div>
              <button style={ui.buttonGhost} onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
              }}
            >
              <div>
                <label style={ui.label}>Direction</label>
                <select
                  style={ui.input}
                  value={editForm.direction}
                  onChange={(e) =>
                    setEditForm({ ...editForm, direction: e.target.value })
                  }
                >
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                </select>
              </div>
              <div>
                <label style={ui.label}>Lot size</label>
                <input
                  style={ui.input}
                  type="number"
                  step="0.01"
                  value={editForm.lot}
                  onChange={(e) => setEditForm({ ...editForm, lot: e.target.value })}
                />
              </div>
              <div>
                <label style={ui.label}>Entry</label>
                <input
                  style={ui.input}
                  type="number"
                  step="0.00001"
                  value={editForm.entry}
                  onChange={(e) =>
                    setEditForm({ ...editForm, entry: e.target.value })
                  }
                />
              </div>
              <div>
                <label style={ui.label}>Stop loss</label>
                <input
                  style={ui.input}
                  type="number"
                  step="0.00001"
                  value={editForm.sl}
                  onChange={(e) => setEditForm({ ...editForm, sl: e.target.value })}
                />
              </div>
              <div>
                <label style={ui.label}>Take profit</label>
                <input
                  style={ui.input}
                  type="number"
                  step="0.00001"
                  value={editForm.tp}
                  onChange={(e) => setEditForm({ ...editForm, tp: e.target.value })}
                />
              </div>
              <div>
                <label style={ui.label}>Result</label>
                <select
                  style={ui.input}
                  value={editForm.result}
                  onChange={(e) =>
                    setEditForm({ ...editForm, result: e.target.value })
                  }
                >
                  <option value="open">Open</option>
                  <option value="TP">TP</option>
                  <option value="SL">SL</option>
                  <option value="BE">BE</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <div
                style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}
              >
                Replace screenshots (leave empty to keep current)
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <ShotButton
                  label="Before"
                  file={editShots.before}
                  onPick={(f) => setEditShots({ ...editShots, before: f })}
                />
                <ShotButton
                  label="After"
                  file={editShots.after}
                  onPick={(f) => setEditShots({ ...editShots, after: f })}
                />
                <ShotButton
                  label="MT5"
                  file={editShots.mt5}
                  onPick={(f) => setEditShots({ ...editShots, mt5: f })}
                />
              </div>
            </div>

            <button
              style={{ ...ui.button, marginTop: 18, width: '100%' }}
              onClick={saveEdit}
              disabled={editSaving}
            >
              {editSaving ? 'Saving…' : 'Save changes'}
            </button>
            {editErr && <div style={ui.error}>{editErr}</div>}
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
              {confirmDel.pair} · {confirmDel.direction} · R:R {confirmDel.rr_planned}.
              This permanently removes the trade and its screenshots and can&rsquo;t
              be undone.
            </div>
            {delErr && <div style={{ ...ui.error, marginTop: 0, marginBottom: 12 }}>{delErr}</div>}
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