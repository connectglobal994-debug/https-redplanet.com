'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type Application = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

const statusLabel: Record<string, string> = {
  pending: 'Awaiting review',
  active: 'Approved',
  suspended: 'Suspended',
  closed: 'Closed',
};

export default function StudioApplicationPage() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [applications, setApplications] = useState<Application[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const sessionResponse = await fetch('/api/account/session', { cache: 'no-store' });
        const session = await sessionResponse.json();
        if (!active) return;
        if (session.authenticated !== true) {
          setAuthenticated(false);
          return;
        }
        setAuthenticated(true);
        const response = await fetch('/api/studio/applications', { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Your applications could not be loaded.');
        if (active) setApplications(Array.isArray(data.applications) ? data.applications : []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Studio service is unavailable.');
      } finally {
        if (active) setChecking(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authenticated || busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch('/api/studio/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, websiteUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Your application could not be submitted.');
      if (data.application) setApplications((current) => [data.application as Application, ...current]);
      setName('');
      setDescription('');
      setWebsiteUrl('');
      setSuccess(data.message || 'Your studio application has been submitted.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Studio service is unavailable.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-14 text-white">
      <section className="mx-auto max-w-4xl">
        <Link href="/studio" className="text-sm text-neonCyan hover:text-white">← Back to Studio</Link>
        <p className="mt-8 text-xs uppercase tracking-[0.28em] text-neonCyan">Red Planet · Studio Network</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">Apply to operate a studio.</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-neutral-300">
          Register your creative, recording, production or media studio with Red Planet.
          Applications are private until reviewed by the platform team.
        </p>

        {checking ? (
          <p className="mt-10 text-sm text-neutral-400">Checking your account…</p>
        ) : !authenticated ? (
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <h2 className="text-xl font-semibold">Sign in to apply</h2>
            <p className="mt-2 text-sm text-neutral-400">A Red Planet member account is required so the application can be linked to its owner.</p>
            <Link href="/account" className="mt-5 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold text-white">Sign in or create an account</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
            <form onSubmit={submit} className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-semibold">Studio application</h2>
              <label className="block text-sm text-neutral-300">
                Studio name
                <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-white" placeholder="Your studio or production company" />
              </label>
              <label className="block text-sm text-neutral-300">
                Website (optional)
                <input type="url" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-white" placeholder="https://example.com" />
              </label>
              <label className="block text-sm text-neutral-300">
                Tell us about your studio
                <textarea required minLength={30} maxLength={3000} rows={7} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-white" placeholder="Describe your services, equipment, team, location and the work you produce." />
              </label>
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              {success && <p role="status" className="text-sm text-emerald-300">{success}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                {busy ? 'Submitting application…' : 'Submit studio application'}
              </button>
              <p className="text-xs leading-5 text-neutral-500">Your application starts as pending. Only an authorized Red Planet administrator can approve it.</p>
            </form>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-lg font-semibold">Your applications</h2>
                {applications.length === 0 ? (
                  <p className="mt-3 text-sm text-neutral-400">You have not submitted a studio application yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {applications.map((application) => (
                      <article key={application.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-semibold">{application.name}</h3>
                          <span className="rounded-full border border-amber-400/30 px-2 py-1 text-[10px] text-amber-200">{statusLabel[application.status] || application.status}</span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-neutral-400">{application.description}</p>
                        <p className="mt-3 text-[10px] text-neutral-500">Submitted {new Date(application.created_at).toLocaleDateString()}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-lg font-semibold">What happens next?</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-400">
                  <li>Your application is saved privately.</li>
                  <li>The Red Planet team reviews your information.</li>
                  <li>Approved studios can be activated in the studio network.</li>
                </ol>
              </div>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
