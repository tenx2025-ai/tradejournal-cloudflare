'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ui } from '../lib/ui';
import { useTheme } from '../lib/theme';

// The JournalX wordmark: a black/yellow mark + name, with the academy
// sub-label underneath. No image file needed.
export function Logo({ size = 22 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <div
        style={{
          width: size + 8,
          height: size + 8,
          borderRadius: 8,
          background: '#0a0a0a',
          border: '2px solid #f5c518',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#f5c518',
          fontWeight: 800,
          fontSize: size - 4,
        }}
      >
        X
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
        <span style={{ fontWeight: 800, fontSize: size, color: 'var(--text)' }}>
          Journal<span style={{ color: '#f5c518' }}>X</span>
        </span>
      </div>
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      title="Toggle dark mode"
      style={{
        ...ui.buttonGhost,
        padding: '8px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
      }}
    >
      {theme === 'light' ? '🌙' : '☀️'}
    </button>
  );
}

// Top bar used on signed-in pages. `links` is an array of {href, label}.
// `onLogout` enables the account dropdown (Profile + Log out).
// `userName` shows in the dropdown header.
export function TopBar({ title, links = [], onLogout = null, userName = '' }) {
  const [open, setOpen] = useState(false);

  // Pull Profile out of the inline links — it goes in the dropdown.
  const navLinks = links.filter((l) => l.href !== '/profile');
  const initial = (userName || 'U').trim().charAt(0).toUpperCase();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      <div>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Logo />
        </Link>
        {title && (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {title}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        {navLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            style={{
              ...ui.buttonGhost,
              textDecoration: 'none',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              lineHeight: 1,
            }}
          >
            {l.label}
          </Link>
        ))}
        <ThemeToggle />

        {onLogout && (
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setOpen((o) => !o)}
              title="Account"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: '1px solid var(--border)',
                background: 'var(--accent)',
                color: 'var(--accent-contrast)',
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {initial}
            </button>

            {open && (
              <>
                {/* click-away backdrop */}
                <div
                  onClick={() => setOpen(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 40 }}
                />
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 44,
                    minWidth: 180,
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                    zIndex: 50,
                    overflow: 'hidden',
                  }}
                >
                  {userName && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderBottom: '1px solid var(--border)',
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {userName}
                    </div>
                  )}
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    style={{
                      display: 'block',
                      padding: '10px 14px',
                      fontSize: 14,
                      color: 'var(--text)',
                      textDecoration: 'none',
                    }}
                  >
                    Profile
                  </Link>
                  <button
                    onClick={() => {
                      setOpen(false);
                      onLogout();
                    }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 14px',
                      fontSize: 14,
                      color: 'var(--danger-fg)',
                      background: 'transparent',
                      border: 'none',
                      borderTop: '1px solid var(--border)',
                      cursor: 'pointer',
                    }}
                  >
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}