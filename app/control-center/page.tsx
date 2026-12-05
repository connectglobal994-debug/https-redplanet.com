'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Check = { name: string; endpoint: string; detail: string; status: 'checking' | 'online' | 'attention' | 'restricted' };
type Session = { authenticated?: boolean; user?: { email?: string } };

const initialChecks: Check[] = [
  { name: 'News & Media', endpoint: '/api/news', detail: 'Published news catalogue', status: 'checking' },
  { name: 'Jobs Marketplace', endpoint: '/api/jobs', detail: 'Public job listings', status: 'checking' },
  { name: 'Social Network', endpoint: '/api/social/platforms', detail: 'Platform catalogue', status: 'checking' },
  { name: 'Music Catalogue', endpoint: '/api/tracks', detail: 'Streaming catalogue', status: 'checking' },
];

const departments = [
  { name: 'Music & Creator Economy', href: '/music', desc: 'Artist releases, catalogue, studios and creator services', icon: '♫' },
  { name: 'RNN TV & Media', href: '/tv', desc: 'Channels, editorial programming and video publishing', icon: '▶' },
  { name: 'AI Network & Academy', href: '/ai', desc: 'AI services, learning and knowledge operations', icon: '✳' },
  { name: 'Team OS', href: '/team-portal.html', desc: 'Departments, assignments and team coordination', icon: '◎' },
  { name: 'Jobs & Careers', href: '/jobs', desc: 'Opportunities, recruitment and applications', icon: '↗' },
  { name: 'Capital & Partnerships', href: '/invest', desc: 'Business enquiries, memberships and partnerships', icon: '◇' },
];

function StatusPill({ status }: { status: Check['status'] }) {
  const styles = {
    checking: 'border-white/15 text-neutral-400',
    online: 'border-emerald-400/30 text-emerald-300',
    attention: 'border-amber-400/30 text-amber-300',
    restricted: 'border-sky-400/30 text-sky-300',
  };
  const labels = { checking: 'Checking', online: 'Online', attention: 'Needs attention', restricted: 'Protected' };
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${styles[status]}`}>{labels[status]}</span>;
}

export default function ControlCenterPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [checks, setChecks] = useState(initialChecks);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<string>('');

  const refresh = useCallback(async () => {
    setLoading(true);
    const sessionResponse = await fetch('/api/account/session', { cache: 'no-store' }).catch(() => null);
    const sessionData = sessionResponse?.ok ? await sessionResponse.json() as Session : { authenticated: false };
    setSession(sessionData);
    const next = await Promise.all(initialChecks.map(async (check) => {
      try {
        const response = await fetch(check.endpoint, { cache: 'no-store' });
        if (response.status === 401) return { ...check, status: 'restricted' as const };
        if (!response.ok) return { ...check, status: 'attention' as const };
        const data = await response.json() as { status?: string; articles?: unknown[]; jobs?: unknown[]; platforms?: unknown[]; tracks?: unknown[] };
        const state = data.status;
        const empty = [data.articles, data.jobs, data.platforms, data.tracks].some((items) => Array.isArray(items) && items.length === 0);
        return { ...check, status: state === 'unavailable' || state === 'not_configured' ? 'attention' as const : 'online' as const, detail: empty ? 'API responds; catalogue needs content' : check.detail };
      } catch {
        return { ...check, status: 'attention' as const };
      }
    }));
    setChecks(next);
    setLastChecked(new Date().toLocaleString());
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  if (session && !session.authenticated) {
    return <main className="min-h-screen bg-obsidian px-5 py-16 text-white"><section className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8"><p className="text-xs uppercase tracking-[0.25em] text-neonCyan">RED PLANET / CONTROL CENTER</p><h1 className="mt-3 text-3xl font-semibold">Sign in to continue</h1><p className="mt-3 text-sm leading-6 text-neutral-400">The Control Center requires a RED PLANET account. Department permissions and administrator controls will be enforced separately as those workflows are connected.</p><Link href="/account" className="mt-6 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Sign in or create account</Link></section></main>;
  }

  return <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div><p className="text-xs font-semibold uppercase tracking-[0.28em] text-neonCyan">RED PLANET / OPERATIONS</p><h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Control Center</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">One operating view for departments, platform health and the work required to bring the ecosystem fully online.</p></div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:border-neonCyan disabled:opacity-50">{loading ? 'Checking systems…' : '↻ Refresh systems'}</button>
      </div>

      <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Department workspaces</p><p className="mt-2 text-3xl font-semibold">06</p><p className="mt-1 text-xs text-neutral-500">Connected entry points</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Live API checks</p><p className="mt-2 text-3xl font-semibold">{checks.filter(x => x.status === 'online').length}<span className="text-lg text-neutral-500"> / {checks.length}</span></p><p className="mt-1 text-xs text-neutral-500">Read-only endpoint tests</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Needs attention</p><p className="mt-2 text-3xl font-semibold">{checks.filter(x => x.status === 'attention').length}</p><p className="mt-1 text-xs text-neutral-500">API or catalogue issues</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Account session</p><p className="mt-2 text-lg font-semibold">{session?.authenticated ? 'Authenticated' : 'Verifying'}</p><p className="mt-1 truncate text-xs text-neutral-500">{session?.user?.email || 'RED PLANET member'}</p></div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">System telemetry</p><h2 className="mt-2 text-xl font-semibold">Platform health</h2></div><p className="text-xs text-neutral-500">Last checked: {lastChecked || 'Checking…'}</p></div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {checks.map(check => <div key={check.endpoint} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4"><div><p className="text-sm font-semibold">{check.name}</p><p className="mt-1 text-xs text-neutral-500">{check.detail}</p></div><StatusPill status={check.status}/></div>)}
        </div>
        <p className="mt-3 text-xs text-neutral-500">These checks verify endpoint responses only. They do not certify data completeness, user permissions, payment settlement or production security.</p>
      </section>

      <section className="mt-10">
        <p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">Operating divisions</p><h2 className="mt-2 text-xl font-semibold">Department workspaces</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {departments.map(dept => <Link key={dept.href} href={dept.href} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-marsRed/50 hover:bg-white/[0.045]"><div className="flex items-center justify-between"><span className="text-2xl text-neonCyan">{dept.icon}</span><span className="text-neutral-500 transition group-hover:translate-x-1 group-hover:text-white">↗</span></div><h3 className="mt-5 font-semibold">{dept.name}</h3><p className="mt-2 text-sm leading-6 text-neutral-400">{dept.desc}</p></Link>)}
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-marsRed/25 bg-gradient-to-br from-marsRed/10 to-transparent p-5 md:p-7">
        <p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">Next build priority</p><h2 className="mt-2 text-xl font-semibold">Unify identity, roles and department access</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-300">The current account endpoint confirms a signed-in user. The next security layer must resolve each user's RED PLANET roles from the database and enforce permissions on every protected server action—not merely hide buttons in the browser.</p><Link href="/account" className="mt-5 inline-flex rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:border-neonCyan">Manage account ↗</Link>
      </section>
    </div>
  </main>;
}
