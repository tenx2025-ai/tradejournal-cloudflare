'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { Logo, ThemeToggle } from '../../components/TopBar';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const router = useRouter();
  const supabase = createClient();

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [step, setStep] = useState('form'); // form | sent
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  // Where Supabase sends the user after they click the confirmation link.
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;

  async function handleSignup() {
    setErr('');
    setInfo('');
    const cleanMobile = mobile.replace(/[^0-9]/g, '');
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName || !cleanMobile || !cleanEmail || !password) {
      setErr('Please fill in every field.');
      return;
    }
    if (cleanMobile.length < 7) {
      setErr('Please enter a valid mobile number.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: fullName, mobile: cleanMobile },
        emailRedirectTo: redirectTo,
      },
    });
    setBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('already')) {
        setErr('That email is already registered. Try logging in.');
      } else if (m.includes('sending') || m.includes('smtp') || m.includes('mail')) {
        setErr(
          'We couldn’t send the confirmation email. The email service isn’t set up yet — contact your admin.'
        );
      } else {
        setErr(error.message);
      }
      return;
    }
    // If email confirmation is turned off in Supabase, signUp returns a live
    // session and the account is ready immediately — skip the email step.
    if (data.session) {
      router.replace('/dashboard');
      return;
    }
    setStep('sent');
  }

  async function resendLink() {
    setErr('');
    setInfo('');
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: redirectTo },
    });
    setBusy(false);
    if (error) setErr(error.message);
    else setInfo('Confirmation email sent again.');
  }

  const headerBar = (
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
  );

  // "Check your email" confirmation.
  if (step === 'sent') {
    return (
      <main style={ui.page}>
        {headerBar}
        <div style={{ ...ui.card, maxWidth: 420, margin: '20px auto', textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--success-bg)',
              color: 'var(--success-fg)',
              fontSize: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '4px auto 16px',
            }}
          >
            ✉️
          </div>
          <h2 style={{ marginTop: 0, marginBottom: 8 }}>Check your email</h2>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 0 }}>
            We sent a confirmation link to <b>{email.trim().toLowerCase()}</b>.
            Click it to activate your account, then log in with your mobile
            number or email.
          </p>
          <button
            style={{ ...ui.button, width: '100%', marginTop: 8 }}
            onClick={() => router.replace('/login')}
          >
            Go to log in
          </button>
          {info && (
            <div style={{ fontSize: 13, color: 'var(--success-fg)', marginTop: 10 }}>
              {info}
            </div>
          )}
          {err && <div style={ui.error}>{err}</div>}
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 16 }}>
            Didn&rsquo;t get it?{' '}
            <button
              onClick={resendLink}
              disabled={busy}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 0,
                fontSize: 13,
              }}
            >
              {busy ? 'Sending…' : 'Resend link'}
            </button>
          </p>
        </div>
      </main>
    );
  }

  // Signup form.
  return (
    <main style={ui.page}>
      {headerBar}
      <div style={{ ...ui.card, maxWidth: 420, margin: '20px auto' }}>
        <h2 style={{ marginTop: 0 }}>Create your account</h2>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>Full name</label>
          <input
            style={ui.input}
            name="name"
            autoComplete="name"
            autoFocus
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>Mobile number</label>
          <input
            style={ui.input}
            type="tel"
            name="tel"
            autoComplete="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={ui.label}>Email</label>
          <input
            style={ui.input}
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={ui.label}>Password</label>
          <input
            style={ui.input}
            type="password"
            name="new-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSignup()}
          />
        </div>
        <button style={ui.button} onClick={handleSignup} disabled={busy}>
          {busy ? 'Creating…' : 'Sign up'}
        </button>
        {err && <div style={ui.error}>{err}</div>}
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 16 }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--accent)' }}>
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
