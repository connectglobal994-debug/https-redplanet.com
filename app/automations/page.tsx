'use client';

import Link from 'next/link';
import IntegrationDesk from '@/components/IntegrationDesk';
import AutomationRehearsal from '@/components/AutomationRehearsal';
import { useCallback, useEffect, useState } from 'react';

type Workflow = {
  id: string;
  workflow_key: string;
  name: string;
  category: string;
  description: string;
  integration_key: string;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  requires_approval: boolean;
  enabled: boolean;
  status: 'needs_setup' | 'draft' | 'enabled' | 'paused' | 'error';
  last_run_at: string | null;
  readiness?: { ready: boolean; missing: string[] };
};

type Identity = { authenticated?: boolean; roles?: string[] };
type Integration = { configured: boolean; serverDispatchConfigured?: boolean; dispatchReady?: boolean; releaseEnabled?: boolean; status: string; requiredServerVariables?: string[] };
type PendingRun = { id: string; workflow_id: string; requested_by: string; trigger_payload: Record<string, unknown>; status: string; created_at: string };

const statusStyles: Record<Workflow['status'], string> = {
  needs_setup: 'border-amber-400/30 text-amber-300',
  draft: 'border-white/15 text-neutral-300',
  enabled: 'border-emerald-400/30 text-emerald-300',
  paused: 'border-amber-400/30 text-amber-300',
  error: 'border-red-400/30 text-red-300',
};

function triggerText(workflow: Workflow) {
  const cron = typeof workflow.trigger_config?.cron === 'string' ? workflow.trigger_config.cron : '';
  return cron ? workflow.trigger_type + ' · ' + cron + ' · Africa/Nairobi' : workflow.trigger_type;
}

