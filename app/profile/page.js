'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { TopBar } from '../../components/TopBar';
import { PageSkeleton } from '../../components/Skeleton';

export default function Profile() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState('student');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // change password
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        router.replace('/login');
        return;
      }
      setUserId(u.user.id);
      const { data: p } = await supabase
        .from('profiles')
        .select('full_name, mobile, role')
        .eq('id', u.user.id)
        .single();
      if (p) {
        setFullName(p.full_name || '');
        setMobile(p.mobile || '');
        setRole(p.role || 'student');
      }
      setLoading(false);
    })();
  }, [supabase, router]);

  async function save() {
    setMsg('');
    if (!fullName.trim()) {
      setMsg('Name cannot be empty.');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
      })
      .eq('id', userId);
    setSaving(false);
    setMsg(error ? error.message : 'Saved.');
  }

  async function changePassword() {
    setPwMsg('');
    if (pw.length < 6) {
      setPwMsg('Password must be at least 6 characters.');
      return;
    }
    if (pw !== pw2) {
      setPwMsg('Passwords do not match.');
      return;
    }
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwSaving(false);
    if (error) {
      setPwMsg(error.message);
      return;
    }
    setPw('');
    setPw2('');
    setPwMsg('Password updated.');
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) return <PageSkeleton cards={2} />;

  const isStaff = role === 'admin' || role === 'mentor';

  const links = [
    { href: '/journal', label: 'Journal' },
    { href: '/dashboard', label: 'Dashboard' },
  ];
  if (isStaff) links.push({ href: '/roster', label: 'Roster' });
  else links.push({ href: '/leaderboard', label: 'Leaderboard' });

  return (
    <main style={ui.page}>
      <TopBar title="My Profile" links={links} onLogout={logout} userName={fullName} />

      <div style={{ ...ui.card, maxWidth: 460 }}>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>Full name</label>
          <input
            style={ui.input}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={ui.label}>Mobile number</label>
          <div style={ui.readonly}>{mobile || '—'}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            Your mobile number is your login and can&rsquo;t be changed here. Contact
            your admin if it needs updating.
          </div>
        </div>
        <button style={ui.button} onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {msg && (
          <div
            style={{
              fontSize: 13,
              marginTop: 8,
              color: msg === 'Saved.' ? 'var(--success-fg)' : 'var(--danger-fg)',
            }}
          >
            {msg}
          </div>
        )}
      </div>

      <div style={{ ...ui.card, maxWidth: 460, marginTop: 16 }}>
        <div style={{ fontWeight: 600, marginBottom: 12 }}>Change password</div>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>New password</label>
          <input
            style={ui.input}
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="At least 6 characters"
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={ui.label}>Confirm new password</label>
          <input
            style={ui.input}
            type="password"
            autoComplete="new-password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
          />
        </div>
        <button style={ui.button} onClick={changePassword} disabled={pwSaving}>
          {pwSaving ? 'Updating…' : 'Update password'}
        </button>
        {pwMsg && (
          <div
            style={{
              fontSize: 13,
              marginTop: 8,
              color:
                pwMsg === 'Password updated.'
                  ? 'var(--success-fg)'
                  : 'var(--danger-fg)',
            }}
          >
            {pwMsg}
          </div>
        )}
      </div>
    </main>
  );
}