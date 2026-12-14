'use client';

import { useEffect, useMemo, useState } from 'react';

type Job = {
  id: string; title: string; company_name: string; description: string; category: string;
  employment_type: string; work_mode: string; location_text: string; country_code: string | null;
  salary_min: number | null; salary_max: number | null; salary_currency: string | null;
  application_url: string; source_name: string; published_at: string | null;
};
const label = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function JobSearchPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('rp_saved_jobs');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setSaved(parsed.filter((id): id is string => typeof id === 'string'));
      }
    } catch { /* Saved-job convenience must never block job discovery. */ }
  }, []);

  function toggleSaved(id: string) {
    setSaved((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      try { window.localStorage.setItem('rp_saved_jobs', JSON.stringify(next)); } catch { /* Storage may be unavailable. */ }
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (location.trim()) params.set('location', location.trim());
    if (workMode) params.set('workMode', workMode);
    if (employmentType) params.set('employmentType', employmentType);
    setStatus('loading');
    fetch('/api/jobs?' + params.toString(), { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error('Jobs are temporarily unavailable.');
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setStatus('unavailable');
      });
    return () => controller.abort();
  }, [q, location, workMode, employmentType]);

  const categories = useMemo(() => [...new Set(jobs.map((job) => job.category).filter(Boolean))].sort(), [jobs]);
  const visibleJobs = useMemo(() => jobs.filter((job) => !category || job.category === category), [jobs, category]);
  const clearFilters = () => { setQ(''); setLocation(''); setWorkMode(''); setEmploymentType(''); setCategory(''); };

  return (
    <main className="min-h-screen bg-[#080b12] text-white">
      <section className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top_right,_rgba(34,211,238,0.12),_transparent_45%),linear-gradient(135deg,#111827,#080b12_65%)]">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300"><span className="h-2 w-2 rounded-full bg-cyan-300" /> Red Planet Opportunities</div>
          <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_320px] lg:items-end">
            <div><h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">Find work that moves you forward.</h1><p className="mt-5 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">Discover remote roles, local opportunities, internships, freelance projects and specialist work. Search verified listings and apply through the employer or Red Planet where supported.</p></div>
            <div className="rounded-2xl border border-white/10 bg-black/20 p-5"><p className="text-xs font-semibold text-slate-300">A safer way to find opportunities</p><p className="mt-2 text-xs leading-6 text-slate-500">Check the employer, understand the terms and never pay a recruiter or employer to apply for a job.</p><a href="/members" className="mt-4 inline-flex text-xs font-semibold text-cyan-300 hover:text-white">Create your Red Planet account ↗</a></div>
          </div>
          <div className="mt-10 rounded-2xl border border-white/10 bg-[#0b111c]/90 p-3 shadow-2xl sm:p-4">
            <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_0.8fr_0.9fr]">
              <label className="text-[11px] font-medium text-slate-400">Role, skill or company<input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Try AI evaluator, designer, analyst…" className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-300/50" /></label>
              <label className="text-[11px] font-medium text-slate-400">Location<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Remote, Nairobi, London…" className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-300/50" /></label>
              <label className="text-[11px] font-medium text-slate-400">Work mode<select value={workMode} onChange={(event) => setWorkMode(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111827] px-3.5 py-3 text-sm text-white outline-none"><option value="">Any mode</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
              <label className="text-[11px] font-medium text-slate-400">Employment type<select value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111827] px-3.5 py-3 text-sm text-white outline-none"><option value="">Any type</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option><option value="freelance">Freelance</option><option value="temporary">Temporary</option></select></label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
              <label className="flex items-center gap-2 text-[11px] text-slate-500">Category <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-white/10 bg-[#111827] px-3 py-2 text-xs text-slate-200 outline-none"><option value="">All categories</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <button onClick={clearFilters} className="text-[11px] text-slate-400 hover:text-white">Clear filters</button>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">Opportunity board</p><h2 className="mt-2 text-2xl font-semibold">Explore open opportunities</h2><p className="mt-2 text-xs text-slate-500">Listings shown are published records currently available in the Red Planet jobs catalogue.</p></div><p className="text-xs text-slate-400">{status === 'ready' ? visibleJobs.length + ' opportunities' : status === 'loading' ? 'Updating results…' : 'Results unavailable'}</p></div>
        {status === 'loading' && <div className="mt-6 grid gap-4">{[1,2,3].map((item) => <div key={item} className="animate-pulse rounded-2xl border border-white/10 bg-white/[0.025] p-6"><div className="h-4 w-1/3 rounded bg-white/10"/><div className="mt-4 h-3 w-1/4 rounded bg-white/5"/><div className="mt-7 h-3 w-full rounded bg-white/5"/></div>)}</div>}
        {status === 'unavailable' && <div className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-6"><p className="text-sm font-medium text-amber-100">The opportunities service is temporarily unavailable.</p><p className="mt-2 text-xs text-slate-400">Please try again. No listing data has been invented or substituted.</p></div>}
        {status === 'ready' && visibleJobs.length === 0 && <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-10 text-center"><p className="text-lg font-medium">No matching opportunities yet.</p><p className="mt-2 text-sm text-slate-500">Try another keyword or remove one of your filters.</p><button onClick={clearFilters} className="mt-5 rounded-xl border border-white/15 px-4 py-2.5 text-xs text-white hover:bg-white/5">Reset search</button></div>}
        <div className="mt-6 grid gap-4">
          {visibleJobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-cyan-300/25 hover:bg-white/[0.04] sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-200">{label(job.work_mode)}</span><span className="text-[10px] text-slate-600">{job.category}</span></div><h3 className="mt-3 text-lg font-semibold text-white">{job.title}</h3><p className="mt-1 text-sm text-slate-400">{job.company_name} <span className="px-1 text-slate-700">·</span> {job.location_text}</p></div>
                <button onClick={() => toggleSaved(job.id)} aria-pressed={saved.includes(job.id)} className="h-fit rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400 hover:border-white/25 hover:text-white">{saved.includes(job.id) ? '♥ Saved' : '♡ Save'}</button>
              </div>
              <p className="mt-4 max-w-4xl text-sm leading-6 text-slate-400">{job.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-slate-400"><span className="rounded-lg bg-white/[0.05] px-2.5 py-1.5">{label(job.employment_type)}</span><span className="rounded-lg bg-white/[0.05] px-2.5 py-1.5">Source: {job.source_name}</span>{job.salary_min !== null && <span className="rounded-lg bg-white/[0.05] px-2.5 py-1.5">{job.salary_currency || ''} {job.salary_min.toLocaleString()} {job.salary_max !== null ? '– ' + job.salary_max.toLocaleString() : '+'}</span>}</div>
              <div className="mt-5 flex flex-wrap gap-3"><a href={job.application_url} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-100">View original listing ↗</a><a href={`/jobs/${job.id}/apply`} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/5">Apply through Red Planet</a></div>
            </article>
          ))}
        </div>
        <p className="mt-10 border-t border-white/10 pt-5 text-[11px] leading-5 text-slate-600">Red Planet does not guarantee employment or payment. Confirm the employer, contract, compensation and application destination independently. Never pay to apply.</p>
      </section>
    </main>
  );
}
