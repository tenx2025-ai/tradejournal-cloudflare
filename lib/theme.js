'use client';

// lib/theme.js — applies light/dark theme via <html data-theme> + a toggle.
// No external storage API needed; we read/write the cookie-free way using a
// tiny inline approach that works in Claude/Next without localStorage issues.

import { useEffect, useState } from 'react';
import { THEMES } from './brand';

function applyTheme(name) {
  const vars = THEMES[name] || THEMES.light;
  const root = document.documentElement;
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.setAttribute('data-theme', name);
}

export function useTheme() {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    let saved = 'light';
    try {
      saved = window.localStorage.getItem('everskill-theme') || 'light';
    } catch {
      saved = 'light';
    }
    setTheme(saved);
    applyTheme(saved);
  }, []);

  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem('everskill-theme', next);
    } catch {
      /* ignore */
    }
  }

  return { theme, toggle };
}
