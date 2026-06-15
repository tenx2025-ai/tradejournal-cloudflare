// lib/brand.js — central brand + theme definition for JournalX by Everskill Academy

export const BRAND = {
  name: 'JournalX',
  sub: 'EVERSKILL ACADEMY',
  tagline: 'Master your edge, one trade at a time.',
  // Yellow accent on black/white — primary actions, logo mark, highlights.
  accent: '#f5c518', // yellow
  accentHover: '#d4a017',
};

// CSS-variable themes. Injected onto <html data-theme="...">.
// Light = white surfaces, black text, yellow accent.
// Dark  = near-black surfaces, light text, yellow accent.
export const THEMES = {
  light: {
    '--bg': '#fafafa',
    '--surface': '#ffffff',
    '--surface-2': '#f4f4f5',
    '--border': '#e4e4e7',
    '--text': '#0a0a0a',
    '--text-muted': '#71717a',
    '--accent': '#f5c518',
    '--accent-hover': '#d4a017',
    '--accent-contrast': '#0a0a0a', // black text on yellow buttons
    '--success-bg': '#dcfce7',
    '--success-fg': '#166534',
    '--danger-bg': '#fee2e2',
    '--danger-fg': '#991b1b',
    '--info-bg': '#fef9c3',
    '--info-fg': '#854d0e',
    '--neutral-bg': '#f4f4f5',
    '--neutral-fg': '#3f3f46',
  },
  dark: {
    '--bg': '#0a0a0a',
    '--surface': '#161616',
    '--surface-2': '#1f1f1f',
    '--border': '#2e2e2e',
    '--text': '#fafafa',
    '--text-muted': '#a1a1aa',
    '--accent': '#f5c518',
    '--accent-hover': '#d4a017',
    '--accent-contrast': '#0a0a0a', // black text on yellow buttons
    '--success-bg': '#14321f',
    '--success-fg': '#4ade80',
    '--danger-bg': '#3a1717',
    '--danger-fg': '#f87171',
    '--info-bg': '#33270a',
    '--info-fg': '#fde047',
    '--neutral-bg': '#262626',
    '--neutral-fg': '#d4d4d8',
  },
};
