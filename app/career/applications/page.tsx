'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type HistoryEvent = { id: string; new_status: string; created_at: string };
type Application = {
  id: string; status: string; submitted_at: string; updated_at: string;
  job: null | { id: string; title: string; company_name: string; location_text: string; work_mode: string; employment_type: string; application_url: string; source_name: string };
  history: HistoryEvent[];
};

const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const statusCopy: Record<string, string> = {
  submitted: 'Your application was submitted and is awaiting review.',
  viewed: 'The employer has viewed your application.',
  shortlisted: 'You have been shortlisted.',
  interview: 'The employer has moved your application to the interview stage.',
  offered: 'An offer has been recorded for this application.',
  rejected: 'The employer has closed this application.',
  withdrawn: 'You withdrew this application.',
};

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [message, setMessage] = useState('Loading your applications…');
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const sessionResponse = await fetch('/api/account/session', { cache: 'no-store', credentials: 'same-origin' });
      const session = await sessionResponse.json().catch(() => ({}));
      if (!session.authenticated) {
        setSignedIn(false);
        setApplications([]);
        setMessage('Sign in to view applications submitted from your Red Planet account.');
        return;
      }
      setSignedIn(true);
      const response = await fetch('/api/candidate/applications', { cache: 'no-store', credentials: 'same-origin' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not load applications.');
      setApplications(Array.isArray(data.applications) ? data.applications : []);
      setMessage('Your application history is up to date.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet Careers</p><h1 className="mt-3 text-4xl font-semibold">My applications.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Track each application from submission through employer review. Updates appear here when the employer changes the application status.</p></div>
          <button onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-3 text-xs disabled:opacity-50">{loading ? 'Refreshing…' : 'Refresh status'}</button>
        </div>

        {!signedIn && <div className="mt-8 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-100">{message} <Link href="/account?next=%2Fcareer%2Fapplications" className="ml-1 underline">Sign in</Link></div>}
        {signedIn && (
          <div className="mt-8 space-y-4">
            {applications.map((application) => {
              const events = [
                { id: 'submitted', new_status: 'submitted', created_at: application.submitted_at },
                ...(application.history || []),
              ];
              return (
                <article key={application.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h2 className="text-lg font-semibold">{application.job?.title || 'Job listing no longer available'}</h2><p className="mt-1 text-sm text-neutral-400">{application.job?.company_name || 'Employer unavailable'}</p>{application.job && <p className="mt-2 text-xs text-neutral-500">{application.job.location_text} · {pretty(application.job.work_mode)} · {pretty(application.job.employment_type)}</p>}</div>
                    <span className="rounded-full border border-neonCyan/30 px-3 py-1 text-[10px] uppercase tracking-widest text-neonCyan">{pretty(application.status)}</span>
                  </div>
                  <p className="mt-4 text-sm text-neutral-300">{statusCopy[application.status] || 'Your application status has been updated.'}</p>
                  <div className="mt-5 border-l border-white/15 pl-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Application timeline</h3>
                    <ol className="mt-3 space-y-3">
                      {events.map((event) => (
                        <li key={event.id} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-neonCyan" />
                          <p className="text-xs font-medium text-white">{pretty(event.new_status)}</p>
                          <p className="mt-1 text-[11px] text-neutral-500">{dateLabel(event.created_at)}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-4 text-xs">
                    {application.job && <Link href={`/jobs/${application.job.id}`} className="text-neonCyan underline">View job details</Link>}
                    <Link href="/career/profile" className="text-neutral-400 underline">Update my CV</Link>
                  </div>
                </article>
              );
            })}
            {applications.length === 0 && <div className="rounded-2xl border border-white/10 p-8 text-sm text-neutral-400">You have not submitted any applications yet. <Link href="/jobs/search" className="ml-1 text-neonCyan underline">Browse opportunities</Link>.</div>}
          </div>
        )}
        {signedIn && <p role="status" className="mt-5 text-xs text-neutral-500">{message}</p>}
      </section>
    </main>
  );
}
