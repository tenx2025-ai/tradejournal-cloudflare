'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../lib/supabase';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace('/login');
        return;
      }
      const { data: p } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();
      const dest =
        p && (p.role === 'admin' || p.role === 'mentor')
          ? '/roster'
          : '/dashboard';
      router.replace(dest);
    })();
  }, [router]);

  return (
    <main style={{ padding: 40, fontFamily: 'system-ui' }}>Loading…</main>
  );
}