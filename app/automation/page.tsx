'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Workflow = {
  id: string; workflow_key: string; name: string; category: string; description: string;
  integration_key: string; trigger_type: string; requires_approval: boolean;
  enabled: boolean; status: string; last_run_at: string | null;
};
type Run = { id: string; workflow_id: string; status: string; error_summary: string | null; created_at: string; finished_at: string | null };
type Payload = { workflows: Workflow[]; runs: Run[]; integration: { n8n: string } };
const AREAS = [
  ['01','Workflow Architecture','Map processes, owners, triggers and dependencies',['operations','analytics']],
  ['02','API Research & Integration','Connect approved platforms and validate data exchange',['communications','social']],
  ['03','n8n Automation','Orchestrate tasks, alerts, approvals and scheduled jobs',['media','music']],
  ['04','CRM Integration','Manage leads, partners, creators and follow-ups',['communications']],
  ['05','Data Security & Access','Enforce roles, least privilege and audit trails',['operations']],
  ['06','Testing & Quality Control','Validate workflows before enabling execution',['operations']],
  ['07','Error Handling & Recovery','Detect failures, retry safe jobs and escalate incidents',['operations']],
  ['08','AI Tools & Agents','Build department assistants and grounded knowledge tools',['knowledge']],
  ['09','Scalable Infrastructure','Monitor capacity, performance and system health',['operations','analytics']],
] as const;

