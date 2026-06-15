'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { TopBar } from '../../components/TopBar';
import { Leaderboard } from '../../components/Leaderboard';
import { PageSkeleton } from '../../components/Skeleton';

export default function LeaderboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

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
        .select('role, full_name')
        .eq('id', u.user.id)
        .single();
      setProfile(p);
      // Admins/mentors use the roster's leaderboard instead.
      if (p && (p.role === 'admin' || p.role === 'mentor')) {
        router.replace('/roster');
        return;
      }
      setLoading(false);
    })();
  }, [supabase, router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) return <PageSkeleton cards={3} />;

  const links = [
    { href: '/journal', label: 'Journal' },
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/profile', label: 'Profile' },
  ];

  return (
    <main style={ui.page}>
      <TopBar
        title="Leaderboard"
        links={links}
        onLogout={logout}
        userName={profile?.full_name || ''}
      />

      <div style={ui.card}>
        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
          🏆 Leaderboard
        </div>
        <div
          style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}
        >
          Ranked by net profit &amp; loss across all traders.
        </div>
        <Leaderboard highlightId={user.id} />
      </div>
    </main>
  );
}