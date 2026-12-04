'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

type DraftJob = {
  id: string;
  title: string;
  company_name: string;
  description: string;
  category: string;
  employment_type: string;
  work_mode: string;
  location_text: string;
  application_url: string;
  source_name: string;
  source_url: string | null;
  created_at: string;
};

export default function AdminJobsPage() {
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<DraftJob[]>([]);
  const [queueStatus, setQueueStatus] = useState('Loading imported listings…');

  const loadQueue = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/jobs', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Admin review queue is unavailable.');
      setDrafts(Array.isArray(result.jobs) ? result.jobs : []);
      setQueueStatus('Imported listings are held as drafts until an administrator reviews them.');
    } catch (error) {
      setQueueStatus(error instanceof Error ? error.message : 'Could not load review queue.');
    }
  }, []);

  useEffect(() => { void loadQueue(); }, [loadQueue]);

  async function review(id: string, status: 'published' | 'rejected') {
    setSaving(true);
    setQueueStatus('');
    try {
      const response = await fetch('/api/admin/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Review decision could not be saved.');
      setQueueStatus(status === 'published' ? 'Job approved and published.' : 'Job rejected and removed from the review queue.');
      await loadQueue();
    } catch (error) {
      setQueueStatus(error instanceof Error ? error.message : 'Review decision could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSaving(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Job could not be saved.');
      formElement.reset();
      setMessage('Job saved successfully.');
      await loadQueue();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Job could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl space-y-10">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Administrator workspace</p>
          <h1 className="mt-3 text-3xl font-semibold">Jobs operations</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">Review imported opportunities, verify original sources and publish only genuine, current listings. A provider import is not an endorsement of the employer.</p>
        </div>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neonCyan">Moderation queue</p><h2 className="mt-2 text-xl font-semibold">Imported listings awaiting review</h2></div>
            <span className="rounded-full border border-amber-400/30 px-3 py-1 text-[10px] uppercase tracking-widest text-amber-200">{drafts.length} pending</span>
          </div>
          <p role="status" className="mt-3 text-xs text-neutral-400">{queueStatus}</p>
          <div className="mt-5 space-y-3">
            {drafts.map((job) => (
              <article key={job.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{job.title}</h3>
                    <p className="mt-1 text-xs text-neutral-400">{job.company_name} · {job.location_text} · {job.work_mode.replaceAll('_', ' ')}</p>
                    <p className="mt-2 text-xs leading-5 text-neutral-300">{job.description.slice(0, 420)}{job.description.length > 420 ? '…' : ''}</p>
                    <p className="mt-3 text-[10px] uppercase tracking-widest text-neutral-500">Source: {job.source_name} · Imported {new Date(job.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {job.source_url && <a href={job.source_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/15 px-3 py-2 text-[10px] font-semibold hover:bg-white/5">Verify source ↗</a>}
                    <a href={job.application_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/15 px-3 py-2 text-[10px] font-semibold hover:bg-white/5">Application page ↗</a>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={saving} onClick={() => void review(job.id, 'published')} className="rounded-lg bg-emerald-700 px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-600 disabled:opacity-50">Approve & publish</button>
                  <button disabled={saving} onClick={() => void review(job.id, 'rejected')} className="rounded-lg border border-red-700/50 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-red-300 hover:bg-red-950/40 disabled:opacity-50">Reject</button>
                </div>
              </article>
            ))}
            {drafts.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-neutral-500">No imported drafts are waiting for review.</p>}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Add a verified job manually</h2>
          <p className="mt-2 text-xs text-neutral-400">Use this form for direct employer submissions or manually verified listings. Imported third-party listings use the moderation queue above.</p>
          <form onSubmit={submit} className="mt-5 grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
            {([
              ['title','Job title','text'],['companyName','Company / employer','text'],['category','Category','text'],['location','Location','text'],['countryCode','Country code (optional)','text'],['applicationUrl','Application URL','url'],['sourceName','Source name','text'],['sourceUrl','Original source URL (optional)','url'],['salaryMin','Minimum salary','number'],['salaryMax','Maximum salary','number'],['salaryCurrency','Currency (e.g. USD)','text'],['salaryPeriod','Salary period (e.g. monthly)','text'],['expiresAt','Expiry date (optional)','date'],
            ] as const).map(([name, label, type]) => (
              <label key={name} className="text-xs text-neutral-400">{label}
                <input name={name} type={type} required={['title','companyName','applicationUrl'].includes(name)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-neonCyan" />
              </label>
            ))}
            <label className="text-xs text-neutral-400">Employment type
              <select name="employmentType" className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="internship">Internship</option><option value="freelance">Freelance</option><option value="volunteer">Volunteer</option></select>
            </label>
            <label className="text-xs text-neutral-400">Work arrangement
              <select name="workMode" className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select>
            </label>
            <label className="text-xs text-neutral-400">Publication status
              <select name="status" className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option value="draft">Save for review</option><option value="published">Publish verified listing</option></select>
            </label>
            <label className="md:col-span-2 text-xs text-neutral-400">Job description
              <textarea name="description" required minLength={30} rows={7} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-neonCyan" />
            </label>
            <div className="md:col-span-2 flex flex-wrap items-center gap-4">
              <button disabled={saving} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Save job listing'}</button>
              {message && <p role="status" className="text-sm text-neutral-300">{message}</p>}
            </div>
          </form>
        </section>
      </section>
    </main>
  );
}
