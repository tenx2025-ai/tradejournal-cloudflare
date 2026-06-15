'use client';

import { ui } from '../lib/ui';
import { Logo } from './TopBar';

// A single shimmering placeholder block.
export function Sk({ h = 16, w = '100%', r = 8, mb = 0 }) {
  return (
    <div
      className="jx-shimmer"
      style={{
        height: h,
        width: w,
        borderRadius: r,
        background: 'var(--surface-2)',
        marginBottom: mb,
      }}
    />
  );
}

// A card-shaped skeleton.
export function SkCard({ lines = 3 }) {
  return (
    <div style={ui.card}>
      <Sk h={14} w="40%" mb={14} />
      {Array.from({ length: lines }).map((_, i) => (
        <Sk key={i} h={12} w={`${90 - i * 12}%`} mb={10} />
      ))}
    </div>
  );
}

// Full-page loading shell: shows the logo immediately + skeleton cards, so the
// chrome never flashes in late and the page never looks broken/blank.
export function PageSkeleton({ cards = 3 }) {
  return (
    <main style={ui.page} aria-busy="true" aria-label="Loading">
      <div style={{ marginBottom: 24 }}>
        <Logo />
      </div>
      {Array.from({ length: cards }).map((_, i) => (
        <SkCard key={i} />
      ))}
    </main>
  );
}
