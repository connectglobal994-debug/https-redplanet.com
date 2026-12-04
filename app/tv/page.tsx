// app/tv/page.tsx
//
// Enterprise-Grade Red Planet RedPlanet.tv Quantum Visualizer & Broadcast Network
// Red Planet portal TV player and editorial feed.
// Uses published TV channels/articles and the same approved Music catalogue as /music.
// Community chat remains visibly disabled until its own authenticated moderation backend exists.

'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Track } from '@/lib/tracks';
import { usePlayer } from '@/context/PlayerContext';
import RNNBroadcastHeader from '@/components/tv/RNNBroadcastHeader';
import RNNLiveCRT from '@/components/tv/RNNLiveCRT';

interface BroadcastProgram {
  id: string;
  title: string;
  description: string | null;
  programType: string;
  publishedAt: string | null;
  scheduledAt: string | null;
  mediaUrl: string | null;
  posterUrl: string | null;
}

interface BroadcastChannel {
  id: string;
  title: string;
  subtitle: string;
  description: string | null;
  category: string;
  channelType: 'on_demand' | 'scheduled' | 'live';
  videoUrl: string | null;
  playbackType?: 'hls' | 'file';
  liveStatus?: string;
  liveTestMode?: boolean | null;
  posterUrl: string | null;
  currentProgram: BroadcastProgram | null;
  programs: BroadcastProgram[];
}

interface TVArticle {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  source: string | null;
  sourceUrl: string | null;
  publishedAt: string | null;
}

type HlsInstance = {
  loadSource(source: string): void;
  attachMedia(media: HTMLVideoElement): void;
  destroy(): void;
};

type HlsConstructor = {
  new(): HlsInstance;
  isSupported(): boolean;
};

declare global {
  interface Window {
    Hls?: HlsConstructor;
  }
}

function LiveVideoPlayer({ url, poster }: { url: string; poster: string | null }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playerError, setPlayerError] = useState('');

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    let hls: HlsInstance | null = null;
    let cancelled = false;
    let script: HTMLScriptElement | null = null;
    const isHls = /\.m3u8(?:$|\?)/i.test(url);

    const startPlayback = () => {
      if (cancelled || !videoRef.current) return;
      const Hls = window.Hls;
      if (isHls && Hls?.isSupported()) {
        hls = new Hls();
        hls.loadSource(url);
        hls.attachMedia(videoRef.current);
      } else {
        videoRef.current.src = url;
        videoRef.current.load();
      }
    };

    setPlayerError('');
    if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
      startPlayback();
    } else if (window.Hls) {
      startPlayback();
    } else {
      script = document.querySelector('script[data-redplanet-hls]') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js';
        script.async = true;
        script.dataset.redplanetHls = 'true';
        document.head.appendChild(script);
      }
      const currentScript = script;
      const onLoad = () => startPlayback();
      const onError = () => { if (!cancelled) setPlayerError('The live player could not load. Please refresh and try again.'); };
      currentScript.addEventListener('load', onLoad, { once: true });
      currentScript.addEventListener('error', onError, { once: true });
      // The script might have finished loading between the initial check and listener registration.
      if (window.Hls) startPlayback();
    }

    return () => {
      cancelled = true;
      hls?.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [url]);

  return (
    <div className="relative h-full w-full bg-black">
      <video
        ref={videoRef}
        poster={poster ?? undefined}
        autoPlay
        muted
        playsInline
        controls
        className="h-full w-full object-contain"
      />
      {playerError ? (
        <div role="status" className="absolute inset-x-4 bottom-4 rounded-xl border border-red-400/30 bg-black/85 p-3 text-xs text-red-100">
          {playerError}
        </div>
      ) : null}
    </div>
  );
}


const DEFAULT_CHANNEL: BroadcastChannel = {
  id: 'no-channel',
  title: 'No published channel available',
  subtitle: 'The TV catalogue is connected. A producer must publish a channel to start broadcasting.',
  description: null,
  category: 'general',
  channelType: 'on_demand',
  videoUrl: null,
  posterUrl: null,
  currentProgram: null,
  programs: [],
};

