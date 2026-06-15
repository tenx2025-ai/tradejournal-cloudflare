'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { TopBar } from '../../components/TopBar';
import { PageSkeleton } from '../../components/Skeleton';

const FREE_TIER_BYTES = 1024 * 1024 * 1024; // 1 GB Supabase free-tier file storage

function fmtBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Admin-only storage dashboard: overall usage against the 1 GB free tier,
// plus a per-student breakdown so you can see who's consuming the space.
export default function StoragePage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [bytes, setBytes] = useState(0);
  const [files, setFiles] = useState(0);
  const [perStudent, setPerStudent] = useState([]); // [{ id, name, mobile, bytes, files }]

  useEffect(() => {
    let cancelled = false;

    // Recursively sum every file under a prefix (folders have a null id).
    async function sumFolder(prefix) {
      const { data, error } = await supabase.storage
        .from('screenshots')
        .list(prefix, { limit: 1000 });
      if (error) throw error;
      let total = 0;
      let count = 0;
      for (const entry of data || []) {
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.id === null) {
          const sub = await sumFolder(path);
          total += sub.total;
          count += sub.count;
        } else {
          total += entry.metadata?.size || 0;
          count += 1;
        }
      }
      return { total, count };
    }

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
      if (!me || me.role !== 'admin') {
        router.replace('/journal');
        return;
      }

      try {
        // Top-level folders are student ids (uploads use `${user.id}/...`).
        const { data: roots, error } = await supabase.storage
          .from('screenshots')
          .list('', { limit: 1000 });
        if (error) throw error;

        const folders = (roots || []).filter((e) => e.id === null);
        const breakdown = [];
        let totalBytes = 0;
        let totalFiles = 0;
        for (const f of folders) {
          const { total, count } = await sumFolder(f.name);
          breakdown.push({ id: f.name, bytes: total, files: count });
          totalBytes += total;
          totalFiles += count;
        }

        // Map student ids to names/mobiles in one query.
        const ids = breakdown.map((b) => b.id);
        let nameById = {};
        if (ids.length) {
          const { data: profs } = await supabase
            .from('profiles')
            .select('id, full_name, mobile')
            .in('id', ids);
          nameById = (profs || []).reduce((acc, p) => {
            acc[p.id] = p;
            return acc;
          }, {});
        }
        const withNames = breakdown
          .map((b) => ({
            ...b,
            name: nameById[b.id]?.full_name || 'Unknown / deleted user',
            mobile: nameById[b.id]?.mobile || '—',
          }))
          .sort((a, b) => b.bytes - a.bytes);

        if (!cancelled) {
          setBytes(totalBytes);
          setFiles(totalFiles);
          setPerStudent(withNames);
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e.message || 'Could not read storage.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [supabase, router]);

  if (loading) return <PageSkeleton cards={3} />;

  const pct = Math.min(100, (bytes / FREE_TIER_BYTES) * 100);
  const warn = pct >= 80;
  const caution = pct >= 60;
  const barColor = warn ? '#ef4444' : caution ? '#f59e0b' : '#22c55e';

  const head = {
    display: 'grid',
    gridTemplateColumns: '1.6fr 1fr 0.8fr 0.8fr 0.8fr',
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
  };

  return (
    <main style={ui.page}>
      <TopBar
        links={[{ href: '/roster', label: '← Roster' }]}
        onLogout={async () => {
          await supabase.auth.signOut();
          router.replace('/login');
        }}
      />

      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        💾 Screenshot storage
      </div>

      {err && (
        <div style={{ fontSize: 13, color: 'var(--danger-fg)', marginBottom: 16 }}>
          Storage usage unavailable: {err}
        </div>
      )}

      {/* overall usage gauge */}
      <div style={{ ...ui.card, marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 8,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {fmtBytes(bytes)}{' '}
            <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>
              of 1 GB used
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {files} screenshot{files === 1 ? '' : 's'} · {pct.toFixed(1)}%
          </div>
        </div>

        <div
          style={{
            height: 10,
            borderRadius: 6,
            background: 'var(--surface-2)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: barColor,
              transition: 'width 0.3s',
            }}
          />
        </div>

        {warn && (
          <div style={{ fontSize: 12, color: '#ef4444', marginTop: 8 }}>
            You&rsquo;re close to the free-tier limit. Consider upgrading Supabase
            to Pro for more storage, or archiving old screenshots.
          </div>
        )}
        {caution && !warn && (
          <div style={{ fontSize: 12, color: '#f59e0b', marginTop: 8 }}>
            Storage is filling up. Keep an eye on this as more trades are logged.
          </div>
        )}
      </div>

      {/* summary stats */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 12,
          marginBottom: 24,
        }}
      >
        {[
          ['Students with uploads', perStudent.length],
          ['Total screenshots', files],
          [
            'Avg per student',
            perStudent.length ? fmtBytes(Math.round(bytes / perStudent.length)) : '—',
          ],
          ['Remaining', fmtBytes(Math.max(0, FREE_TIER_BYTES - bytes))],
        ].map(([label, value]) => (
          <div key={label} style={{ ...ui.card }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{value}</div>
          </div>
        ))}
      </div>

      {/* per-student breakdown */}
      <div style={{ fontWeight: 600, marginBottom: 12 }}>Storage by student</div>
      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ minWidth: 560 }}>
          <div style={head}>
            <span>Student</span>
            <span>Mobile</span>
            <span style={{ textAlign: 'right' }}>Screenshots</span>
            <span style={{ textAlign: 'right' }}>Size</span>
            <span style={{ textAlign: 'right' }}>Share</span>
          </div>

          {perStudent.map((s) => (
            <div
              key={s.id}
              onClick={() => router.push(`/student/${s.id}`)}
              style={{ ...row, cursor: 'pointer' }}
            >
              <span style={{ fontWeight: 600 }}>{s.name}</span>
              <span style={{ color: 'var(--text-muted)' }}>{s.mobile}</span>
              <span style={{ textAlign: 'right' }}>{s.files}</span>
              <span style={{ textAlign: 'right' }}>{fmtBytes(s.bytes)}</span>
              <span style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                {bytes ? ((s.bytes / bytes) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
          ))}

          {perStudent.length === 0 && !err && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              No screenshots uploaded yet.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
