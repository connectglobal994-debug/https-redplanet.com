'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';

type TradingWorkspace = {
  id: string;
  environment: 'demo' | 'live_pending';
  risk_per_trade_pct: number;
  max_daily_loss_pct: number;
  max_open_positions: number;
  bot_enabled: boolean;
  updated_at: string;
};

type ConnectionRequest = {
  id: string;
  broker_name: string;
  broker_server: string | null;
  requested_environment: 'demo' | 'live';
  status: string;
  created_at: string;
  updated_at: string;
};

type LoadState = 'loading' | 'signed_out' | 'ready' | 'error';

const panel = 'rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-4';
const muted = 'text-sm leading-6 text-neutral-400';
const input = 'w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400';

async function responseJson(response: Response): Promise<Record<string, unknown>> {
  const payload: unknown = await response.json().catch(() => ({}));
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw new Error('The trading service returned an invalid response.');
  }
  return payload as Record<string, unknown>;
}

export default function TradingWorkspaceClient() {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [workspace, setWorkspace] = useState<TradingWorkspace | null>(null);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [loadError, setLoadError] = useState('');
  const [riskPerTrade, setRiskPerTrade] = useState('0.5');
  const [maxDailyLoss, setMaxDailyLoss] = useState('2');
  const [maxOpenPositions, setMaxOpenPositions] = useState('3');
  const [brokerName, setBrokerName] = useState('');
  const [brokerServer, setBrokerServer] = useState('');
  const [notes, setNotes] = useState('');
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState('');
  const [requestMessage, setRequestMessage] = useState('');

  const loadWorkspace = useCallback(async () => {
    setLoadState('loading');
    setLoadError('');
    try {
      const [workspaceResponse, requestsResponse] = await Promise.all([
        fetch('/api/trading/workspace', { cache: 'no-store' }),
        fetch('/api/trading/connection-requests', { cache: 'no-store' }),
      ]);
      if (workspaceResponse.status === 401 || requestsResponse.status === 401) {
        setLoadState('signed_out');
        return;
      }
      const [workspacePayload, requestsPayload] = await Promise.all([
        responseJson(workspaceResponse),
        responseJson(requestsResponse),
      ]);
      if (!workspaceResponse.ok) throw new Error(typeof workspacePayload.error === 'string' ? workspacePayload.error : 'Trading workspace could not be loaded.');
      if (!requestsResponse.ok) throw new Error(typeof requestsPayload.error === 'string' ? requestsPayload.error : 'Broker requests could not be loaded.');

      const nextWorkspace = workspacePayload.workspace && typeof workspacePayload.workspace === 'object'
        ? workspacePayload.workspace as TradingWorkspace
        : null;
      const nextRequests = Array.isArray(requestsPayload.requests)
        ? requestsPayload.requests as ConnectionRequest[]
        : [];
      setWorkspace(nextWorkspace);
      setRequests(nextRequests);
      if (nextWorkspace) {
        setRiskPerTrade(String(nextWorkspace.risk_per_trade_pct));
        setMaxDailyLoss(String(nextWorkspace.max_daily_loss_pct));
        setMaxOpenPositions(String(nextWorkspace.max_open_positions));
      }
      setLoadState('ready');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Trading data could not be loaded.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function saveWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingWorkspace(true);
    setWorkspaceMessage('');
    try {
      const response = await fetch('/api/trading/workspace', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          riskPerTradePct: Number(riskPerTrade),
          maxDailyLossPct: Number(maxDailyLoss),
          maxOpenPositions: Number(maxOpenPositions),
        }),
      });
      const payload = await responseJson(response);
      if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'Could not save demo preferences.');
      const nextWorkspace = payload.workspace as TradingWorkspace | null;
      setWorkspace(nextWorkspace);
      setWorkspaceMessage('Demo risk preferences saved. Bot execution remains disabled.');
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : 'Could not save demo preferences.');
    } finally {
      setSavingWorkspace(false);
    }
  }

  async function submitConnectionRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittingRequest(true);
    setRequestMessage('');
    try {
      const response = await fetch('/api/trading/connection-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brokerName,
          brokerServer,
          notes,
        }),
      });
      const payload = await responseJson(response);
      if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'Could not submit the broker request.');
      setRequestMessage('Your demo connection request was received. It does not connect MT5 or enable trading.');
      setBrokerName('');
      setBrokerServer('');
      setNotes('');
      await loadWorkspace();
    } catch (error) {
      setRequestMessage(error instanceof Error ? error.message : 'Could not submit the broker request.');
    } finally {
      setSubmittingRequest(false);
    }
  }

  return (
    <section className="space-y-5">
      {loadState === 'loading' && <div className={panel}><p className={muted}>Loading your private trading workspace…</p></div>}

      {loadState === 'signed_out' && (
        <div className={panel}>
          <h2 className="text-xl font-bold text-white">Sign in to your trading workspace</h2>
          <p className={muted}>Trading settings and broker requests are private to your RED PLANET account.</p>
          <Link href="/account" className="inline-flex rounded-lg bg-marsRed px-4 py-2.5 text-sm font-semibold text-white">Open account sign-in</Link>
        </div>
      )}

      {loadState === 'error' && (
        <div className={panel}>
          <p className="text-sm text-amber-200">{loadError}</p>
          <button type="button" onClick={() => void loadWorkspace()} className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white">Retry</button>
        </div>
      )}

      {loadState === 'ready' && (
        <>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <article className={panel}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-neutral-500">Your trading workspace</p>
                  <h2 className="mt-1 text-xl font-bold text-white">Demo account setup</h2>
                </div>
                <span className="rounded-full border border-amber-400/30 px-3 py-1 text-xs text-amber-200">Bot disabled</span>
              </div>
              {workspace ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                    <p className="text-xs text-neutral-500">Risk / trade</p>
                    <p className="mt-1 font-semibold text-white">{workspace.risk_per_trade_pct}%</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                    <p className="text-xs text-neutral-500">Daily limit</p>
                    <p className="mt-1 font-semibold text-white">{workspace.max_daily_loss_pct}%</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                    <p className="text-xs text-neutral-500">Max positions</p>
                    <p className="mt-1 font-semibold text-white">{workspace.max_open_positions}</p>
                  </div>
                </div>
              ) : (
                <p className={muted}>No workspace preferences are saved yet. Create your demo setup below. No broker is connected.</p>
              )}
              <form onSubmit={saveWorkspace} className="space-y-3">
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  Risk per trade (%)
                  <input className={input} type="number" min="0.01" max="2" step="0.01" value={riskPerTrade} onChange={(event) => setRiskPerTrade(event.target.value)} required />
                </label>
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  Maximum daily loss (%)
                  <input className={input} type="number" min="0.1" max="5" step="0.1" value={maxDailyLoss} onChange={(event) => setMaxDailyLoss(event.target.value)} required />
                </label>
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  Maximum open positions
                  <input className={input} type="number" min="1" max="10" step="1" value={maxOpenPositions} onChange={(event) => setMaxOpenPositions(event.target.value)} required />
                </label>
                <button type="submit" disabled={savingWorkspace} className="rounded-lg bg-marsRed px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {savingWorkspace ? 'Saving…' : workspace ? 'Save demo risk preferences' : 'Create demo workspace'}
                </button>
              </form>
              {workspaceMessage && <p role="status" className={muted}>{workspaceMessage}</p>}
            </article>

            <article className={panel}>
              <p className="text-xs uppercase tracking-widest text-neutral-500">Broker access</p>
              <h2 className="text-xl font-bold text-white">Request an MT5 demo connection</h2>
              <p className={muted}>Submit the broker name and optional server label only. Never enter an MT5 password, investor password, API key, recovery code or one-time password.</p>
              <form onSubmit={submitConnectionRequest} className="space-y-3">
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  Broker / brokerage name
                  <input className={input} value={brokerName} onChange={(event) => setBrokerName(event.target.value)} maxLength={120} required placeholder="Broker name" />
                </label>
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  MT5 server name (optional)
                  <input className={input} value={brokerServer} onChange={(event) => setBrokerServer(event.target.value)} maxLength={160} placeholder="Server label shown in your MT5 terminal" />
                </label>
                <label className="block space-y-1.5 text-sm text-neutral-300">
                  Notes (optional)
                  <textarea className={input} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} rows={3} placeholder="Any non-sensitive setup context" />
                </label>
                <button type="submit" disabled={submittingRequest} className="rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {submittingRequest ? 'Submitting…' : 'Submit demo connection request'}
                </button>
              </form>
              {requestMessage && <p role="status" className={muted}>{requestMessage}</p>}
            </article>
          </div>

          <article className={panel}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-neutral-500">Connection review</p>
                <h2 className="text-xl font-bold text-white">Your broker requests</h2>
              </div>
              <span className="text-xs text-neutral-500">{requests.length} recent</span>
            </div>
            {requests.length ? (
              <div className="space-y-2">
                {requests.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
                    <div>
                      <p className="font-semibold text-white">{item.broker_name}</p>
                      <p className="text-xs text-neutral-500">{item.broker_server || 'Server not specified'} · Demo request · {new Date(item.created_at).toLocaleDateString()}</p>
                    </div>
                    <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-neutral-300">{item.status.replaceAll('_', ' ')}</span>
                  </div>
                ))}
              </div>
            ) : <p className={muted}>No broker requests have been submitted yet.</p>}
            <p className="text-xs text-neutral-500">A request marked “connected” by staff is still not proof of a working MT5 session. The private bridge must independently verify the broker account and demo/live mode.</p>
          </article>
        </>
      )}
    </section>
  );
}
