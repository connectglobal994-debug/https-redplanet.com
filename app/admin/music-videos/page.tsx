'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Video = {
  id: string; title: string; description: string | null; status: string; visibility: string;
  preview_url: string | null; reviewer_notes: string | null; created_at: string;
  mime_type?: string | null; delivery_object_path?: string | null; published_at?: string | null;
  rp_music_accounts?: { artist_name?: string; handle?: string } | null;
};

const panel = 'rounded-2xl border border-white/10 bg-white/[0.03] p-5';

export default function MusicVideoReviewPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [publishVisibility, setPublishVisibility] = useState<Record<string,'public'|'unlisted'>>({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/music-videos', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not load the video review queue.');
      setVideos(Array.isArray(data.videos) ? data.videos : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Video review queue unavailable.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function decide(videoId: string, decision: 'approved'|'needs_changes'|'rejected') {
    setBusy(videoId); setError(''); setStatus('');
    try {
      const response = await fetch('/api/admin/music-videos', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, decision, reviewerNotes: notes[videoId] || '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Video review decision failed.');
      setStatus(data.message || 'Video review decision recorded.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Video review failed.');
    } finally { setBusy(''); }
  }

  async function publish(videoId: string) {
    setBusy(videoId); setError(''); setStatus('');
    try {
      const response = await fetch('/api/admin/music-videos/publish', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({videoId,visibility:publishVisibility[videoId] || 'public'}),
      });
      const data = await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(data.error || 'Music video publication failed.');
      setStatus(data.message || 'Video published on Red Planet.');
      await load();
    } catch(cause) {
      setError(cause instanceof Error ? cause.message : 'Video publication failed.');
    } finally { setBusy(''); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music · Video desk</p><h1 className="mt-2 text-3xl font-black uppercase sm:text-5xl">Video review</h1><p className="mt-3 text-sm text-neutral-400">Review private music videos before a separate publishing action.</p></div>
          <Link href="/admin/music-projects" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Release review</Link>
        </header>
        {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {status && <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm text-emerald-200">{status}</p>}
        {loading && <section className={panel + ' text-sm text-neutral-400'}>Loading video submissions…</section>}
        {!loading && videos.length === 0 && !error && <section className={panel + ' text-sm text-neutral-400'}>No music videos are awaiting review.</section>}
        {videos.map((video) => (
          <article key={video.id} className={panel + ' space-y-4'}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{video.title}</h2><p className="mt-1 text-xs text-neutral-400">{video.rp_music_accounts?.artist_name || 'Artist'} · @{video.rp_music_accounts?.handle || 'unknown'}</p><p className="mt-1 text-[10px] uppercase text-neutral-500">{video.status} · {video.visibility}</p></div></div>
            {video.description && <p className="text-sm text-neutral-300">{video.description}</p>}
            {video.preview_url ? <video controls preload="metadata" src={video.preview_url} className="max-h-[520px] w-full rounded-xl bg-black" /> : <p className="text-xs text-amber-300">Private video preview unavailable.</p>}
            <label className="block text-xs text-neutral-400">Reviewer notes<textarea rows={3} maxLength={3000} value={notes[video.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [video.id]: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" /></label>
            {video.status === 'approved' ? (
              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-neonCyan/20 bg-neonCyan/5 p-3">
                <label className="text-xs text-neutral-400">Red Planet visibility
                  <select value={publishVisibility[video.id] || 'public'} onChange={(event) => setPublishVisibility((current) => ({...current,[video.id]:event.target.value as 'public'|'unlisted'}))} className="mt-2 block rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white">
                    <option value="public">Public — list in Music Videos</option>
                    <option value="unlisted">Unlisted — share direct link only</option>
                  </select>
                </label>
                <button disabled={busy === video.id} onClick={() => void publish(video.id)} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">{busy === video.id ? 'Publishing…' : 'Publish to Red Planet'}</button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button disabled={busy === video.id} onClick={() => void decide(video.id,'approved')} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Approve video</button>
                <button disabled={busy === video.id} onClick={() => void decide(video.id,'needs_changes')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Request changes</button>
                <button disabled={busy === video.id} onClick={() => void decide(video.id,'rejected')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Reject</button>
              </div>
            )}
            <p className="text-[11px] text-neutral-500">YouTube upload is not connected; publishing here adds the reviewed video to Red Planet only.</p>
          </article>
        ))}
      </div>
    </main>
  );
}