export default function AutomationsPage() {
  const [revision,setRevision]=useState(0);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [pendingRuns, setPendingRuns] = useState<PendingRun[]>([]);
  const [integration, setIntegration] = useState<Integration>({ configured: false, status: 'needs_setup' });
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const canManage = (identity?.roles || []).some((role) =>
    ['administrator', 'platform_owner', 'department_manager'].includes(role)
  );
  const canApprove = (identity?.roles || []).some((role) =>
    ['administrator', 'platform_owner'].includes(role)
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sessionResponse = await fetch('/api/account/session', { cache: 'no-store' });
      if (!sessionResponse.ok) throw new Error('Could not verify account session.');
      const session = await sessionResponse.json();
      if (!session.authenticated) {
        setIdentity({ authenticated: false, roles: [] });
        setWorkflows([]);
        setPendingRuns([]);
        setIntegration({configured:false,status:'needs_setup'});
        return;
      }
      const [identityResponse, automationResponse] = await Promise.all([
        fetch('/api/account/identity', { cache: 'no-store' }),
        fetch('/api/automations', { cache: 'no-store' }),
      ]);
      const identityData = identityResponse.ok ? await identityResponse.json() as Identity : { authenticated: true, roles: ['member'] };
      setIdentity(identityData);
      const automationData = await automationResponse.json();
      if (!automationResponse.ok) throw new Error(automationData.error || 'Workflow catalogue could not be loaded.');
      setWorkflows(Array.isArray(automationData.workflows) ? automationData.workflows : []);
      setPendingRuns(Array.isArray(automationData.pendingRuns) ? automationData.pendingRuns : []);
      setRevision(v=>v+1);
      setIntegration(automationData.integration || { configured: false, status: 'needs_setup' });
    } catch (cause) {
      setIdentity(null);setWorkflows([]);setPendingRuns([]);setIntegration({configured:false,status:'needs_setup'});
      setError(cause instanceof Error ? cause.message : 'Automation service is unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function setWorkflowStatus(workflow: Workflow, status: 'enabled' | 'paused') {
    if (!canManage || busyId || (status === 'enabled' && (!canApprove || !workflow.readiness?.ready))) return;
    setBusyId(workflow.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/automations/' + workflow.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Workflow update failed.');
      setWorkflows((current) => current.map((item) => item.id === workflow.id ? { ...item, ...data.workflow } : item));
      setRevision(v=>v+1);
      setMessage(workflow.name + ' is now ' + status + '.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workflow update failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function dryRun(workflow:Workflow){
    if(!canApprove||busyId)return;setBusyId(workflow.id);setError('');setMessage('');
    try{const r=await fetch('/api/automations/'+workflow.id+'/dry-run',{method:'POST'});const d=await r.json();if(!r.ok)throw new Error(d.error);setMessage(workflow.name+': read-only activation preflight. '+Object.entries(d.checks).map(([k,v])=>k+': '+(v?'pass':'blocked')).join(' · ')+'. No action dispatched.');}
    catch(e){setError(e instanceof Error?e.message:'Preflight failed.');}finally{setBusyId(null);}
  }
  async function requestRun(workflow: Workflow) {
    if (busyId || !integration.dispatchReady || !workflow.readiness?.ready) return;
    setBusyId(workflow.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/automations/' + workflow.id + '/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: { source: 'red-planet-automations-dashboard' } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not request a workflow run.');
      setMessage(data.message || 'Run request saved for approval.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not request a workflow run.');
    } finally {
      setBusyId(null);
    }
  }

  async function reviewRun(run: PendingRun,decision:"approve"|"decline") {
    if (!canApprove || approvalBusyId) return;
    if(decision==='approve'&&(!integration.dispatchReady || !workflows.find(item => item.id === run.workflow_id)?.readiness?.ready))return;
    if(decision==='decline'&&!window.confirm('Decline this pending request? It will be removed from the approval queue.'))return;
    setApprovalBusyId(run.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/automations/runs/' + run.id + '/' + decision, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not record the decision. Refresh the queue.');
      setRevision(v=>v+1);
      setPendingRuns((current) => current.filter((item) => item.id !== run.id));
      setMessage(data.message || 'The run was approved and sent to n8n.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record the decision. Refresh the queue.');
    } finally {
      setApprovalBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/ai" className="text-sm text-neonCyan hover:text-white">← Back to Neural AI Core</Link>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-neonCyan">Red Planet / Automation</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Workflow control</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Review connections, approve workflow requests and check results. Each workflow needs individual setup and administrator approval.</p>
          </div>
          <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:border-neonCyan disabled:opacity-50">{loading ? 'Refreshing…' : '↻ Refresh'}</button>
        </div>

        <section className="mt-7 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Saved workflows</p><p className="mt-2 text-3xl font-semibold">{identity?.authenticated&&!loading?workflows.length:"—"}</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">Enabled</p><p className="mt-2 text-3xl font-semibold">{identity?.authenticated&&!loading?workflows.filter((workflow) => workflow.enabled && workflow.status === 'enabled').length:'—'}</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-xs text-neutral-400">n8n connection</p><p className="mt-2 text-lg font-semibold">{identity?.authenticated&&!loading?(integration.configured ? 'Configured' : 'Needs setup'):'Sign in to check'}</p></div>
        </section>

        {!loading&&!identity?.authenticated&&<p className="mt-4 text-sm text-neutral-400"><Link href="/account" className="font-semibold text-neonCyan">Sign in</Link> to view real workflow settings and approvals. Rehearsal is available below.</p>}
        {canApprove&&<IntegrationDesk workflows={workflows} revision={revision}/>}
        {canApprove&&<section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">n8n webhook connection</h2>
              <p className="mt-1 text-xs text-neutral-400">The website sends approved workflow requests to n8n using a timestamped HMAC signature.</p>
            </div>
            <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase ${integration.configured ? 'border-emerald-400/30 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>{integration.dispatchReady ? 'Dispatch configured' : integration.releaseEnabled === false ? 'Execution paused' : integration.configured ? 'Webhook set · server key missing' : 'Not connected'}</span>
          </div>
          {!integration.dispatchReady && (
            <div className="mt-4 space-y-2 text-xs leading-5 text-neutral-400">
              <p>To finish connecting the dispatch service, add the missing values as Sensitive, server-only variables in Vercel:</p>
              <p className="rounded-lg bg-black/30 p-3 font-mono text-white">{(integration.requiredServerVariables || ['N8N_WEBHOOK_URL', 'N8N_SHARED_SECRET']).map((name) => <span key={name}>{name}<br/></span>)}</p>
              <p>Do not put the shared secret in browser code, source control or a public page. Use the callback path <span className="font-mono text-white">/api/integrations/n8n/callback</span> for signed run results.</p>
              <a href="https://docs.n8n.io/" target="_blank" rel="noreferrer" className="inline-flex text-neonCyan underline">Open n8n documentation ↗</a>
            </div>
          )}
          {identity?.authenticated && <p className="mt-3 text-[10px] text-neutral-500">Signed in roles: {(identity.roles || ['member']).join(', ')}</p>}
        </section>}

        {canApprove && (
          <section className="mt-8 rounded-2xl border border-neonCyan/20 bg-neonCyan/[0.025] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-neonCyan">Administrator approval</p>
                <h2 className="mt-1 text-lg font-semibold">Pending workflow runs</h2>
                <p className="mt-1 text-xs text-neutral-400">Review each request before it is dispatched to n8n.</p>
              </div>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase">{pendingRuns.length} awaiting approval</span>
            </div>
            {!integration.dispatchReady && (
              <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3 text-xs leading-5 text-amber-200">
                Approval dispatch requires the owner release switch, individually tested workflow and secure provider configuration. The approval queue remains visible.
              </p>
            )}
            <div className="mt-4 space-y-3">
              {pendingRuns.map((run) => {
                const workflow = workflows.find((item) => item.id === run.workflow_id);
                return (
                  <article key={run.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{workflow?.name || 'Workflow run'}</p>
                        <p className="mt-1 text-[10px] text-neutral-500">Requested {new Date(run.created_at).toLocaleString()} · {run.id}</p>
                        <pre className="mt-3 max-h-28 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/25 p-3 text-[10px] text-neutral-400">{JSON.stringify(run.trigger_payload, null, 2)}</pre>
                      </div>
                      <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={approvalBusyId!==null} onClick={()=>void reviewRun(run,'decline')} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold hover:border-red-300 disabled:opacity-40">Decline</button>
                      <button
                        type="button"
                        disabled={!integration.dispatchReady || !workflow?.readiness?.ready || approvalBusyId !== null}
                        onClick={() => void reviewRun(run,'approve')}
                        className="rounded-xl bg-neonCyan px-4 py-2.5 text-[10px] font-bold uppercase text-deepSpace disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {approvalBusyId === run.id ? 'Updating…' : 'Approve & dispatch'}
                      </button>
                      </div>
                    </div>
                  </article>
                );
              })}
              {pendingRuns.length === 0 && (
                <p className="rounded-xl border border-white/10 p-4 text-xs text-neutral-500">No workflow runs are waiting for approval.</p>
              )}
            </div>
          </section>
        )}

        {message && <p role="status" className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-300">{message}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}

        {loading ? (
          <p className="mt-8 text-sm text-neutral-400">Loading workflows…</p>
        ) : !identity?.authenticated ? (
          <div className="mt-8 rounded-2xl border border-white/10 p-6"><h2 className="text-xl font-semibold">Sign in to continue</h2><Link href="/account" className="mt-4 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Sign in</Link></div>
        ) : (
          <div className="mt-8 space-y-3">
            {workflows.map((workflow) => (
              <article key={workflow.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{workflow.name}</h3>
                      <span className="rounded-full border border-white/15 px-2 py-1 text-[9px] uppercase text-neutral-300">{workflow.category}</span>
                      <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${statusStyles[workflow.status]}`}>{workflow.status.replace('_',' ')}</span>
                    </div>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-400">{workflow.description}</p>
                    {workflow.readiness?.ready === false && <p className="mt-2 text-xs text-amber-300">{canApprove && workflow.readiness.missing.length ? workflow.readiness.missing.join(' · ') : 'Waiting for integration approval'}</p>}
                    <p className="mt-2 text-[10px] uppercase tracking-wider text-neutral-500">{triggerText(workflow)} · {workflow.integration_key} · {workflow.requires_approval ? 'Approval required' : 'No approval'}</p>
                  </div>
                  <div className="flex flex-shrink-0 flex-wrap gap-2">
                    {canManage && (workflow.status === 'enabled' ? (
                      <button type="button" disabled={busyId !== null} onClick={() => void setWorkflowStatus(workflow,'paused')} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40">{busyId === workflow.id ? 'Please wait…' : 'Pause'}</button>
                    ) : (
                      <button type="button" disabled={busyId !== null || !canApprove || !integration.dispatchReady || !workflow.readiness?.ready} onClick={() => void setWorkflowStatus(workflow,'enabled')} className="rounded-xl border border-neonCyan/30 px-3 py-2 text-[10px] font-bold uppercase text-neonCyan disabled:opacity-40">{busyId === workflow.id ? 'Please wait…' : 'Enable'}</button>
                    ))}
                    {canApprove&&<button type="button" disabled={Boolean(busyId)} onClick={()=>void dryRun(workflow)} className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold disabled:opacity-40">Activation preflight</button>}
                  <button type="button" disabled={busyId !== null || !integration.dispatchReady || !workflow.readiness?.ready || !workflow.enabled || workflow.status !== 'enabled'} onClick={() => void requestRun(workflow)} className="rounded-xl bg-marsRed px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40">{busyId === workflow.id ? 'Submitting…' : workflow.workflow_key==='whatsapp_inquiry_triage'?'Request test run':'Request run'}</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <AutomationRehearsal/>
        <p className="mt-8 text-xs leading-6 text-neutral-500">Social posts, WhatsApp messages and catalogue changes require human approval. Trading automation remains read-only until a separate reviewed live-trading authorization is implemented. Self-recovery is limited to safe health checks and transient retries; it cannot self-deploy or rewrite production code.</p>
      </div>
    </main>
  );
}
