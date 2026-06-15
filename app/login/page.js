'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { Logo, ThemeToggle } from '../../components/TopBar';

export default function Login() {
  const router = useRouter();
  const supabase = createClient();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogin() {
    setErr('');
    const id = identifier.trim();
    if (!id || !password) {
      setErr('Enter your mobile number or email, and your password.');
      return;
    }
    setBusy(true);

    // Accounts log in by email. If they typed a mobile number instead, look up
    // the matching email via a SECURITY DEFINER function (RLS hides profiles
    // from anonymous users).
    let email = id.toLowerCase();
    if (!id.includes('@')) {
      const cleanMobile = id.replace(/[^0-9]/g, '');
      const { data, error: lookupErr } = await supabase.rpc('get_email_by_mobile', {
        p_mobile: cleanMobile,
      });
      if (lookupErr || !data) {
        setBusy(false);
        setErr('Wrong mobile number / email or password.');
        return;
      }
      email = data;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setErr('Wrong mobile number / email or password.');
      return;
    }
    // Managers land on the roster; students on their dashboard.
    const { data: u } = await supabase.auth.getUser();
    let dest = '/dashboard';
    if (u?.user) {
      const { data: p } = await supabase
        .from('profiles')
        .select('role, archived')
        .eq('id', u.user.id)
        .single();
      if (p && (p.role === 'admin' || p.role === 'mentor')) dest = '/roster';
      // Logging in counts as activity — auto-reactivate an archived student.
      if (p && p.archived) {
        await supabase.from('profiles').update({ archived: false }).eq('id', u.user.id);
      }
    }
    router.replace(dest);
  }

  return (
    <main style={ui.page}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          maxWidth: 420,
          margin: '16px auto 0',
        }}
      >
        <Logo />
        <ThemeToggle />
      </div>
      <div style={{ ...ui.card, maxWidth: 420, margin: '20px auto' }}>
        <h2 style={{ marginTop: 0 }}>Log in</h2>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>Mobile number or email</label>
          <input
            style={ui.input}
            type="text"
            name="username"
            autoComplete="username"
            autoFocus
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={ui.label}>Password</label>
          <input
            style={ui.input}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
        </div>
        <button style={ui.button} onClick={handleLogin} disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        {err && <div style={ui.error}>{err}</div>}
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 16 }}>
          No account yet?{' '}
          <Link href="/register" style={{ color: 'var(--accent)' }}>
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}