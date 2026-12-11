'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function ApplyForJobPage() {
  const params = useParams<{ jobId: string }>();
  const [coverLetter, setCoverLetter] = useState('');
  const [status, setStatus] = useState('Checking your Red Planet account…');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [needsCv, setNeedsCv] = useState(false);

  useEffect(() => {
    let active = true;
    const returnPath = `/jobs/${params.jobId}/apply`;
    fetch('/api/account/session', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        const session = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(session.error || 'Could not verify your sign-in.');
        if (!active) return;
        if (!session.authenticated) {
          setStatus('Sign in or create a free Red Planet account to continue. Redirecting…');
          window.location.replace('/account?mode=signup&next=' + encodeURIComponent(returnPath));
          return;
        }
        setReady(true);
        setStatus('');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatus(error instanceof Error ? error.message : 'Could not verify your account.');
      });
    return () => { active = false; };
  }, [params.jobId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setStatus('');
    setNeedsCv(false);
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(params.jobId)}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ coverLetter }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409 && /CV|candidate profile/i.test(String(data.error || ''))) setNeedsCv(true);
        throw new Error(data.error || 'Application could not be submitted.');
      }
      setSubmitted(true);
      setStatus('Your application has been saved to your Red Planet account.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Application could not be submitted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-14 text-white">
      <section className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-8">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Careers</p>
        <h1 className="mt-3 text-3xl font-semibold">Submit your application</h1>
        <p className="mt-3 text-sm leading-6 text-neutral-400">Your saved primary CV is attached as a snapshot, so the employer sees the version you submitted. Your CV and application history remain private to your account until you apply.</p>
        {submitted ? (
          <div className="mt-7 rounded-xl border border-neonCyan/20 bg-neonCyan/5 p-5">
            <p className="text-sm font-semibold text-neonCyan">Application received</p>
            <p className="mt-2 text-sm text-neutral-300">{status}</p>
            <Link href="/career/applications" className="mt-5 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Track my application</Link>
          </div>
        ) : (
          <>
            {!ready && <p role="status" className="mt-6 text-sm text-neutral-400">{status}</p>}
            {ready && (
              <form onSubmit={submit} className="mt-7 space-y-4">
                <label className="block text-xs text-neutral-400">
                  Cover letter (optional)
                  <textarea value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} maxLength={5000} rows={8} placeholder="Tell the employer why you are a good fit." className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
                </label>
                <button disabled={busy} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy ? 'Submitting…' : 'Submit application'}</button>
                <p role="status" className="text-sm text-neutral-300">{status}</p>
                {needsCv && <Link href="/career/profile" className="inline-block text-sm text-neonCyan underline">Create or update your CV before applying</Link>}
              </form>
            )}
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-4 text-xs">
          <Link href="/career/profile" className="text-neonCyan underline">My CV</Link>
          <Link href="/career/applications" className="text-neonCyan underline">My applications</Link>
          <Link href="/jobs/search" className="text-neutral-400 underline">Back to jobs</Link>
        </div>
      </section>
    </main>
  );
}
