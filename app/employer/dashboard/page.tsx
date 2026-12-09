'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type EmployerProfile = {
  id: string;
  organization_name: string;
  website_url: string | null;
  contact_email: string | null;
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
};
type EmployerJob = {
  id: string; title: string; company_name: string; status: string;
  work_mode: string; employment_type: string; location_text: string; created_at: string;
};
type Application = {
  id: string; status: string; submitted_at: string; cover_letter: string | null;
  job: { id: string; title: string; status: string } | null;
  candidate: { full_name: string; headline: string | null; location_text: string | null; skills: string[] } | null;
  resume_snapshot: { summary?: string; experience?: unknown[]; education?: unknown[] };
};

const field = 'mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-neonCyan';
const label = 'block text-xs text-neutral-400';
const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function EmployerDashboardPage() {
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [organizationName, setOrganizationName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [updates, setUpdates] = useState<Record<string, string>>({});
  const [jobForm, setJobForm] = useState({
    title: '', category: 'Other', description: '', employmentType: 'full_time',
    workMode: 'onsite', location: '', countryCode: 'KE', salaryMin: '',
    salaryMax: '', salaryCurrency: 'KES', salaryPeriod: 'monthly', expiresAt: '',
  });

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/employer/profile', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Sign in to open the employer portal.');
      setProfile(data.profile ?? null);
      if (data.profile) {
        setOrganizationName(data.profile.organization_name || '');
        setWebsiteUrl(data.profile.website_url || '');
        setContactEmail(data.profile.contact_email || '');
      }
      if (data.profile?.verification_status === 'verified') {
        const [jobsResponse, applicationsResponse] = await Promise.all([
          fetch('/api/employer/jobs', { cache: 'no-store' }),
          fetch('/api/employer/applications', { cache: 'no-store' }),
        ]);
        const jobsData = await jobsResponse.json().catch(() => ({}));
        const applicationsData = await applicationsResponse.json().catch(() => ({}));
        if (!jobsResponse.ok) throw new Error(jobsData.error || 'Could not load employer listings.');
        if (!applicationsResponse.ok) throw new Error(applicationsData.error || 'Could not load applicants.');
        setJobs(Array.isArray(jobsData.jobs) ? jobsData.jobs : []);
        setApplications(Array.isArray(applicationsData.applications) ? applicationsData.applications : []);
      } else {
        setJobs([]);
        setApplications([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Employer portal could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function saveEmployer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/employer/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationName, websiteUrl, contactEmail }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Employer profile could not be saved.');
      setProfile(data.profile ?? null);
      setMessage(data.message || 'Employer profile saved.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Employer profile could not be saved.');
    } finally { setSavingProfile(false); }
  }

  function updateJobField(name: string, value: string) {
    setJobForm((current) => ({ ...current, [name]: value }));
  }

  async function submitJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingJob(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/employer/jobs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...jobForm,
          salaryMin: jobForm.salaryMin || null,
          salaryMax: jobForm.salaryMax || null,
          expiresAt: jobForm.expiresAt || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Job could not be submitted.');
      setMessage(data.message || 'Job submitted for review.');
      setJobForm((current) => ({ ...current, title: '', description: '', salaryMin: '', salaryMax: '' }));
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Job could not be submitted.');
    } finally { setSavingJob(false); }
  }

  async function updateApplication(applicationId: string, status: string) {
    setUpdates((current) => ({ ...current, [applicationId]: 'Saving review…' }));
    setError('');
    try {
      const response = await fetch('/api/employer/applications/' + encodeURIComponent(applicationId), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note: notes[applicationId] || '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Application status could not be updated.');
      setUpdates((current) => ({ ...current, [applicationId]: data.historyRecorded === false ? 'Status saved; audit history needs review.' : 'Status updated.' }));
      await refresh();
    } catch (cause) {
      setUpdates((current) => ({ ...current, [applicationId]: cause instanceof Error ? cause.message : 'Update failed.' }));
    }
  }

  const verified = profile?.verification_status === 'verified';

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet Careers · Employer workspace</p>
            <h1 className="mt-3 text-4xl font-semibold md:text-5xl">Hire with Red Planet.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Register your organization, submit roles for review, and manage applications from one dashboard.</p>
          </div>
          <Link href="/jobs/search" className="rounded-xl border border-white/15 px-4 py-3 text-sm hover:bg-white/5">View public jobs</Link>
        </div>

        {error && <p role="alert" className="mt-6 rounded-xl border border-red-400/25 bg-red-400/5 p-4 text-sm text-red-100">{error} {error.toLowerCase().includes('sign in') && <Link href="/account?mode=signup&next=%2Femployer%2Fdashboard" className="underline">Sign in or create an account</Link>}</p>}
        {message && <p role="status" className="mt-6 rounded-xl border border-white/10 p-4 text-sm text-neutral-200">{message}</p>}
        {loading && <p className="mt-8 text-sm text-neutral-400">Loading employer workspace…</p>}

        {!loading && (
          <>
            <div className="mt-8 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Organization verification</h2>
                  <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase tracking-widest">{profile ? pretty(profile.verification_status) : 'Not registered'}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-neutral-400">New employers enter a manual review queue. Only verified organizations can submit job drafts and view candidate details. Red Planet staff approve final public publication.</p>
                <form onSubmit={saveEmployer} className="mt-5 space-y-4">
                  <label className={label}>Organization name<input required minLength={2} maxLength={160} value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} className={field} /></label>
                  <label className={label}>Company website<input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://company.example" className={field} /></label>
                  <label className={label}>Contact email<input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="careers@company.example" className={field} /></label>
                  <button disabled={savingProfile || (profile !== null && profile.verification_status !== 'pending')} className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold disabled:opacity-40">{savingProfile ? 'Saving…' : profile ? 'Update pending profile' : 'Submit organization for verification'}</button>
                </form>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-lg font-semibold">Post a role</h2>
                {!verified ? (
                  <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-5 text-sm leading-6 text-amber-100">
                    Job posting unlocks after your organization is verified. Submit the company details first; Red Planet will review the organization before you can post.
                  </div>
                ) : (
                  <form onSubmit={submitJob} className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className={label}>Job title<input required minLength={3} maxLength={180} value={jobForm.title} onChange={(e) => updateJobField('title', e.target.value)} className={field} /></label>
                    <label className={label}>Category<input value={jobForm.category} onChange={(e) => updateJobField('category', e.target.value)} className={field} /></label>
                    <label className={label}>Location<input value={jobForm.location} onChange={(e) => updateJobField('location', e.target.value)} placeholder="Nairobi, Kenya or Remote" className={field} /></label>
                    <label className={label}>Country code<input value={jobForm.countryCode} onChange={(e) => updateJobField('countryCode', e.target.value)} maxLength={2} className={field} /></label>
                    <label className={label}>Employment type<select value={jobForm.employmentType} onChange={(e) => updateJobField('employmentType', e.target.value)} className={field}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="internship">Internship</option><option value="freelance">Freelance</option><option value="volunteer">Volunteer</option></select></label>
                    <label className={label}>Work arrangement<select value={jobForm.workMode} onChange={(e) => updateJobField('workMode', e.target.value)} className={field}><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label>
                    <label className={label}>Minimum salary<input type="number" min="0" value={jobForm.salaryMin} onChange={(e) => updateJobField('salaryMin', e.target.value)} className={field} /></label>
                    <label className={label}>Maximum salary<input type="number" min="0" value={jobForm.salaryMax} onChange={(e) => updateJobField('salaryMax', e.target.value)} className={field} /></label>
                    <label className={label}>Salary currency<input value={jobForm.salaryCurrency} onChange={(e) => updateJobField('salaryCurrency', e.target.value)} maxLength={3} className={field} /></label>
                    <label className={label}>Salary period<input value={jobForm.salaryPeriod} onChange={(e) => updateJobField('salaryPeriod', e.target.value)} className={field} /></label>
                    <label className={label}>Closing date<input type="date" value={jobForm.expiresAt} onChange={(e) => updateJobField('expiresAt', e.target.value)} className={field} /></label>
                    <label className="md:col-span-2 text-xs text-neutral-400">Job description<textarea required minLength={30} maxLength={20000} rows={7} value={jobForm.description} onChange={(e) => updateJobField('description', e.target.value)} className={field} /></label>
                    <div className="md:col-span-2"><button disabled={savingJob} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">{savingJob ? 'Submitting…' : 'Submit job for review'}</button><p className="mt-2 text-xs text-neutral-500">All employer posts start as drafts and are reviewed before appearing publicly.</p></div>
                  </form>
                )}
              </section>
            </div>

            {verified && (
              <>
                <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <h2 className="text-lg font-semibold">Your job listings</h2>
                  <div className="mt-4 space-y-3">
                    {jobs.map((job) => <article key={job.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
                      <div><h3 className="font-medium">{job.title}</h3><p className="mt-1 text-xs text-neutral-400">{job.location_text} · {pretty(job.employment_type)} · {pretty(job.work_mode)}</p></div>
                      <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase tracking-wider">{pretty(job.status)}</span>
                    </article>)}
                    {jobs.length === 0 && <p className="text-sm text-neutral-400">No job listings yet. Submit a role above to start your employer profile.</p>}
                  </div>
                </section>

                <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Applicant inbox</h2><span className="text-xs text-neutral-500">{applications.length} applications</span></div>
                  <div className="mt-4 space-y-4">
                    {applications.map((application) => (
                      <article key={application.id} className="rounded-xl border border-white/10 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div><h3 className="font-semibold">{application.candidate?.full_name || 'Candidate'}</h3><p className="mt-1 text-sm text-neutral-400">{application.candidate?.headline || 'Applicant'} · {application.candidate?.location_text || 'Location not provided'}</p><p className="mt-1 text-xs text-neutral-500">Applied for {application.job?.title || 'your job'} · {new Date(application.submitted_at).toLocaleDateString()}</p></div>
                          <span className="rounded-full border border-neonCyan/30 px-3 py-1 text-[10px] uppercase tracking-widest text-neonCyan">{pretty(application.status)}</span>
                        </div>
                        {application.candidate?.skills?.length ? <p className="mt-3 text-xs text-neutral-400">Skills: {application.candidate.skills.join(', ')}</p> : null}
                        {application.cover_letter && <p className="mt-4 whitespace-pre-wrap rounded-lg bg-black/20 p-4 text-sm leading-6 text-neutral-300">{application.cover_letter}</p>}
                        {application.resume_snapshot?.summary && <p className="mt-3 text-sm leading-6 text-neutral-300">CV summary: {application.resume_snapshot.summary}</p>}
                        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1.5fr_auto]">
                          <select defaultValue={application.status} onChange={(e) => setUpdates((current) => ({ ...current, [application.id + ':status']: e.target.value }))} className={field}><option value="viewed">Viewed</option><option value="shortlisted">Shortlisted</option><option value="interview">Interview</option><option value="offered">Offered</option><option value="rejected">Rejected</option></select>
                          <input value={notes[application.id] || ''} onChange={(e) => setNotes((current) => ({ ...current, [application.id]: e.target.value }))} placeholder="Optional candidate feedback" className={field} />
                          <button onClick={() => void updateApplication(application.id, updates[application.id + ':status'] || application.status)} className="rounded-xl border border-white/20 px-4 py-3 text-xs font-semibold">Save review</button>
                        </div>
                        {updates[application.id] && <p role="status" className="mt-2 text-xs text-neutral-400">{updates[application.id]}</p>}
                      </article>
                    ))}
                    {applications.length === 0 && <p className="text-sm text-neutral-400">Applications to your published listings will appear here.</p>}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
