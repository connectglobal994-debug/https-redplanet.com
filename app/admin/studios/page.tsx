'use client';

import { useCallback, useEffect, useState } from 'react';

type Studio = {
  id: string;
  name: string;
  status: string;
  owner_user_id: string;
  updated_at: string;
};

const moderationStatuses = [
  { value: 'active', label: 'Approve' },
  { value: 'suspended', label: 'Suspend' },
  { value: 'closed', label: 'Close' },
] as const;

const statusTone: Record<string, string> = {
  pending: 'border-amber-400/30 text-amber-200',
  active: 'border-emerald-400/30 text-emerald-200',
  suspended: 'border-rose-400/30 text-rose-200',
  closed: 'border-white/20 text-neutral-400',
};

export default function AdminStudiosPage() {
  const [studios, setStudios] = useState<Studio[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  const loadStudios = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/studios', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Studios could not be loaded.');
      setStudios(Array.isArray(data.studios) ? data.studios : []);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Studios could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudios();
  }, [loadStudios]);

  async function moderate(studio: Studio, status: (typeof moderationStatuses)[number]['value']) {
    const action = moderationStatuses.find((item) => item.value === status)?.label ?? status;
    if (!window.confirm(`${action} “${studio.name}”?`)) return;

    setBusyId(studio.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin/studios/moderate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studioId: studio.id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Studio status could not be updated.');
      setMessage(`${studio.name} is now ${status}.`);
      await loadStudios();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Studio status could not be updated.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet · Administrator workspace</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold md:text-4xl">Studio moderation</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">
              Review studio applications and manage their status. Only administrators and platform owners can access this list or approve, suspend and close studios.
            </p>
          </div>
          <button type="button" onClick={() => void loadStudios()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:bg-white/5 disabled:opacity-50">
            {loading ? 'Refreshing…' : 'Refresh list'}
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-2xl font-semibold tabular-nums">{studios.length}</p>
            <p className="mt-1 text-xs text-neutral-500">Studios returned</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-2xl font-semibold tabular-nums">{studios.filter((studio) => studio.status === 'pending').length}</p>
            <p className="mt-1 text-xs text-neutral-500">Awaiting review</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-2xl font-semibold tabular-nums">{studios.filter((studio) => studio.status === 'active').length}</p>
            <p className="mt-1 text-xs text-neutral-500">Active studios</p>
          </div>
        </div>

        {message && <p role="status" aria-live="polite" className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-neutral-300">{message}</p>}

        <section className="mt-8">
          <h2 className="text-xl font-semibold">Studio applications</h2>
          <div className="mt-4 space-y-3">
            {studios.map((studio) => (
              <article key={studio.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{studio.name || 'Unnamed studio'}</h3>
                    <p className="mt-2 break-all text-xs text-neutral-500">Studio ID: {studio.id}</p>
                    <p className="mt-1 break-all text-xs text-neutral-500">Owner: {studio.owner_user_id}</p>
                    <p className="mt-1 text-xs text-neutral-500">Last updated: {studio.updated_at ? new Date(studio.updated_at).toLocaleString() : 'Not recorded'}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-[10px] uppercase tracking-widest ${statusTone[studio.status] || 'border-white/20 text-neutral-300'}`}>
                    {studio.status}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {moderationStatuses.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      disabled={busyId === studio.id || studio.status === item.value}
                      onClick={() => void moderate(studio, item.value)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${item.value === 'active' ? 'border-emerald-400/30 text-emerald-200 hover:bg-emerald-400/10' : item.value === 'suspended' ? 'border-amber-400/30 text-amber-200 hover:bg-amber-400/10' : 'border-white/15 text-neutral-300 hover:bg-white/5'}`}
                    >
                      {busyId === studio.id ? 'Saving…' : item.label}
                    </button>
                  ))}
                </div>
              </article>
            ))}
            {!loading && studios.length === 0 && <p className="rounded-xl border border-white/10 p-5 text-sm text-neutral-500">No studios were returned.</p>}
            {loading && <p className="rounded-xl border border-white/10 p-5 text-sm text-neutral-500">Loading studio applications…</p>}
          </div>
        </section>
      </section>
    </main>
  );
}
