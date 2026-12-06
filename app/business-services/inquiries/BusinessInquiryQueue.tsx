'use client';

import { useCallback, useEffect, useState } from 'react';

type StaffMember = { id: string; name: string; roles: string[] };

type Inquiry = {
  id: string;
  full_name: string;
  email: string;
  organization: string | null;
  phone: string | null;
  country: string | null;
  message: string;
  budget_range: string | null;
  desired_start: string | null;
  status: string;
  assigned_to: string | null;
  admin_notes: string | null;
  created_at: string;
};

const STATUSES = ['new','reviewing','awaiting_reply','in_discussion','accepted','declined','closed'];

export default function BusinessInquiryQueue() {
  const [items, setItems] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = filter === 'all' ? '' : '?status=' + encodeURIComponent(filter);
      const response = await fetch('/api/business/inquiries' + query, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load enquiries.');
      setItems(data.inquiries || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load enquiries.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    fetch('/api/business/inquiries/assignees', { cache: 'no-store' })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Staff list unavailable.'); return data.staff || []; })
      .then(data => { if (active) setStaff(data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Staff list unavailable.'); });
    return () => { active = false; };
  }, []);

  async function update(id: string, values: {status?: string; adminNotes?: string; assignedTo?: string | null}) {
    setSaving(id);
    setError('');
    try {
      const response = await fetch('/api/business/inquiries', {
        method: 'PATCH',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({id,...values}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update enquiry.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update enquiry.');
    } finally {
      setSaving(null);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-mono text-xs uppercase tracking-widest text-neonCyan">Private staff workspace</p><h1 className="mt-2 text-3xl font-black uppercase">Business enquiries</h1></div>
        <div className="flex gap-2">
          <select aria-label="Filter enquiries" value={filter} onChange={(event)=>setFilter(event.target.value)} className="rounded-lg border border-white/15 bg-[#100d12] px-3 py-2 text-sm">
            <option value="all">All statuses</option>{STATUSES.map(status=><option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}
          </select>
          <button type="button" onClick={()=>void load()} className="rounded-lg border border-white/15 px-3 py-2 text-sm">Refresh</button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</p>}
      {loading ? <p className="text-sm text-neutral-400">Loading enquiries…</p> : items.length === 0 ? <div className="rounded-xl border border-dashed border-white/15 p-8 text-sm text-neutral-400">No enquiries found for this filter.</div> : (
        <div className="space-y-4">
          {items.map(item=>(
            <article key={item.id} className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.035] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-lg font-bold">{item.full_name}</h2><a className="text-sm text-neonCyan hover:underline" href={'mailto:'+item.email}>{item.email}</a><p className="mt-1 text-xs text-neutral-500">{item.organization || 'No organization'} · {item.country || 'Country not provided'} · {new Date(item.created_at).toLocaleString()}</p></div>
                <span className="rounded-full border border-white/15 px-3 py-1 text-xs uppercase tracking-wide">{item.status.replaceAll('_',' ')}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6 text-neutral-300">{item.message}</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500"><span>Phone: {item.phone || '—'}</span><span>Budget: {item.budget_range || '—'}</span><span>Desired start: {item.desired_start || '—'}</span></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-neutral-400">Assign to<select aria-label={'Assignee for '+item.full_name} value={item.assigned_to || ''} onChange={event=>void update(item.id,{assignedTo:event.target.value || null})} disabled={saving===item.id} className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d12] px-3 py-2 text-sm text-white"><option value="">Unassigned</option>{staff.map(person=><option key={person.id} value={person.id}>{person.name} · {person.roles.join(', ')}</option>)}</select></label>
                <label className="text-xs text-neutral-400">Status<select aria-label={'Status for '+item.full_name} value={item.status} onChange={event=>void update(item.id,{status:event.target.value})} disabled={saving===item.id} className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d12] px-3 py-2 text-sm text-white">{STATUSES.map(status=><option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select></label>
                <label className="text-xs text-neutral-400">Internal notes<textarea aria-label={'Internal notes for '+item.full_name} key={item.id+String(item.admin_notes)} defaultValue={item.admin_notes || ''} maxLength={5000} rows={2} className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d12] px-3 py-2 text-sm text-white" id={'notes-'+item.id}/></label>
                <button type="button" disabled={saving===item.id} onClick={()=>{const el=document.getElementById('notes-'+item.id) as HTMLTextAreaElement|null;void update(item.id,{adminNotes:el?.value || ''})}} className="self-end rounded-lg bg-marsRed px-4 py-2 text-xs font-bold uppercase disabled:opacity-50">{saving===item.id?'Saving…':'Save notes'}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
