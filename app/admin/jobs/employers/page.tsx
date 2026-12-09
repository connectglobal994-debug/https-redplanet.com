'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Employer = {
  id: string; organization_name: string; website_url: string | null; contact_email: string | null;
  verification_status: string; created_at: string;
};

export default function EmployerReviewPage() {
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [message, setMessage] = useState('Loading employer requests…');
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/employers', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Employer review access is unavailable.');
      setEmployers(Array.isArray(data.employers) ? data.employers : []);
      setMessage('Employer verification queue is up to date.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load employers.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function decide(employerId: string, decision: 'verified' | 'rejected') {
    setBusy(employerId); setMessage('');
    try {
      const response = await fetch('/api/admin/employers', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employerId, decision }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Decision could not be saved.');
      setMessage(`Employer marked ${decision}.`);
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Decision could not be saved.');
    } finally { setBusy(null); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-5xl">
        <Link href="/admin/jobs" className="text-xs text-neonCyan hover:underline">← Job administration</Link>
        <p className="mt-6 text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Careers · Staff review</p>
        <h1 className="mt-3 text-4xl font-semibold">Employer verification.</h1>
        <p className="mt-3 text-sm leading-6 text-neutral-400">Verify organizations before they can post roles or access applicant details. Verification never auto-publishes a job listing.</p>
        <p role="status" className="mt-6 rounded-xl border border-white/10 p-4 text-sm text-neutral-300">{message}</p>
        <div className="mt-6 space-y-3">
          {employers.map((employer) => (
            <article key={employer.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-lg font-semibold">{employer.organization_name}</h2><p className="mt-1 text-sm text-neutral-400">{employer.contact_email || 'No contact email supplied'}</p>{employer.website_url && <a href={employer.website_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-neonCyan underline">{employer.website_url}</a>}</div>
                <span className="rounded-full border border-white/20 px-3 py-1 text-[10px] uppercase tracking-widest">{employer.verification_status}</span>
              </div>
              {employer.verification_status === 'pending' && <div className="mt-5 flex flex-wrap gap-3"><button disabled={busy === employer.id} onClick={() => void decide(employer.id, 'verified')} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-semibold disabled:opacity-50">Verify organization</button><button disabled={busy === employer.id} onClick={() => void decide(employer.id, 'rejected')} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs disabled:opacity-50">Reject request</button></div>}
            </article>
          ))}
          {employers.length === 0 && <p className="rounded-2xl border border-white/10 p-8 text-sm text-neutral-400">No employer requests have been submitted.</p>}
        </div>
      </section>
    </main>
  );
}