export default function AutomationCommandPage() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/automation', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load automation registry.');
      setPayload(data);
    } catch (e) { setError(e instanceof Error ? e.message : 'Automation service unavailable.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => {
    const workflows = payload?.workflows ?? [];
    return {
      total: workflows.length,
      enabled: workflows.filter(w => w.enabled && w.status === 'enabled').length,
      paused: workflows.filter(w => w.status === 'paused').length,
      runs: payload?.runs.length ?? 0,
    };
  }, [payload]);

  async function requestRun(workflow: Workflow) {
    setBusy(workflow.id); setNotice(''); setError('');
    try {
      const response = await fetch('/api/automation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId: workflow.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Run request failed.');
      setNotice(data.message || 'Run request saved.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Run request failed.'); }
    finally { setBusy(''); }
  }

  return <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
    <header className="relative overflow-hidden rounded-3xl border border-red-500/30 bg-[radial-gradient(ellipse_at_top_left,rgba(220,38,38,.22),transparent_45%),linear-gradient(135deg,#090b12,#101827_55%,#090b12)] p-6 sm:p-9">
      <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative">
        <p className="text-xs uppercase tracking-[.35em] text-cyan-300">RPT Operations / Technology & AI Development</p>
        <h1 className="mt-3 text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">ZADOK <span className="text-red-400">Automation Intelligence</span></h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-300">The operating layer for RED PLANET workflows, integrations, AI agents, security and infrastructure.</p>
        <div className="mt-6 flex flex-wrap gap-3 text-xs">
          <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-cyan-200">SYSTEM VIEW · LIVE REGISTRY</span>
          <span className="rounded-full border border-white/15 bg-black/30 px-3 py-2 text-neutral-300">Execution requires approval</span>
        </div>
      </div>
    </header>

    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ['WORKFLOWS', counts.total], ['ENABLED', counts.enabled], ['PAUSED', counts.paused], ['RECENT RUNS', counts.runs],
      ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.035] p-4">
        <p className="text-[10px] tracking-[.2em] text-neutral-500">{label}</p>
        <p className="mt-2 text-2xl font-black text-white">{loading ? '—' : value}</p>
      </div>)}
    </section>

    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs tracking-[.3em] text-red-400">SYSTEM MODULES</p><h2 className="mt-1 text-2xl font-bold text-white">Nine operating areas</h2></div>
        <button onClick={() => void load()} className="rounded-xl border border-cyan-300/30 px-4 py-2 text-xs text-cyan-200 hover:bg-cyan-300/10">Refresh status</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AREAS.map(([number, title, description, category]) => {
          const related = payload?.workflows.filter(w => (category as readonly string[]).includes(w.category.toLowerCase()) || (number === '03' && w.integration_key.toLowerCase().includes('n8n'))) ?? [];
          return <article key={number} className="group rounded-2xl border border-white/10 bg-[#0c111b] p-5 transition hover:border-red-400/50 hover:shadow-[0_0_28px_rgba(239,68,68,.10)]">
            <div className="flex items-start justify-between gap-3"><span className="text-3xl font-black text-red-400/80">{number}</span><span className="rounded-lg border border-cyan-300/20 px-2 py-1 text-[9px] tracking-widest text-cyan-200">{related.length ? related.length + ' REGISTERED' : 'FOUNDATION'}</span></div>
            <h3 className="mt-4 text-lg font-bold text-white">{title}</h3><p className="mt-2 min-h-12 text-xs leading-5 text-neutral-400">{description}</p>
            {related.length > 0 && <div className="mt-4 space-y-2">{related.map(w => <div key={w.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-white">{w.name}</p><span className={`text-[9px] uppercase ${w.enabled ? 'text-emerald-300' : 'text-amber-300'}`}>{w.status.replaceAll('_',' ')}</span></div>
              <p className="mt-1 text-[10px] text-neutral-500">{w.trigger_type} · {w.integration_key} · {w.requires_approval ? 'approval required' : 'approval policy missing'}</p>
              <p className="mt-2 text-xs leading-5 text-neutral-400">{w.description}</p>
              <button disabled={!w.enabled || !w.requires_approval || busy === w.id} onClick={() => void requestRun(w)} className="mt-3 rounded-lg border border-red-400/30 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-red-200 disabled:cursor-not-allowed disabled:opacity-40">{busy === w.id ? 'Recording…' : 'Request approved run'}</button>
            </div>)}</div>}
          </article>;
        })}
      </div>
    </section>

    {(error || notice) && <div role="status" className={`rounded-xl border p-4 text-sm ${error ? 'border-amber-400/30 bg-amber-400/5 text-amber-200' : 'border-emerald-400/30 bg-emerald-400/5 text-emerald-200'}`}>{error || notice}</div>}
    {loading && <p className="text-xs text-neutral-500">Connecting to the secured workflow registry…</p>}

    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[.04] p-5">
        <p className="text-xs tracking-[.25em] text-cyan-200">INTEGRATION GATEWAY</p><h2 className="mt-2 text-xl font-bold text-white">n8n orchestration</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-400">n8n is the orchestration layer for scheduled work, alerts, CRM updates and approved cross-platform actions. Trading execution and risk decisions remain inside the Python engine.</p>
        <p className="mt-4 text-xs text-neutral-400">Connection: <strong className="text-amber-200">{payload?.integration.n8n === 'configured' ? 'Webhook base configured — endpoint health still needs testing' : 'Not configured'}</strong></p>
      </div>
      <div className="rounded-2xl border border-red-400/20 bg-red-400/[.04] p-5">
        <p className="text-xs tracking-[.25em] text-red-300">CONTROL POLICY</p><h2 className="mt-2 text-xl font-bold text-white">Safe by default</h2>
        <ul className="mt-3 space-y-2 text-sm text-neutral-400"><li>• Role checks before every management request</li><li>• Workflow registry and run history stored server-side</li><li>• Approval required before external execution</li><li>• No credentials or secrets exposed to the browser</li><li>• No automatic code, database or live-trading changes</li></ul>
      </div>
    </section>

    <section className="rounded-2xl border border-white/10 bg-white/[.025] p-5">
      <h2 className="text-lg font-bold text-white">Recent execution history</h2>
      <div className="mt-3 space-y-2">
        {(payload?.runs ?? []).length === 0 ? <p className="text-sm text-neutral-500">No workflow runs recorded yet.</p> : payload!.runs.map(run => <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-3 text-xs"><span className="font-mono text-neutral-400">{run.id.slice(0,8)}</span><span className="text-white">{run.status.replaceAll('_',' ')}</span><span className="text-neutral-500">{new Date(run.created_at).toLocaleString()}</span></div>)}
      </div>
    </section>
  </main>;
}