export default function RedPlanetTVPage() {
  const { currentTrack, isPlaying, playTrack, setPlaylist } = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [mounted, setMounted] = useState(false);
  
  const [channels, setChannels] = useState<BroadcastChannel[]>([]);
  const [articles, setArticles] = useState<TVArticle[]>([]);
  const [tvStatus, setTVStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [activeChannel, setActiveChannel] = useState<BroadcastChannel>(DEFAULT_CHANNEL);
  const [showLyricsModal, setShowLyricsModal] = useState(false);
  const chatMessages: { user: string; text: string }[] = [];
  const scheduledPrograms = channels
    .flatMap((channel) => channel.programs.map((program) => ({ ...program, channelTitle: channel.title })))
    .filter((program) => Boolean(program.scheduledAt))
    .sort((a, b) => new Date(a.scheduledAt ?? 0).getTime() - new Date(b.scheduledAt ?? 0).getTime());

  useEffect(() => {
    setMounted(true);
    fetch('/api/tracks', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Published music catalogue unavailable.');
        const publishedTracks = Array.isArray(data.tracks) ? data.tracks as Track[] : [];
        setTracks(publishedTracks);
        setPlaylist(publishedTracks);
      })
      .catch(() => {
        setTracks([]);
        setPlaylist([]);
      });

    fetch('/api/tv', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'TV catalogue is unavailable.');
        const publishedChannels = Array.isArray(data.channels) ? data.channels as BroadcastChannel[] : [];
        setChannels(publishedChannels);
        setArticles(Array.isArray(data.articles) ? data.articles as TVArticle[] : []);
        setActiveChannel(publishedChannels[0] ?? DEFAULT_CHANNEL);
        setTVStatus('ready');
      })
      .catch(() => {
        setChannels([]);
        setArticles([]);
        setActiveChannel(DEFAULT_CHANNEL);
        setTVStatus('unavailable');
      });
  }, [setPlaylist]);

  if (!mounted) {
    return <main className="flex-1 bg-deepSpace min-h-screen" />;
  }

  return (
    <main className="flex-1 flex flex-col min-h-screen bg-deepSpace text-text-primary pb-32 font-mono">
      
      <RNNBroadcastHeader />

      <div className="mx-auto w-full max-w-7xl px-6 pt-6">
        <RNNLiveCRT articles={articles} status={tvStatus} />
      </div>

      <div className="flex-1 flex flex-col max-w-7xl mx-auto w-full px-6 py-6 space-y-6">

        {/* Main Video Theater & Chat Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left / Main Screen: Video Stream & Telemetry */}
          <div className="lg:col-span-2 space-y-4">
            <div className="relative aspect-video rounded-3xl overflow-hidden bg-black border border-white/20 shadow-2xl group flex items-center justify-center">
              {activeChannel.videoUrl ? (
                <LiveVideoPlayer
                  url={activeChannel.videoUrl}
                  poster={activeChannel.posterUrl}
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-obsidian via-deepSpace to-marsRed/20 flex flex-col items-center justify-center space-y-3">
                  <span className="text-4xl">🛰️</span>
                  <span className="text-xs uppercase tracking-widest text-neutral-400">Waiting for an approved video stream...</span>
                </div>
              )}

              {/* HUD Telemetry Overlay */}
              <div className="absolute top-4 left-4 right-4 flex justify-between items-center pointer-events-none">
                <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[10px] text-neonCyan flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${activeChannel.videoUrl ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-500'}`} />
                  {activeChannel.liveStatus === 'active' ? 'LIVE NOW' : activeChannel.channelType.replace('_', ' ').toUpperCase()}
                </div>
                <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[10px] text-white">
                  {activeChannel.category.toUpperCase()}
                </div>
              </div>

              {/* Bottom Video Controls */}
              <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center bg-black/60 backdrop-blur-md p-3 rounded-2xl border border-white/10 opacity-90">
                <div>
                  <div className="text-xs font-bold text-white uppercase font-sans">{activeChannel.title}</div>
                  <div className="text-[10px] text-neutral-400">{activeChannel.subtitle}</div>
                </div>
                <div className="px-3 py-1.5 rounded-xl text-[10px] uppercase font-bold border border-white/15 text-neutral-300">
                  {activeChannel.videoUrl ? 'Media source ready' : 'No media source'}
                </div>
              </div>
            </div>

            {/* Channel Selector Tray */}
            <div id="channels" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {channels.length === 0 ? (
                <div className="sm:col-span-2 lg:col-span-4 rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-neutral-400">
                  {tvStatus === 'loading'
                    ? 'Connecting to the Red Planet TV catalogue…'
                    : tvStatus === 'unavailable'
                      ? 'TV catalogue unavailable. The server connection needs attention.'
                      : 'No published TV channels yet. A TV producer must publish a channel and programme.'}
                </div>
              ) : channels.map((channel) => {
                const isActive = activeChannel.id === channel.id;
                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => setActiveChannel(channel)}
                    className={`p-4 rounded-2xl border transition-all text-left flex flex-col justify-between gap-2 ${
                      isActive
                        ? 'bg-marsRed/20 border-marsRed shadow-mars text-white'
                        : 'glass-panel bg-obsidian/80 border-white/10 hover:border-white/30 text-neutral-400'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] uppercase">
                      <span className="text-neonCyan font-bold">{channel.channelType.replace('_', ' ').toUpperCase()}</span>
                      <span className="text-[9px] text-emerald-400 font-bold">{channel.category}</span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white uppercase truncate font-sans">{channel.title}</div>
                      <div className="text-[10px] text-neutral-300 truncate mt-0.5">{channel.currentProgram?.title ?? 'No published programme'}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Live Syndicate Chat & Neural Feed */}
          <div className="glass-panel rounded-3xl border border-white/15 p-5 flex flex-col justify-between h-[500px] lg:h-auto bg-obsidian/80">
            <div className="space-y-3 pb-3 border-b border-white/10">
              <div className="flex justify-between items-center">
                <span className="text-xs uppercase font-bold text-marsRed">💬 Syndicate Broadcast Chat</span>
                <span className="text-[10px] text-amber-300 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  Chat not connected
                </span>
              </div>
              <p className="text-[10px] text-neutral-400">Encrypted transmission channel for syndicate members, founders, and visitors.</p>
            </div>

            {/* Chat Messages Log */}
            <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Audience chat has no live backend connection yet. Messages are not being sent or stored here.
                </p>
              ) : chatMessages.map((msg, i) => (
                <div key={i} className="text-xs space-y-0.5">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-neonCyan">{msg.user}</span>
                  </div>
                  <p className="text-neutral-300 text-[11px] leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10 text-[10px] text-neutral-500">
              Moderated community chat will appear here when its backend and moderation controls are deployed.
            </div>
          </div>

        </div>

        <section id="schedule" className="space-y-4 pt-6 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black uppercase tracking-wider text-white font-sans">Broadcast Schedule</h3>
            <span className="text-[10px] uppercase text-neutral-500">Published programmes only</span>
          </div>
          {scheduledPrograms.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {scheduledPrograms.map((program) => (
                <article key={program.id} className="glass-panel rounded-2xl border border-white/10 p-4">
                  <div className="text-[10px] uppercase tracking-wide text-neonCyan">{program.channelTitle}</div>
                  <h4 className="mt-2 text-sm font-bold text-white">{program.title}</h4>
                  {program.description ? <p className="mt-2 text-xs leading-relaxed text-neutral-400">{program.description}</p> : null}
                  <time className="mt-3 block text-[10px] text-[#d7b885]" dateTime={program.scheduledAt ?? undefined}>
                    {program.scheduledAt ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(program.scheduledAt)) + ' UTC' : null}
                  </time>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-400">No programmes have been scheduled for publication yet.</p>
          )}
        </section>

        <section id="news" className="space-y-4 pt-6 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black uppercase tracking-wider text-white font-sans">Latest TV Stories</h3>
            <span className="text-[10px] uppercase text-neutral-500">Published editorial</span>
          </div>
          {articles.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {articles.map((article) => (
                <article key={article.id} className="glass-panel rounded-2xl border border-white/10 p-4">
                  <div className="text-[10px] uppercase tracking-wide text-neonCyan">{article.category.replace('_', ' ')}</div>
                  <h4 className="mt-2 text-sm font-bold text-white">{article.title}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-400">{article.summary}</p>
                  {article.source ? <p className="mt-3 text-[10px] text-neutral-500">Source: {article.source}</p> : null}
                </article>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-400">
              {tvStatus === 'unavailable' ? 'Editorial feed is unavailable.' : 'No published TV stories yet.'}
            </p>
          )}
        </section>

        {/* Featured Music Video Grid */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-black uppercase tracking-wider text-white font-sans">Syndicate Master Video Catalog</h3>
            <Link href="/music" className="text-xs text-marsRed hover:underline font-bold">Explore All Master Audio →</Link>
          </div>

          {tracks.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">
              No published Red Planet releases are available yet. Approved music will appear here automatically from the Music catalogue.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {tracks.map((track, i) => (
              <div
                key={track.id}
                onClick={() => {
                  setPlaylist(tracks);
                  playTrack(track);
                }}
                className="glass-panel p-4 rounded-2xl border border-white/10 hover:border-marsRed/50 transition-all cursor-pointer group"
              >
                <div className="h-36 rounded-xl bg-gradient-to-br from-marsRed/30 to-neonCyan/20 mb-3 flex items-center justify-center font-bold text-xl text-white overflow-hidden relative group-hover:scale-[1.02] transition-transform border border-white/10">
                  {track.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
                  ) : (
                    <span>#{i + 1}</span>
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <span className="px-3 py-1.5 rounded-xl bg-marsRed text-white text-xs uppercase font-bold shadow-mars">▶ Play Stream</span>
                  </div>
                </div>
                <div className="font-bold text-sm text-white uppercase truncate font-sans">{track.title}</div>
                <div className="text-xs text-neutral-400 truncate mt-0.5">{track.artist ?? 'Independent Artist'} · {track.album ?? 'Single'}</div>
              </div>
            ))}
            </div>
          )}
        </div>

        <section id="about" className="space-y-3 border-t border-white/10 pt-6 pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-marsRed">About the network</p>
          <h3 className="text-xl font-black uppercase tracking-wide text-white font-sans">Red Planet News Network</h3>
          <p className="max-w-3xl text-xs leading-relaxed text-neutral-400">
            RNN is Red Planet's broadcast and editorial identity. This portal displays only channels, programmes and stories published through the authorised TV catalogue. Programme times, stories and media are supplied by the newsroom and TV publishing workflow rather than sample feeds.
          </p>
          <a href="#news" className="inline-flex text-xs font-bold text-[#ff9292] hover:text-white">Explore RNN stories →</a>
        </section>

      </div>

      {/* Lyrics / Master Telemetry Modal */}
      {showLyricsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="glass-panel max-w-2xl w-full p-8 rounded-3xl border border-white/20 space-y-6 relative bg-obsidian shadow-2xl">
            <button
              type="button"
              onClick={() => setShowLyricsModal(false)}
              className="absolute top-6 right-6 h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-marsRed transition-colors text-xs font-bold"
            >
              ✕
            </button>
            <div className="space-y-2">
              <span className="text-xs text-marsRed font-bold uppercase">RED PLANET SYNDICATE // MASTER LYRICS ARCHIVE</span>
              <h2 className="text-2xl font-black text-white uppercase font-sans">The Vision &amp; Soundscape Thesis</h2>
            </div>
            <div className="space-y-4 text-xs text-neutral-300 leading-relaxed max-h-96 overflow-y-auto pr-2 font-mono">
              <p>
                <strong>EVERYTHING:</strong> Brazilian funk-influenced, hypnotic hook, built to lock the body before the mind catches up. Engineered by Win under JustSis LLC.
              </p>
              <p>
                <strong>AM I REAL:</strong> The emotional centerpiece of the project — quieter, more exposed than the rest of the catalog. Cinematic ambient spatial frequencies.
              </p>
              <p>
                <strong>SPEED VS. STILLNESS:</strong> Fast then frozen, on purpose — tempo used as a storytelling device rather than a constant. Industrial synthwave master.
              </p>
              <p>
                <strong>MARS COLONIZATION ANTHEM (SOL 08):</strong> A cinematic, orchestral-leaning track built around the Red Planet migration theme running through the catalog.
              </p>
            </div>
            <div className="pt-4 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setShowLyricsModal(false)}
                className="px-6 py-2.5 rounded-xl bg-marsRed text-white text-xs uppercase font-bold shadow-mars hover:bg-marsRed/80 transition-all"
              >
                Close Archive
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}