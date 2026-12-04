'use client';

import { useCallback, useEffect, useState } from 'react';

type Inquiry = {
  id: string;
  service_id: string | null;
  full_name: string;
  email: string;
  organization: string | null;
  phone: string | null;
  country: string | null;
  message: string;
  budget_range: string | null;
  desired_start: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
};

const STATUSES = ['new','qualified','discovery_scheduled','proposal_sent','won','lost','spam'];

export default function BusinessEnquiriesAdminPage() {
  const [items, setItems] = useState<Inquiry[]>([]);
  const [status, setStatus] = useState('Loading business enquiries…');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/business-services/inquiries', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Administrator access is required.');
      setItems(Array.isArray(data.inquiries) ? data.inquiries : []);
      setStatus('Private business enquiry pipeline.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not load enquiries.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(item: Inquiry, nextStatus: string) {
    setBusyId(item.id);
    try {
      const response = await fetch('/api/admin/business-services/inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus, adminNotes: item.admin_notes || '' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update enquiry.');
      setItems((prev) => prev.map((entry) => entry.id === item.id ? { ...entry, status: nextStatus } : entry));
      setStatus('Enquiry updated.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not update enquiry.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-[.25em] text-neonCyan">Red Planet · Commercial Operations</p>
        <h1 className="mt-3 text-3xl font-black uppercase">Business enquiries</h1>
        <p role="status" className="mt-3 text-sm text-neutral-400">{status}</p>
        <div className="mt-8 space-y-4">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-bold">{item.full_name}{item.organization ? ' · ' + item.organization : ''}</h2>
                  <a href={'mailto:' + item.email} className="mt-1 inline-block text-sm text-neonCyan hover:underline">{item.email}</a>
                  <p className="mt-1 text-xs text-neutral-500">{[item.phone,item.country,item.budget_range,item.desired_start].filter(Boolean).join(' · ')}</p>
                </div>
                <select value={item.status} disabled={busyId === item.id} onChange={(e) => void update(item, e.target.value)} className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs uppercase text-white">
                  {STATUSES.map((value) => <option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}
                </select>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-300">{item.message}</p>
              <p className="mt-4 text-[10px] uppercase tracking-widest text-neutral-500">Received {new Date(item.created_at).toLocaleString()}</p>
            </article>
          ))}
          {items.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-8 text-sm text-neutral-500">No business enquiries have been received yet.</p>}
        </div>
      </section>
    </main>
  );
}
