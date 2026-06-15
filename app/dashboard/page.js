'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import { ui } from '../../lib/ui';
import { TopBar } from '../../components/TopBar';
import { Dashboard } from '../../components/Dashboard';
import { PageSkeleton } from '../../components/Skeleton';

// Only the columns the dashboard math/calendar actually read — not the heavy
// screenshot URLs or notes.
const DASH_COLS = 'id,status,closed_at,opened_at,risk_amount,rr_planned,pips,pnl_dollar';

export default function DashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState(null);
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadTrades = useCallback(
    async (uid) => {
      const { data } = await supabase
        .from('trades')
        .select(DASH_COLS)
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

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) return <PageSkeleton cards={3} />;

  const isStaff = profile?.role === 'admin' || profile?.role === 'mentor';
  const links = [
    { href: '/journal', label: 'Journal' },
    { href: '/profile', label: 'Profile' },
  ];
  if (isStaff) links.push({ href: '/roster', label: 'Roster' });
  else links.splice(1, 0, { href: '/leaderboard', label: 'Leaderboard' });

  return (
    <main style={ui.page}>
      <TopBar
        title={`${profile?.full_name || 'trader'} · Dashboard`}
        links={links}
        onLogout={logout}
        userName={profile?.full_name || ''}
      />
      <Dashboard trades={trades} />
    </main>
  );
}