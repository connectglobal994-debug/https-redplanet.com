'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type JobDraft = {
  id: string; title: string; company_name: string; description: string; category: string;
  employment_type: string; work_mode: string; location_text: string; country_code: string | null;
  salary_min: number | null; salary_max: number | null; salary_currency: string | null;
  salary_period: string | null; expires_at: string | null; created_at: string;
  employer: null | { organization_name: string; website_url: string | null; contact_email: string | null; verification_status: string };
};

const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function EmployerJobReviewPage() {
  const [jobs, setJobs] = useState<JobDraft[]>([]);
  const [message, setMessage] = useState('Loading employer job drafts…');
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/jobs/review', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Job review access is unavailable.');
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setMessage('Employer job review queue is up to date.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load job drafts.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function decide(jobId: string, decision: 'publish' | 'reject') {
    setBusy(jobId); setMessage('');
    try {
      const response = await fetch('/api/admin/jobs/review', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, decision }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Decision could not be saved.');
      setMessage(data.message || 'Job moderation decision saved.');
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Decision could not be saved.');
    } finally { setBusy(null); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-5xl">
        <Link href="/admin/jobs" className="text-xs text-neonCyan hover:underline">← Job administration</Link>
        <p className="mt-6 text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Careers · Editorial moderation</p>
        <h1 className="mt-3 text-4xl font-semibold">Employer job drafts.</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">Review job descriptions, employer verification and the public application destination before publishing. Only drafts submitted by verified employers appear here. Publishing makes a listing public; rejection leaves it out of search.</p>
        <p role="status" className="mt-6 rounded-xl border border-white/10 p-4 text-sm text-neutral-300">{message}</p>
        <div className="mt-6 space-y-4">
          {jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-xl font-semibold">{job.title}</h2><p className="mt-1 text-sm text-neutral-300">{job.company_name}</p><p className="mt-1 text-xs text-neutral-500">{job.location_text} · {pretty(job.work_mode)} · {pretty(job.employment_type)}</p></div>
                <span className="rounded-full border border-amber-300/30 px-3 py-1 text-[10px] uppercase tracking-widest text-amber-200">Pending review</span>
              </div>
              <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-wider text-neutral-500">Employer verification</p>
                <p className="mt-2 text-sm">{job.employer?.organization_name || 'Employer details unavailable'} · {job.employer?.verification_status || 'unknown'}</p>
                {job.employer?.contact_email && <p className="mt-1 text-xs text-neutral-400">{job.employer.contact_email}</p>}
                {job.employer?.website_url && <a href={job.employer.website_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-neonCyan underline">{job.employer.website_url}</a>}
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-300">{job.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-neutral-400">
                <span>{job.category}</span><span>·</span><span>{job.salary_currency || ''} {job.salary_min?.toLocaleString() ?? '—'}{job.salary_max == null ? '' : ' – ' + job.salary_max.toLocaleString()} {job.salary_period || ''}</span>
                {job.expires_at && <><span>·</span><span>Closes {new Date(job.expires_at).toLocaleDateString()}</span></>}
              </div>
              {job.employer?.verification_status === 'verified' ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  <button disabled={busy === job.id} onClick={() => void decide(job.id, 'publish')} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-semibold disabled:opacity-50">Approve &amp; publish</button>
                  <button disabled={busy === job.id} onClick={() => void decide(job.id, 'reject')} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs disabled:opacity-50">Reject draft</button>
                </div>
              ) : <p className="mt-5 text-xs text-amber-200">This organization is not verified. Verify the employer before publishing this job.</p>}
            </article>
          ))}
          {jobs.length === 0 && <p className="rounded-2xl border border-white/10 p-8 text-sm text-neutral-400">No employer job drafts are waiting for review.</p>}
        </div>
      </section>
    </main>
  );
}
