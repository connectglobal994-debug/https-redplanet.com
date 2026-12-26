'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import type { Track } from '@/lib/tracks';

export default function ListenPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const { currentTrack, isPlaying, playTrack, togglePlay, setPlaylist } = usePlayer();

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/tracks?limit=200', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Catalogue unavailable');
        const data = await response.json();
        const list = Array.isArray(data.tracks) ? data.tracks as Track[] : [];
        if (controller.signal.aborted) return;
        setTracks(list);
        setPlaylist(list);
        setStatus('ready');
      }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [setPlaylist]);

  const search = query.trim().toLowerCase();
  const shown = tracks.filter(track => [track.title, track.artist, track.album, track.genre].some(value => value?.toLowerCase().includes(search)));
  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 pb-32 text-white sm:px-8">
      <section className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[.23em] text-marsRed-bright">Red Planet Music</p>
        <h1 className="mt-3 text-5xl font-bold tracking-tight sm:text-7xl">Planet sounds.</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-neutral-400">Discover approved Red Planet releases. Pick a track to listen in the shared music player.</p>
        <Link href="/music" className="mt-5 inline-block text-sm font-semibold text-neonCyan">Explore the music studio →</Link>
        <label className="mt-9 block max-w-xl text-sm text-neutral-300">Find music
          <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Track, artist, album or genre" className="mt-2 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-white focus:border-neonCyan" />
        </label>
        <div className="mt-8 flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="text-xl font-semibold">Released tracks</h2><span className="text-xs text-neutral-400">{status === 'ready' ? shown.length + ' tracks' : ''}</span>
        </div>
        {status === 'loading' && <p role="status" className="py-8 text-neutral-400">Loading music…</p>}
        {status === 'error' && <p role="alert" className="py-8 text-amber-200">The catalogue is temporarily unavailable. Please try again later.</p>}
        {status === 'ready' && shown.length === 0 && <p className="py-8 text-neutral-400">{search ? 'No tracks match this search.' : 'No approved releases are currently available.'}</p>}
        <div className="divide-y divide-white/10">
          {shown.map(track => (
            <article key={track.id} className="flex items-center gap-3 py-4 sm:gap-5">
              <button type="button" disabled={!track.audioUrl} onClick={() => currentTrack?.id === track.id ? togglePlay() : playTrack(track)} aria-label={currentTrack?.id === track.id && isPlaying ? 'Pause ' + track.title : 'Play ' + track.title} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-marsRed text-white disabled:opacity-40">{currentTrack?.id === track.id && isPlaying ? 'Ⅱ' : '▶'}</button>
              <div className="min-w-0 flex-1"><h3 className="truncate font-semibold">{track.title}</h3><p className="truncate text-xs text-neutral-400">{track.artist || 'Red Planet'}{track.album ? ' · ' + track.album : ''}</p></div>
              <span className="text-xs tabular-nums text-neutral-400">{track.audioUrl ? track.duration : 'Unavailable'}</span>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
