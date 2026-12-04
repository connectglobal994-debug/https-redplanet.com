'use client';

import { useEffect, useState } from 'react';

type Enquiry = {
  id: string;
  name: string;
  email: string;
  enquiry_type: string;
  investment_tier: string;
  message: string;
  status: string;
  assigned_to: string | null;
  staff_notes: string | null;
  source: string;
  created_at: string;
};

const STATUSES = ['new','reviewing','qualified','awaiting_response','converted','closed','unqualified'];

export default function InvestorCRMPage() {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [filter, setFilter] = useState('new');
  const [message, setMessage] = useState('Loading investor enquiries…');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setMessage('Loading investor enquiries…');
    try {
      const query = filter === 'all' ? '' : '?status=' + encodeURIComponent(filter);
      const response = await fetch('/api/invest' + query, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Investor enquiries could not be loaded.');
      setItems(Array.isArray(data.enquiries) ? data.enquiries : []);
      setMessage('Showing ' + (data.returned ?? 0) + ' investor enquiries.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Investor enquiries could not be loaded.');
      setItems([]);
    }
  }

  useEffect(() => { void load(); }, [filter]);

  function updateLocal(id: string, patch: Partial<Enquiry>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function save(item: Enquiry) {
    setBusyId(item.id);
    setMessage('');
    try {
      const response = await fetch('/api/invest', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          status: item.status,
          staffNotes: item.staff_notes ?? '',
          assignedTo: item.assigned_to || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Enquiry could not be updated.');
      setMessage('CRM record updated.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Enquiry could not be updated.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet · Administrator workspace</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold md:text-4xl">Investor & partnership CRM</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">
              Private enquiries submitted through the Red Planet investor page. Access is limited to authenticated administrators, platform owners and finance operators.
            </p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold hover:bg-white/5">
            Refresh
          </button>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <label className="text-sm text-neutral-400">Status
            <select value={filter} onChange={(event) => setFilter(event.target.value)} className="ml-2 rounded-lg border border-white/15 bg-black px-3 py-2 text-white">
              <option value="new">New</option>
              {STATUSES.filter((status) => status !== 'new').map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
              <option value="all">All statuses</option>
            </select>
          </label>
          <p role="status" className="text-sm text-neutral-400">{message}</p>
        </div>

        <div className="mt-6 space-y-4">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">{item.name}</h2>
                  <a className="mt-1 inline-block text-sm text-neonCyan hover:underline" href={'mailto:' + item.email}>{item.email}</a>
                  <p className="mt-2 text-xs uppercase tracking-wide text-neutral-500">
                    {item.enquiry_type} · {item.investment_tier || 'No tier selected'} · {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full border border-white/15 px-3 py-1 text-xs uppercase">{item.status.replaceAll('_', ' ')}</span>
              </div>

              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-200">{item.message}</p>

              <div className="mt-5 grid gap-4 border-t border-white/10 pt-4 md:grid-cols-3">
                <label className="text-xs text-neutral-400">Pipeline status
                  <select value={item.status} onChange={(event) => updateLocal(item.id, { status: event.target.value })} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white">
                    {STATUSES.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                  </select>
                </label>
                <label className="text-xs text-neutral-400">Assigned staff user ID
                  <input value={item.assigned_to ?? ''} onChange={(event) => updateLocal(item.id, { assigned_to: event.target.value || null })} placeholder="Optional auth user UUID" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white" />
                </label>
                <label className="text-xs text-neutral-400 md:col-span-1">Internal notes
                  <textarea value={item.staff_notes ?? ''} onChange={(event) => updateLocal(item.id, { staff_notes: event.target.value })} rows={3} maxLength={5000} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white" />
                </label>
              </div>

              <div className="mt-4 flex justify-end">
                <button type="button" onClick={() => void save(item)} disabled={busyId === item.id} className="rounded-xl bg-marsRed px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white disabled:opacity-50">
                  {busyId === item.id ? 'Saving…' : 'Save CRM changes'}
                </button>
              </div>
            </article>
          ))}
          {!items.length && <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-500">No enquiries in this view yet.</div>}
        </div>
      </section>
    </main>
  );
}
