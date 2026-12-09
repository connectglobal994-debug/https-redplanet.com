'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type ReviewTrack = { id: string; title: string; track_number: number; duration_seconds: number | null; isrc: string | null; preview_url: string | null };
type ReviewProject = {
  id: string; title: string; project_type: string; status: string; genre: string | null;
  description: string | null; submitted_at: string | null; reviewer_notes: string | null;
  rp_music_accounts?: { artist_name?: string; handle?: string; user_id?: string } | null;
  rp_music_project_tracks?: ReviewTrack[];
};

const panel = 'rounded-2xl border border-white/10 bg-white/[0.03] p-5';

export default function MusicProjectsReviewPage() {
  const [projects, setProjects] = useState<ReviewProject[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/music-projects', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not load the Music review queue.');
      setProjects(Array.isArray(data.projects) ? data.projects : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Music review queue unavailable.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function publish(projectId: string) {
    setBusyId(projectId); setError(''); setStatus('');
    try {
      const response = await fetch('/api/admin/music-projects/publish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Release publishing failed.');
      setStatus(data.message || 'Release published to Red Planet Music.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Release publishing failed.');
    } finally { setBusyId(''); }
  }

  async function decide(projectId: string, decision: 'approved'|'needs_changes'|'rejected'|'in_review') {
    setBusyId(projectId); setError(''); setStatus('');
    try {
      const response = await fetch('/api/admin/music-projects', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, decision, reviewerNotes: notes[projectId] || '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Review decision could not be saved.');
      setStatus(data.message || 'Review decision saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Review failed.');
    } finally { setBusyId(''); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music · Operations</p>
            <h1 className="mt-2 text-3xl font-black uppercase sm:text-5xl">Release review desk</h1>
            <p className="mt-3 max-w-2xl text-sm text-neutral-400">Review multi-track singles, EPs and albums submitted by Music ID members. Approved projects still require a separate staff publishing step.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void load()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">{loading ? 'Refreshing…' : 'Refresh queue'}</button>
            <Link href="/admin-music.html" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Legacy single submissions</Link>
            <Link href="/admin/music-videos" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Video review</Link>
          </div>
        </header>
        {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {status && <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm text-emerald-200">{status}</p>}
        {loading && <section className={panel + ' text-sm text-neutral-400'}>Loading submitted releases…</section>}
        {!loading && projects.length === 0 && !error && <section className={panel + ' text-sm text-neutral-400'}>No multi-track release projects are awaiting review.</section>}
        {projects.map((project) => (
          <article key={project.id} className={panel + ' space-y-4'}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-marsRed">{project.project_type} · {project.status.replaceAll('_',' ')}</p>
                <h2 className="mt-1 text-xl font-bold">{project.title}</h2>
                <p className="mt-1 text-xs text-neutral-400">{project.rp_music_accounts?.artist_name || 'Artist'} · @{project.rp_music_accounts?.handle || 'unknown'}</p>
                <p className="mt-1 text-xs text-neutral-500">Submitted: {project.submitted_at ? new Date(project.submitted_at).toLocaleString() : 'Date not available'} · {project.genre || 'Genre not specified'}</p>
              </div>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase text-neutral-300">{project.rp_music_project_tracks?.length || 0} tracks</span>
            </div>
            {project.description && <p className="text-sm text-neutral-300">{project.description}</p>}
            <div className="space-y-3">
              {(project.rp_music_project_tracks || []).map((track) => (
                <div key={track.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold">{String(track.track_number).padStart(2,'0')} · {track.title}</div>
                    <div className="text-[10px] text-neutral-500">{track.isrc ? 'ISRC ' + track.isrc : 'ISRC missing'}</div>
                  </div>
                  {track.preview_url ? <audio controls preload="none" src={track.preview_url} className="mt-2 w-full" aria-label={'Preview ' + track.title} /> : <p className="mt-2 text-xs text-amber-300">Private master preview unavailable.</p>}
                </div>
              ))}
            </div>
            {project.reviewer_notes && <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">Previous notes: {project.reviewer_notes}</p>}
            <label className="block text-xs text-neutral-400">Reviewer notes
              <textarea rows={3} maxLength={3000} value={notes[project.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [project.id]: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
            </label>
            <div className="flex flex-wrap gap-2">
              {project.status === 'approved' ? (
                <button disabled={busyId === project.id} onClick={() => void publish(project.id)} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Publish to Red Planet Music</button>
              ) : (
                <>
                  <button disabled={busyId === project.id} onClick={() => void decide(project.id,'approved')} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Approve</button>
                  <button disabled={busyId === project.id} onClick={() => void decide(project.id,'needs_changes')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Request changes</button>
                  <button disabled={busyId === project.id} onClick={() => void decide(project.id,'rejected')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Reject</button>
                </>
              )}
            </div>
            <p className="text-[11px] text-neutral-500">Publishing copies reviewed audio masters into Red Planet’s streaming delivery bucket and activates the catalogue records. It does not deliver to Spotify, Apple or YouTube Music.</p>
          </article>
        ))}
      </div>
    </main>
  );
}
