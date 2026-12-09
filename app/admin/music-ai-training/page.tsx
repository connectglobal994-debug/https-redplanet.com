'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type ReviewAsset = {
  id: string;
  title: string;
  asset_type: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  description: string | null;
  usage_scope: string;
  rights_confirmed: boolean;
  training_consent: boolean;
  status: string;
  provider_sync_status: string;
  review_notes: string | null;
  preview_url: string | null;
  created_at: string;
  rp_music_accounts?: { artist_name?: string; handle?: string } | null;
};

const panel = 'rounded-2xl border border-white/10 bg-white/[0.03] p-5';

export default function MusicAiTrainingReviewPage() {
  const [assets, setAssets] = useState<ReviewAsset[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/music-ai-training-assets', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not load AI Music training candidates.');
      setAssets(Array.isArray(data.assets) ? data.assets : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'AI Music training review is unavailable.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function decide(assetId: string, decision: 'approve' | 'needs_changes' | 'reject') {
    setBusy(assetId); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/music-ai-training-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId, decision, reviewNotes: notes[assetId] || '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'AI reference review decision failed.');
      setMessage(data.message || 'Reference review saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Review decision failed.');
    } finally { setBusy(''); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music · AI governance</p>
            <h1 className="mt-2 text-3xl font-black uppercase sm:text-5xl">AI reference review</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">Review rights-cleared reference files submitted for potential shared Music AI use. Approval places the file in the shared reference library only; it does not train or fine-tune a model.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void load()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">{loading ? 'Refreshing…' : 'Refresh queue'}</button>
            <Link href="/music/ai-studio" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">AI Studio</Link>
          </div>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm text-emerald-200">{message}</p>}
        {loading && <section className={panel + ' text-sm text-neutral-400'}>Loading submitted reference candidates…</section>}
        {!loading && assets.length === 0 && !error && <section className={panel + ' text-sm text-neutral-400'}>No AI Music references are awaiting review.</section>}

        {assets.map((asset) => (
          <article key={asset.id} className={panel + ' space-y-4'}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-marsRed">{asset.asset_type.replaceAll('_', ' ')} · {asset.status.replaceAll('_', ' ')}</p>
                <h2 className="mt-1 text-xl font-bold">{asset.title}</h2>
                <p className="mt-1 text-xs text-neutral-400">{asset.rp_music_accounts?.artist_name || 'Artist'} · @{asset.rp_music_accounts?.handle || 'unknown'}</p>
                <p className="mt-1 text-[10px] text-neutral-500">{asset.file_name} · {(asset.file_size_bytes / 1024 / 1024).toFixed(1)} MB · {asset.mime_type}</p>
              </div>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase text-neutral-300">Training consent {asset.training_consent ? 'confirmed' : 'missing'}</span>
            </div>
            {asset.description && <p className="text-sm text-neutral-300">{asset.description}</p>}
            {asset.preview_url && asset.mime_type.startsWith('audio/') && <audio controls preload="none" src={asset.preview_url} className="w-full" />}
            {asset.preview_url && asset.mime_type === 'application/pdf' && <a href={asset.preview_url} target="_blank" rel="noreferrer" className="text-xs text-neonCyan underline">Open private PDF preview</a>}
            <p className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs text-neutral-300">Rights confirmed: {asset.rights_confirmed ? 'Yes' : 'No'} · Requested scope: {asset.usage_scope.replaceAll('_', ' ')} · Provider sync: {asset.provider_sync_status.replaceAll('_', ' ')}</p>
            {asset.review_notes && <p className="text-xs text-amber-200">Previous review: {asset.review_notes}</p>}
            <label className="block text-xs text-neutral-400">Review notes
              <textarea rows={3} maxLength={3000} value={notes[asset.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [asset.id]: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy === asset.id || !asset.rights_confirmed || !asset.training_consent} onClick={() => void decide(asset.id, 'approve')} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-40">Approve shared reference</button>
              <button disabled={busy === asset.id} onClick={() => void decide(asset.id, 'needs_changes')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Request changes</button>
              <button disabled={busy === asset.id} onClick={() => void decide(asset.id, 'reject')} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase disabled:opacity-50">Reject</button>
            </div>
          </article>
        ))}

        <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-6 text-neutral-300">
          <strong className="text-white">Model training remains disconnected.</strong> An approved shared reference is available to future authorized Music AI workflows, but no provider training or fine-tuning runs until an approved provider, credentials, data-ingestion route and retention terms have been configured.
        </section>
      </div>
    </main>
  );
}
