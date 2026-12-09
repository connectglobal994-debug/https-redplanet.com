'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type Job = {
  id: string;
  title: string;
  company_name: string;
  description: string;
  category: string;
  employment_type: string;
  work_mode: string;
  location_text: string;
  country_code?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  application_url: string;
  source_name?: string | null;
  source_url?: string | null;
  published_at?: string | null;
  expires_at?: string | null;
};

const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateLabel = (value?: string | null) => value
  ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  : null;

function salaryLabel(job: Job) {
  if (job.salary_min == null && job.salary_max == null) return 'Salary not disclosed';
  const currency = job.salary_currency || '';
  const range = job.salary_min != null && job.salary_max != null
    ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()}`
    : job.salary_min != null ? `${job.salary_min.toLocaleString()}+`
      : `Up to ${job.salary_max!.toLocaleString()}`;
  return [currency, range, job.salary_period ? `/${job.salary_period}` : ''].filter(Boolean).join(' ');
}

export default function JobDetailPage() {
  const params = useParams<{ jobId: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [status, setStatus] = useState('Loading opportunity…');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/jobs/${encodeURIComponent(params.jobId)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'This opportunity is unavailable.');
        setJob(data.job as Job);
        setStatus('');
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setStatus(error instanceof Error ? error.message : 'This opportunity is unavailable.');
      });
    return () => controller.abort();
  }, [params.jobId]);

  if (!job) return (
    <main className="min-h-screen bg-obsidian px-5 py-16 text-white">
      <section className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Careers</p>
        <h1 className="mt-4 text-3xl font-semibold">Opportunity details</h1>
        <p className="mt-4 text-sm text-neutral-400">{status}</p>
        <Link href="/jobs/search" className="mt-7 inline-flex rounded-xl border border-white/15 px-4 py-3 text-sm">Back to job search</Link>
      </section>
    </main>
  );

  const published = dateLabel(job.published_at);
  const closing = dateLabel(job.expires_at);
  const sourceUrl = job.source_url || job.application_url;

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-5xl">
        <Link href="/jobs/search" className="text-xs text-neonCyan hover:underline">← All opportunities</Link>
        <div className="mt-6 rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.015] p-7 md:p-10">
          <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet Careers · Verified listing status</p>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-3xl">
              <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{job.title}</h1>
              <p className="mt-4 text-lg text-neutral-200">{job.company_name}</p>
              <p className="mt-2 text-sm text-neutral-400">{job.location_text}{job.country_code ? ` · ${job.country_code}` : ''}</p>
            </div>
            <span className="rounded-full border border-neonCyan/35 px-4 py-2 text-xs uppercase tracking-wider text-neonCyan">{pretty(job.work_mode)}</span>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Employment', pretty(job.employment_type)],
              ['Category', job.category],
              ['Compensation', salaryLabel(job)],
              ['Published', published || 'Recently listed'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500">{label}</p>
                <p className="mt-2 text-sm font-medium text-white">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/jobs/${job.id}/apply`} className="rounded-xl bg-marsRed px-6 py-3 text-sm font-semibold text-white hover:opacity-90">Apply through Red Planet</Link>
            {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/5">View original listing ↗</a>}
          </div>
          {closing && <p className="mt-4 text-xs text-neutral-500">Applications close: {closing}</p>}
        </div>
        <article className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-7 md:p-9">
          <h2 className="text-xl font-semibold">About this opportunity</h2>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-neutral-300">{job.description}</p>
          <div className="mt-8 border-t border-white/10 pt-5 text-xs text-neutral-500">
            Listing source: {job.source_name || 'Red Planet Careers'}. Check employer requirements and verify the role before sharing personal information. Red Planet never asks candidates to pay to apply.
          </div>
        </article>
      </section>
    </main>
  );
}
