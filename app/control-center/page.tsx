'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {interpretHealth,type HealthStatus} from '@/lib/controlCenterHealth';

type Check = { name: string; endpoint: string; href: string; detail: string; status: HealthStatus };
type Identity = {
  authenticated?: boolean;
  user?: { id?: string; email?: string | null };
  roles?: string[];
  permissions?: string[];
  isAdministrator?: boolean;
  error?: string;
};

const initialChecks: Check[] = [
  { name: 'News & Media', endpoint: '/api/news', href: '/news', detail: 'Published news catalogue', status: 'checking' },
  { name: 'Jobs Marketplace', endpoint: '/api/jobs', href: '/jobs', detail: 'Public job listings', status: 'checking' },
  { name: 'Social Network', endpoint: '/api/social/platforms', href: '/growth/connections', detail: 'Platform catalogue', status: 'checking' },
  { name: 'Music Catalogue', endpoint: '/api/tracks', href: '/listen', detail: 'Streaming catalogue', status: 'checking' },
  { name: 'Academy', endpoint: '/api/academy', href: '/academy', detail: 'Training records', status: 'checking' },
  { name: 'Trading workspace', endpoint: '/api/trading/workspace', href: '/trading', detail: 'Demo preferences', status: 'checking' },
  { name: 'KPI storage', endpoint: '/api/operations/kpis', href: '/operations/kpis', detail: 'Authorized performance records', status: 'checking' },
  { name: 'Automation readiness', endpoint: '/api/automations', href: '/automations', detail: 'Workflow enablement and approval queue', status: 'checking' },
  { name: 'AI model access', endpoint: '/api/chat/status', href: '/ai', detail: 'Provider and budget controls', status: 'checking' },
  { name: 'Stripe billing', endpoint: '/api/billing/stripe/status', href: '/admin/payments', detail: 'Sandbox status; commercial billing remains disabled', status: 'checking' },
];

const departments = [
  {name:'WIN Office',href:'/office/win',desc:'Creative operations, release planning and daily assignments',icon:'♫'},
  {name:'Deblaq Office',href:'/office/deblaq',desc:'Engineering priorities, systems and operational work',icon:'◇'},
  { name: 'Music & Creator Economy', href: '/music', desc: 'Artist releases, catalogue, studios and creator services', icon: '♫' },
  { name: 'RNN TV & Media', href: '/tv', desc: 'Channels, editorial programming and video publishing', icon: '▶' },
  { name: 'AI Network & Academy', href: '/ai', desc: 'AI services, learning and knowledge operations', icon: '✳' },
  { name: 'Team OS', href: '/team-portal.html', desc: 'Departments, assignments and team coordination', icon: '◎' },
  { name: 'Jobs & Careers', href: '/jobs', desc: 'Opportunities, recruitment and applications', icon: '↗' },
  {name:'People & KPIs',href:'/operations/kpis',desc:'Assigned goals, measurable performance and progress review',icon:'▥'},
  {name:'Automation desk',href:'/automations',desc:'Workflow readiness, dry runs and approvals',icon:'⚡'},
  {name:'Growth Studio',href:'/growth/connections',desc:'Social connections and publishing approval queue',icon:'◎'},
  {name:'Trading Center',href:'/trading',desc:'Demo risk planning and verified telemetry',icon:'↗'},
  {name:'Academy',href:'/academy',desc:'Training lessons and saved completion records',icon:'▤'},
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
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [identityError, setIdentityError] = useState('');
  const [checks, setChecks] = useState(initialChecks);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<string>('');
  const [healthFilter,setHealthFilter]=useState<HealthStatus|'all'>('all');
  const [departmentSearch,setDepartmentSearch]=useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setIdentityError('');
    try {
      // Refresh the existing account session first; this may rotate the HTTP-only cookies.
      const sessionResponse = await fetch('/api/account/session', { cache: 'no-store' });
      if (!sessionResponse.ok) throw new Error('Account session could not be verified.');
      const session = await sessionResponse.json() as { authenticated?: boolean };
      if (!session.authenticated) {
        setIdentity({ authenticated: false });
        setChecks(initialChecks.map((check) => ({ ...check, status: 'restricted' })));
        return;
      }

      const identityResponse = await fetch('/api/account/identity', { cache: 'no-store' });
      if (!identityResponse.ok) {
        const failure = await identityResponse.json().catch(() => ({})) as { error?: string };
        throw new Error(failure.error || 'RED PLANET roles could not be verified.');
      }
      const resolvedIdentity = await identityResponse.json() as Identity;
      if (!resolvedIdentity.authenticated) {
        setIdentity({ authenticated: false });
        return;
      }
      setIdentity(resolvedIdentity);

      const next = await Promise.all(initialChecks.map(async (check) => {
        if(check.endpoint==='/api/billing/stripe/status'&&!resolvedIdentity.isAdministrator)return {...check,status:'restricted' as const};
        try {
          const response = await fetch(check.endpoint, { cache: 'no-store' });
          if (response.status === 401 || response.status === 403) return { ...check, status: 'restricted' as const };
          if (!response.ok) return { ...check, status: 'attention' as const };
          const data = await response.json() as Record<string,unknown>;
          const interpreted=interpretHealth(check.endpoint,data);
          if(interpreted)return {...check,...interpreted};
          return { ...check, status: 'online' as const };
        } catch {
          return { ...check, status: 'attention' as const };
        }
      }));
      setChecks(next);
      setLastChecked(new Date().toLocaleString());
    } catch (error) {
      setIdentity(null);
      setIdentityError(error instanceof Error ? error.message : 'Identity verification failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  if (loading && !identity) {
    return <main className="min-h-screen bg-obsidian px-5 py-16 text-white"><section className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8"><p className="text-xs uppercase tracking-[0.25em] text-neonCyan">RED PLANET / CONTROL CENTER</p><h1 className="mt-3 text-3xl font-semibold">Verifying secure access</h1><p className="mt-3 text-sm text-neutral-400">Checking your account session and database-backed roles…</p></section></main>;
  }

  if (identityError) {
    return <main className="min-h-screen bg-obsidian px-5 py-16 text-white"><section className="mx-auto max-w-xl rounded-3xl border border-amber-400/25 bg-white/[0.03] p-8"><p className="text-xs uppercase tracking-[0.25em] text-neonCyan">RED PLANET / CONTROL CENTER</p><h1 className="mt-3 text-3xl font-semibold">Access verification unavailable</h1><p role="alert" className="mt-3 text-sm text-neutral-300">{identityError}</p><p className="mt-3 text-xs text-neutral-500">The dashboard is withheld until the server can verify your session and role assignments.</p><button onClick={() => void refresh()} className="mt-6 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold">Retry verification</button></section></main>;
  }

  if (!identity?.authenticated) {
    return <main className="min-h-screen bg-obsidian px-5 py-16 text-white"><section className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8"><p className="text-xs uppercase tracking-[0.25em] text-neonCyan">RED PLANET / CONTROL CENTER</p><h1 className="mt-3 text-3xl font-semibold">Sign in to continue</h1><p className="mt-3 text-sm leading-6 text-neutral-400">The Control Center requires a verified RED PLANET account.</p><Link href="/account" className="mt-6 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Sign in or create account</Link><Link href="/admin" className="mt-3 block text-sm font-semibold text-neonCyan">Administrator sign-in →</Link></section></main>;
  }

  return <main className="min-h-screen bg-[#0d1017] px-5 py-10 text-white md:px-8">
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div><p className="text-xs font-semibold uppercase tracking-[0.28em] text-neonCyan">RED PLANET / OPERATIONS</p><h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Control Center</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">One operating view for departments, platform health and the work required to bring the ecosystem fully online.</p></div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:border-neonCyan disabled:opacity-50">{loading ? 'Checking systems…' : '↻ Refresh systems'}</button>
      </div>

      <section className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] p-4">
        <span className="text-sm text-neutral-400">Signed in as</span><span className="text-sm font-semibold">{identity.user?.email || 'RED PLANET member'}</span>
        <span className="mx-1 text-neutral-600">·</span><span className="text-xs text-neutral-400">Roles: {(identity.roles || ['member']).join(', ')}</span>
        {identity.isAdministrator && <span className="rounded-full border border-emerald-400/30 px-2.5 py-1 text-[10px] font-semibold uppercase text-emerald-300">Administrator</span>}
      </section>

      <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Department workspaces</p><p className="mt-2 text-3xl font-semibold">{departments.length}</p><p className="mt-1 text-xs text-neutral-500">Connected entry points</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Responsive services</p><p className="mt-2 text-3xl font-semibold">{checks.filter(x => x.status === 'online').length}<span className="text-lg text-neutral-500"> / {checks.length}</span></p><p className="mt-1 text-xs text-neutral-500">Read-only endpoint tests</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Needs attention</p><p className="mt-2 text-3xl font-semibold">{checks.filter(x => x.status === 'attention').length}</p><p className="mt-1 text-xs text-neutral-500">Pending release gates or service issues</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Account session</p><p className="mt-2 text-lg font-semibold">Verified</p><p className="mt-1 text-xs text-neutral-500">Roles resolved server-side</p></div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">System telemetry</p><h2 className="mt-2 text-xl font-semibold">Platform health</h2></div><p className="text-xs text-neutral-500">Last checked: {lastChecked || 'Checking…'}</p></div>
        <div className="mt-4 flex flex-wrap items-center gap-2">{(['all','attention','online','restricted'] as const).map(status=><button key={status} onClick={()=>setHealthFilter(status)} aria-pressed={healthFilter===status} className={'rounded-lg border px-3 py-2 text-xs font-semibold '+(healthFilter===status?'border-cyan-400/50 text-cyan-200':'border-white/10 text-neutral-400')}>{status==='all'?'All services':status==='attention'?'Needs attention':status==='online'?'Responsive':'Protected'}</button>)}</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {checks.filter(check=>healthFilter==='all'||check.status===healthFilter).sort((a,b)=>Number(b.status==='attention')-Number(a.status==='attention')).map(check => <Link href={check.href} key={check.endpoint} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 hover:border-neonCyan/50"><div><p className="text-sm font-semibold">{check.name}</p><p className="mt-1 text-xs text-neutral-500">{check.detail}</p></div><StatusPill status={check.status}/></Link>)}
        </div>
        {!checks.some(check=>healthFilter==='all'||check.status===healthFilter)&&<p className="mt-3 text-sm text-neutral-400">No services in this category.</p>}
        <p className="mt-3 text-xs text-neutral-500">These checks verify endpoint responses and catalogue presence only. They do not certify data quality, every role-protected workflow, payment settlement or production security.</p>
      </section>

      <section className="mt-10">
        <p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">Operating divisions</p><h2 className="mt-2 text-xl font-semibold">Department workspaces</h2>
        <input aria-label="Search departments" placeholder="Find a department or office" className="mt-4 w-full max-w-md rounded-xl border border-white/15 bg-white/[0.025] p-3 text-sm" value={departmentSearch} onChange={e=>setDepartmentSearch(e.target.value)}/>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {departments.filter(dept=>[dept.name,dept.desc].join(' ').toLowerCase().includes(departmentSearch.toLowerCase())).map(dept => <Link key={dept.href} href={dept.href} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-marsRed/50 hover:bg-white/[0.045]"><div className="flex items-center justify-between"><span className="text-2xl text-neonCyan">{dept.icon}</span><span className="text-neutral-500 transition group-hover:translate-x-1 group-hover:text-white">↗</span></div><h3 className="mt-5 font-semibold">{dept.name}</h3><p className="mt-2 text-sm leading-6 text-neutral-400">{dept.desc}</p></Link>)}
        </div>
      </section>

      {(identity.roles || []).some((role) => ['administrator', 'platform_owner', 'editor', 'moderator'].includes(role)) && (
        <section className="mt-10">
          <p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">Editorial administration</p>
          <h2 className="mt-2 text-xl font-semibold">Protected management tools</h2>
          {identity.isAdministrator&&<div className="mt-4 flex flex-wrap gap-3">{([["Connected services","/automations#connections"],["Hiring administration","/admin/jobs"],["People & KPIs","/operations/kpis"],["Trading connections","/admin-trading.html"],["TV live streams","/admin/tv/live"],["Payments status","/admin/payments"]] as const).map(([label,href])=><Link key={href} href={href} className="rounded-xl border border-white/15 px-4 py-3 text-sm hover:border-neonCyan">{label} →</Link>)}</div>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(identity.roles || []).some((role) => ['administrator', 'platform_owner', 'editor'].includes(role)) && (
              <Link href="/admin/news" className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-neonCyan/50">
                <p className="text-sm font-semibold">Newsroom editor</p>
                <p className="mt-2 text-xs leading-5 text-neutral-400">Create, review, publish and remove public News catalogue entries</p>
                <span className="mt-4 inline-flex text-[10px] uppercase tracking-wider text-neonCyan">Open editor ↗</span>
              </Link>
            )}
            <Link href="/admin-music.html" className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-neonCyan/50">
              <p className="text-sm font-semibold">Music review desk</p>
              <p className="mt-2 text-xs leading-5 text-neutral-400">Review private artist submissions and publish approved releases</p>
              <span className="mt-4 inline-flex text-[10px] uppercase tracking-wider text-neonCyan">Open review desk ↗</span>
            </Link>
            {(identity.roles || []).some((role) => ['administrator', 'platform_owner', 'editor', 'moderator'].includes(role)) && (
              <Link href="/admin-tv.html" className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-neonCyan/50">
                <p className="text-sm font-semibold">TV editorial desk</p>
                <p className="mt-2 text-xs leading-5 text-neutral-400">Review TV articles and manage the approved broadcast editorial queue</p>
                <span className="mt-4 inline-flex text-[10px] uppercase tracking-wider text-neonCyan">Open TV desk ↗</span>
              </Link>
            )}
            {(identity.roles || []).some((role) => ['administrator', 'platform_owner', 'editor'].includes(role)) && (
              <Link href="/admin/ai-knowledge" className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-neonCyan/50">
                <p className="text-sm font-semibold">AI knowledge library</p>
                <p className="mt-2 text-xs leading-5 text-neutral-400">Manage approved sources and training knowledge used by the assistant</p>
                <span className="mt-4 inline-flex text-[10px] uppercase tracking-wider text-neonCyan">Open library ↗</span>
              </Link>
            )}
          </div>
        </section>
      )}

      <section className="mt-10 rounded-2xl border border-marsRed/25 bg-gradient-to-br from-marsRed/10 to-transparent p-5 md:p-7">
        <p className="text-xs uppercase tracking-[0.2em] text-marsRed-bright">Deployment readiness</p><h2 className="mt-2 text-xl font-semibold">Release gates and review</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-300">Review services marked “Needs attention” before release. A responsive API is not proof of live execution or billing settlement. Protected tools continue to enforce permissions on the server.</p><Link href="/account" className="mt-5 inline-flex rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:border-neonCyan">Manage account ↗</Link><div className="mt-4 flex flex-wrap gap-3"><Link href="/membership" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:border-neonCyan">Commercial plans →</Link><Link href="/growth" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:border-neonCyan">Growth services →</Link><Link href="/automations#workflow-rehearsal" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:border-neonCyan">Workflow rehearsal →</Link></div>
      </section>
    </div>
  </main>;
}
