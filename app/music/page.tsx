// app/music/page.tsx
//
// Enterprise-Grade Red Planet Music Syndicate & Streaming Catalog (Apple Music & Epic Records Scale)
// Founders: Deblaq & Win | Core Architecture & Satellite Engineering: Deblaq
// Published release discovery, artist submissions, private master review and delivery shared with RedPlanet.TV.

'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Track } from '@/lib/tracks';
import { usePlayer } from '@/context/PlayerContext';

type MusicTab = 'home' | 'new' | 'radio' | 'library' | 'search';

const CATALOGUE_PAGE_SIZE = 50;

const RADIO_STATIONS = [
  { id: 'rs-1', title: 'Red Planet 1', subtitle: 'Global Hits & Telemetry Anthems', frequency: '98.4 FM', cover: 'gradient-mars' },
  { id: 'rs-2', title: 'Interzone Deep Beats', subtitle: 'Underground Electronic & Cut-up Soundscapes', frequency: '104.2 FM', cover: 'gradient-violet' },
  { id: 'rs-3', title: 'Mars Orbital Chill', subtitle: 'Ambient Atmospheric Soundtracks', frequency: '88.9 FM', cover: 'gradient-mint' },
  { id: 'rs-4', title: 'Win Syndicate Live', subtitle: 'Exclusive Master Catalog & Artist Interviews', frequency: '101.1 FM', cover: 'gradient-amber' },
];

export default function RedPlanetMusicHubPage() {
  const { currentTrack, isPlaying, playTrack, setPlaylist } = usePlayer();
  const catalogueRequestVersion = useRef(0);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [memberLibraryTracks, setMemberLibraryTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState('Loading published Red Planet releases…');
  const [totalTracks, setTotalTracks] = useState(0);
  const [nextOffset, setNextOffset] = useState(CATALOGUE_PAGE_SIZE);
  const [hasMore, setHasMore] = useState(false);
  const [catalogSort, setCatalogSort] = useState<'newest' | 'artist' | 'title'>('newest');
  const [activeTab, setActiveTab] = useState<MusicTab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedTrackIds, setSavedTrackIds] = useState<string[]>([]);
  const [recentTrackIds, setRecentTrackIds] = useState<string[]>([]);
  const [libraryMessage, setLibraryMessage] = useState('');
  const [playlists, setPlaylists] = useState<Array<{ id: string; title: string; visibility: string; tracks?: string[] }>>([]);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('');
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>([]);
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'playlists' | 'artists' | 'albums' | 'downloaded'>('all');
  const [libraryViewMode, setLibraryViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    let active = true;
    const requestVersion = ++catalogueRequestVersion.current;
    const controller = new AbortController();
    setLoading(true);
    setLoadingMore(false);
    setCatalogMessage(searchQuery.trim() || selectedGenre !== 'ALL'
      ? 'Searching the published Red Planet catalogue…'
      : 'Loading published Red Planet releases…');

    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        limit: String(CATALOGUE_PAGE_SIZE),
        offset: '0',
        sort: catalogSort,
      });
      if (activeTab === 'search' && searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedGenre !== 'ALL') params.set('genre', selectedGenre);

      fetch('/api/tracks?' + params.toString(), { cache: 'no-store', signal: controller.signal })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'The published music catalogue is unavailable.');
          if (!active || requestVersion !== catalogueRequestVersion.current) return;
          const list: Track[] = Array.isArray(data.tracks) ? data.tracks : [];
          const total = Number.isFinite(Number(data.totalTracks)) ? Number(data.totalTracks) : list.length;
          setTracks(list);
          setPlaylist(list);
          setTotalTracks(total);
          setNextOffset(CATALOGUE_PAGE_SIZE);
          setHasMore(CATALOGUE_PAGE_SIZE < total);
          setCatalogMessage(data.message || (list.length ? '' : 'No releases have been published yet. Artist submissions stay private until approved by the Red Planet music review team.'));
        })
        .catch((error) => {
          if (!active || requestVersion !== catalogueRequestVersion.current || (error instanceof Error && error.name === 'AbortError')) return;
          setTracks([]);
          setPlaylist([]);
          setTotalTracks(0);
          setNextOffset(0);
          setHasMore(false);
          setCatalogMessage(error instanceof Error ? error.message : 'The published music catalogue is temporarily unavailable.');
        })
        .finally(() => {
          if (active && requestVersion === catalogueRequestVersion.current) setLoading(false);
        });
    }, activeTab === 'search' ? 250 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, searchQuery, selectedGenre, catalogSort, setPlaylist]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/music/library', { cache: 'no-store' }),
      fetch('/api/music/playlists', { cache: 'no-store' }),
      fetch('/api/music/engagement', { cache: 'no-store' }),
    ]).then(async ([libraryResponse, playlistResponse, engagementResponse]) => {
      if (!active) return;
      let savedRefs: string[] = [];
      let playlistList: Array<{ id: string; title: string; visibility: string; tracks?: string[] }> = [];
      if (libraryResponse.ok) {
        const data = await libraryResponse.json();
        const savedItems = Array.isArray(data.items)
          ? data.items.filter((item: { source?: string; track_ref?: string }) => item.source === 'red_planet' && typeof item.track_ref === 'string')
          : [];
        savedRefs = savedItems.map((item: { track_ref: string }) => item.track_ref);
        setSavedTrackIds(savedRefs);
        const recentRows = (Array.isArray(data.recentlyPlayed) ? data.recentlyPlayed : []) as Array<{ track_ref?: unknown }>;
        const recentIds = recentRows.flatMap((item) => typeof item.track_ref === 'string' && item.track_ref.length > 0 ? [item.track_ref] : []);
        setRecentTrackIds(Array.from(new Set<string>(recentIds)));
      } else if (libraryResponse.status === 401) {
        setLibraryMessage('Sign in to keep your saved music and playlists across devices.');
      } else {
        setLibraryMessage('Your Music Library is not available yet. Check the Music Platform setup.');
      }
      if (playlistResponse.ok) {
        const data = await playlistResponse.json();
        playlistList = Array.isArray(data.playlists) ? data.playlists : [];
        setPlaylists(playlistList);
        if (playlistList[0]?.id) setSelectedPlaylistId(playlistList[0].id);
      }
      const memberTrackRefs = Array.from(new Set([
        ...savedRefs,
        ...playlistList.flatMap((playlist) => Array.isArray(playlist.tracks) ? playlist.tracks : []),
      ])).filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(id));
      if (memberTrackRefs.length) {
        try {
          const chunks: string[][] = [];
          for (let index = 0; index < memberTrackRefs.length; index += 100) chunks.push(memberTrackRefs.slice(index, index + 100));
          const pages = await Promise.all(chunks.map(async (ids) => {
            const params = new URLSearchParams({ ids: ids.join(','), limit: '100', offset: '0', sort: 'title' });
            const response = await fetch('/api/tracks?' + params.toString(), { cache: 'no-store' });
            if (!response.ok) return [] as Track[];
            const result = await response.json().catch(() => ({}));
            return Array.isArray(result.tracks) ? result.tracks as Track[] : [];
          }));
          if (active) setMemberLibraryTracks(pages.flat());
        } catch {
          if (active) setLibraryMessage('Your saved music list loaded, but some track details could not be refreshed.');
        }
      } else if (active) {
        setMemberLibraryTracks([]);
      }
      if (engagementResponse.ok) {
        const data = await engagementResponse.json();
        setLikedTrackIds(Array.isArray(data.likedTrackRefs) ? data.likedTrackRefs : []);
        const savedRatings: Record<string, number> = {};
        if (Array.isArray(data.ratings)) for (const item of data.ratings) {
          if (typeof item.track_ref === 'string' && Number.isInteger(item.rating)) savedRatings[item.track_ref] = item.rating;
        }
        setRatings(savedRatings);
      }
    }).catch(() => {
      if (active) setLibraryMessage('Could not connect to your Music Library.');
    });
    return () => { active = false; };
  }, []);

  function shareTrack(track: Track) {
    const url = `${window.location.origin}/music#${track.id}`;
    if (navigator.share) {
      navigator.share({ title: `${track.title} — Red Planet Records`, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      setCopiedId(track.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  async function toggleSaveTrack(id: string) {
    const alreadySaved = savedTrackIds.includes(id);
    try {
      const response = await fetch('/api/music/library', {
        method: alreadySaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackRef: id, source: 'red_planet' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || (response.status === 401 ? 'Sign in to save music to your library.' : 'Could not update your library.'));
      setSavedTrackIds((current) => alreadySaved ? current.filter((item) => item !== id) : [...current, id]);
      if (alreadySaved) {
        setMemberLibraryTracks((current) => current.filter((track) => track.id !== id));
      } else {
        const savedTrack = tracks.find((track) => track.id === id);
        if (savedTrack) setMemberLibraryTracks((current) => current.some((track) => track.id === id) ? current : [...current, savedTrack]);
      }
      setLibraryMessage(alreadySaved ? 'Removed from your library.' : 'Saved to your Music Library.');
    } catch (error) {
      setLibraryMessage(error instanceof Error ? error.message : 'Could not update your library.');
    }
  }

  async function createPlaylist(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = playlistTitle.trim();
    if (!title) return;
    try {
      const response = await fetch('/api/music/playlists', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, visibility: 'private' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Playlist could not be created.');
      setPlaylists((current) => [data.playlist, ...current]);
      if (data.playlist?.id) setSelectedPlaylistId(data.playlist.id);
      setPlaylistTitle('');
      setLibraryMessage('Private playlist created.');
    } catch (error) {
      setLibraryMessage(error instanceof Error ? error.message : 'Playlist could not be created.');
    }
  }

  async function addTrackToPlaylist(trackRef: string) {
    if (!selectedPlaylistId) {
      setLibraryMessage('Create or select a playlist first.');
      return;
    }
    try {
      const response = await fetch('/api/music/playlists', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playlistId: selectedPlaylistId, action: 'add', trackRef }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Track could not be added to the playlist.');
      setPlaylists((current) => current.map((playlist) => playlist.id === selectedPlaylistId
        ? { ...playlist, tracks: [...(playlist.tracks || []), trackRef] } : playlist));
      setLibraryMessage('Track added to playlist.');
    } catch (error) {
      setLibraryMessage(error instanceof Error ? error.message : 'Track could not be added.');
    }
  }

  async function toggleLikeTrack(trackRef: string) {
    const wasLiked = likedTrackIds.includes(trackRef);
    try {
      const response = await fetch('/api/music/engagement', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: wasLiked ? 'unlike' : 'like', trackRef }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Sign in to like this track.');
      setLikedTrackIds((current) => wasLiked ? current.filter((id) => id !== trackRef) : [...current, trackRef]);
      setLibraryMessage(wasLiked ? 'Removed your like.' : 'You liked this track.');
    } catch (error) {
      setLibraryMessage(error instanceof Error ? error.message : 'Like could not be saved.');
    }
  }

  async function rateTrack(trackRef: string, rating: number) {
    try {
      const response = await fetch('/api/music/engagement', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rate', trackRef, rating }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Sign in to rate this track.');
      setRatings((current) => ({ ...current, [trackRef]: rating }));
      setLibraryMessage('Your rating was saved.');
    } catch (error) {
      setLibraryMessage(error instanceof Error ? error.message : 'Rating could not be saved.');
    }
  }

  async function loadMoreTracks() {
    if (loadingMore || !hasMore) return;
    const requestVersion = catalogueRequestVersion.current;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        limit: String(CATALOGUE_PAGE_SIZE),
        offset: String(nextOffset),
        sort: catalogSort,
      });
      if (activeTab === 'search' && searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedGenre !== 'ALL') params.set('genre', selectedGenre);
      const response = await fetch('/api/tracks?' + params.toString(), { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'More published releases could not be loaded.');
      if (requestVersion !== catalogueRequestVersion.current) return;
      const incoming: Track[] = Array.isArray(data.tracks) ? data.tracks : [];
      const byId = new Map(tracks.map((track) => [track.id, track]));
      for (const track of incoming) byId.set(track.id, track);
      const combined = [...byId.values()];
      const total = Number.isFinite(Number(data.totalTracks)) ? Number(data.totalTracks) : totalTracks;
      setTracks(combined);
      setPlaylist(combined);
      setTotalTracks(total);
      setNextOffset(nextOffset + CATALOGUE_PAGE_SIZE);
      setHasMore(nextOffset + CATALOGUE_PAGE_SIZE < total);
    } catch (error) {
      if (requestVersion === catalogueRequestVersion.current) setCatalogMessage(error instanceof Error ? error.message : 'More published releases could not be loaded.');
    } finally {
      if (requestVersion === catalogueRequestVersion.current) setLoadingMore(false);
    }
  }

  const genres = ['ALL', 'ALTERNATIVE HIP HOP', 'AFROBEATS', 'ELECTRONIC', 'SYNTHWAVE', 'GLOBAL INDIE'];

  const libraryTracks = memberLibraryTracks.filter((track) => savedTrackIds.includes(track.id));
  const savedArtists = [...new Set(libraryTracks.map((track) => track.artist || 'Independent Artist'))];
  const savedAlbums = [...new Set(libraryTracks.map((track) => track.album || 'Singles'))];

  const filteredTracks = tracks.filter((track) => {
    const title = track.title ?? '';
    const artist = track.artist ?? '';
    const description = track.description ?? '';
    const album = track.album ?? '';
    const genre = track.genre ?? '';

    const matchesSearch =
      title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
      description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      album.toLowerCase().includes(searchQuery.toLowerCase()) ||
      genre.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesGenre = selectedGenre === 'ALL' || genre.toUpperCase().includes(selectedGenre);
    return matchesSearch && matchesGenre;
  });

  return (
    <main className="flex-1 flex flex-col min-h-screen bg-deepSpace text-text-primary pb-32 font-mono">
      
      {/* Top Header / Profile & Account Bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between px-6 py-4 bg-obsidian/90 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="h-3 w-3 rounded-full bg-marsRed animate-ping" />
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-white font-sans">
            Red Planet <span className="text-marsRed">Music Suite</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/music/studio"
            className="px-3 py-1.5 rounded-xl border border-white/15 text-white text-xs uppercase font-bold tracking-wide hover:border-neonCyan transition-all"
          >
            Music Studio
          </Link>
          <Link
            href="/music/videos"
            className="px-3 py-1.5 rounded-xl border border-white/15 text-white text-xs uppercase font-bold tracking-wide hover:border-neonCyan transition-all"
          >
            Music Videos
          </Link>
          <Link
            href="/music/submit"
            className="px-3 py-1.5 rounded-xl bg-marsRed text-white text-xs uppercase font-bold tracking-wide hover:bg-marsRed/80 transition-all shadow-mars"
          >
            + Submit Music
          </Link>
          <div className="w-9 h-9 rounded-full gradient-violet flex items-center justify-center text-xs font-bold shadow-lg border border-white/20">
            W
          </div>
        </div>
      </div>

      {/* Main Container with Apple Music / Tesla hybrid navigation layout */}
      <div className="flex-1 flex flex-col max-w-7xl mx-auto w-full px-6 py-6 space-y-8">

        {/* Tab Selection Bar (Home, New, Radio, Library, Search) */}
        <div className="flex items-center gap-2 bg-obsidian p-2 rounded-2xl border border-white/10 overflow-x-auto w-full">
          {[
            { id: 'home', label: 'Home', icon: 'ti-home' },
            { id: 'new', label: 'New', icon: 'ti-disc' },
            { id: 'radio', label: 'Radio', icon: 'ti-antenna' },
            { id: 'library', label: 'Library', icon: 'ti-library' },
            { id: 'search', label: 'Search', icon: 'ti-search' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as MusicTab)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs uppercase font-bold transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-marsRed text-white shadow-mars'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className={`ti ${tab.icon} text-sm`} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ========================================= */}
        {/* TAB 1: HOME (Personalized Listen Now) */}
        {/* ========================================= */}
        {activeTab === 'home' && (
          <div className="space-y-10 animate-fade-in-up">
            
            {/* Hero Banner */}
            <section className="relative rounded-3xl overflow-hidden gradient-mars p-8 sm:p-10 shadow-2xl border border-white/20">
              <div className="absolute inset-0 gradient-obsidian-fade" />
              <div className="relative z-10 max-w-xl space-y-3">
                <div className="text-xs uppercase font-bold tracking-widest text-white/80">
                  PUBLISHED RED PLANET RELEASES
                </div>
                <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white font-sans">
                  The Win Catalog
                </h2>
                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                  Soundscapes engineered by Win. Pretty on top, wrong underneath. High-fidelity lossless streaming across 180+ countries.
                </p>
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (tracks.length > 0) {
                        const firstTrack = tracks[0];
                        if (firstTrack) {
                          setPlaylist(tracks);
                          playTrack(firstTrack);
                        }
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-white text-obsidian font-bold text-xs uppercase tracking-wider hover:bg-neutral-200 transition-all shadow-lg flex items-center gap-2"
                  >
                    <span>▶ Play Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('library')}
                    className="px-6 py-3 rounded-xl bg-black/40 backdrop-blur-md text-white font-bold text-xs uppercase tracking-wider hover:bg-black/60 transition-all border border-white/20"
                  >
                    View Library
                  </button>
                </div>
              </div>
            </section>

            {/* Listen Now Shelves */}
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black uppercase tracking-wider text-white font-sans">Listen Now Recommendations</h3>
                <button type="button" onClick={() => setActiveTab('new')} className="text-xs text-marsRed hover:underline font-bold">See All →</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {tracks.length === 0 ? (
                  <p className="col-span-full rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">{loading ? catalogMessage : catalogMessage || 'No published releases are available yet.'}</p>
                ) : tracks.slice(0, 4).map((track, i) => (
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
                    </div>
                    <div className="font-bold text-sm text-white uppercase truncate font-sans">{track.title}</div>
                    <div className="text-xs text-neutral-400 truncate mt-0.5">{track.artist ?? 'Independent Artist'} · {track.album ?? 'Single'}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recently Played Shelf */}
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black uppercase tracking-wider text-white font-sans">More Published Releases</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {tracks.slice(1, 4).map((track) => (
                  <div
                    key={track.id}
                    onClick={() => {
                      setPlaylist(tracks);
                      playTrack(track);
                    }}
                    className="glass-panel p-4 rounded-2xl border border-white/10 flex items-center gap-4 cursor-pointer hover:border-neonCyan/40 transition-all"
                  >
                    <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-violet-500 to-marsRed flex-shrink-0 flex items-center justify-center font-bold text-white text-xs overflow-hidden">
                      {track.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
                      ) : (
                        <span>RP</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate uppercase font-sans">{track.title}</div>
                      <div className="text-[10px] text-neutral-400 truncate mt-0.5">{track.artist ?? 'Independent Artist'}</div>
                      <span className="text-[9px] text-emerald-400 font-mono mt-1 block">● FLAC Lossless Stream</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

          </div>
        )}

        {/* ========================================= */}
        {/* TAB 2: NEW (Browse Releases & Charts) */}
        {/* ========================================= */}
        {activeTab === 'new' && (
          <div className="space-y-6 animate-fade-in-up">
            <div className="glass-panel p-6 rounded-3xl border border-white/15 bg-gradient-to-r from-deepSpace to-obsidian space-y-3">
              <div className="text-xs text-marsRed font-bold uppercase">PUBLIC RELEASE CATALOGUE</div>
              <h2 className="text-2xl sm:text-3xl font-black text-white uppercase font-sans">Published Red Planet Releases</h2>
              <p className="text-xs text-neutral-400">Browse approved releases available through Red Planet Music and the connected TV player.</p>
            </div>

            {/* Genre Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 bg-obsidian p-3 rounded-2xl border border-white/10">
              {genres.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all ${
                    selectedGenre === genre
                      ? 'bg-marsRed text-white shadow-mars'
                      : 'text-neutral-400 hover:text-white bg-white/5'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
              <span>{loading ? 'Updating catalogue…' : 'Showing ' + tracks.length + ' loaded tracks · ' + totalTracks + ' catalogue matches'}</span>
              <label className="flex items-center gap-2">
                Sort by
                <select
                  value={catalogSort}
                  onChange={(event) => setCatalogSort(event.target.value as 'newest' | 'artist' | 'title')}
                  className="rounded-lg border border-white/15 bg-obsidian px-3 py-2 text-white"
                >
                  <option value="newest">Latest releases</option>
                  <option value="artist">Artist A–Z</option>
                  <option value="title">Title A–Z</option>
                </select>
              </label>
            </div>

            {/* Tracks List */}
            <div className="grid grid-cols-1 gap-4">
              {filteredTracks.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">
                  {loading ? catalogMessage : catalogMessage || (tracks.length ? 'No tracks match these filters.' : 'No published releases are available yet.')}
                </div>
              ) : filteredTracks.map((track, i) => {
                const isActive = currentTrack?.id === track.id;
                const isActivePlaying = isActive && isPlaying;

                return (
                  <div
                    key={track.id}
                    className={`glass-panel p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
                      isActive ? 'border-marsRed bg-marsRed/10 shadow-mars' : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaylist(filteredTracks);
                          playTrack(track);
                        }}
                        className="h-16 w-16 rounded-2xl bg-gradient-to-br from-marsRed/40 to-neonCyan/20 flex items-center justify-center font-bold text-white overflow-hidden flex-shrink-0 border border-white/10 relative group"
                      >
                        {track.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
                        ) : (
                          <span>{String(i + 1).padStart(2, '0')}</span>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <span className="text-white text-xs">{isActivePlaying ? '⏸' : '▶'}</span>
                        </div>
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white uppercase tracking-wide truncate text-sm sm:text-base font-sans">{track.title}</h4>
                          {isActivePlaying && (
                            <span className="text-[10px] text-marsRed uppercase bg-marsRed/20 px-2 py-0.5 rounded border border-marsRed/40 animate-pulse">
                              PLAYING
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-400 truncate mt-0.5">{track.artist ?? 'Independent Artist'} · {track.album ?? 'Single'}</p>
                        <div className="text-[10px] text-emerald-400 mt-1 flex items-center gap-2">
                          <span>{track.streamingStandard ?? 'Red Planet published delivery'}</span>
                          <span>•</span>
                          <span>Red Planet streaming delivery</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-white/5">
                      <button
                        type="button"
                        onClick={() => void toggleSaveTrack(track.id)}
                        className={`h-10 w-10 rounded-xl border flex items-center justify-center text-xs transition-colors ${
                          savedTrackIds.includes(track.id)
                            ? 'bg-marsRed border-marsRed text-white shadow-mars'
                            : 'border-white/10 text-neutral-400 hover:text-white'
                        }`}
                        title="Save to Library"
                        aria-label="Save to library"
                      >
                        ▣
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleLikeTrack(track.id)}
                        className={`h-10 w-10 rounded-xl border flex items-center justify-center text-sm transition-colors ${
                          likedTrackIds.includes(track.id)
                            ? 'border-marsRed text-marsRed'
                            : 'border-white/10 text-neutral-400 hover:text-white'
                        }`}
                        title="Like track"
                        aria-label="Like track"
                      >
                        ♥
                      </button>
                      <div className="flex items-center gap-0.5 rounded-xl border border-white/10 px-2 py-2" aria-label="Rate this track from one to five stars">
                        {[1,2,3,4,5].map((rating) => (
                          <button
                            key={rating}
                            type="button"
                            onClick={() => void rateTrack(track.id, rating)}
                            className={`text-sm ${(ratings[track.id] || 0) >= rating ? 'text-amber-300' : 'text-neutral-600'} hover:text-amber-300`}
                            aria-label={`Rate ${rating} out of 5`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPlaylist(filteredTracks);
                          playTrack(track);
                        }}
                        className="px-4 py-2 rounded-xl bg-marsRed hover:bg-marsRed/80 text-white text-xs uppercase font-bold tracking-wider shadow-mars transition-all"
                      >
                        {isActivePlaying ? 'Pause' : 'Stream Track'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void addTrackToPlaylist(track.id)}
                        className="h-10 w-10 rounded-xl border border-white/10 hover:border-neonCyan flex items-center justify-center text-neutral-400 hover:text-neonCyan transition-colors text-xs"
                        title="Add track to selected playlist"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => shareTrack(track)}
                        className="h-10 w-10 rounded-xl border border-white/10 hover:border-neonCyan flex items-center justify-center text-neutral-400 hover:text-neonCyan transition-colors text-xs"
                        title="Share Track"
                      >
                        {copiedId === track.id ? '✓' : '↗'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {hasMore && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void loadMoreTracks()}
                  disabled={loadingMore || loading}
                  className="rounded-xl border border-white/15 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:border-neonCyan disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingMore ? 'Loading more releases…' : 'Load more releases'}
                </button>
                <span className="text-[10px] text-neutral-500">More approved releases are loaded as you browse.</span>
              </div>
            )}
          </div>
        )}

        {/* ========================================= */}
        {/* TAB 3: RADIO (Live Stations & Curated Moods) */}
        {/* ========================================= */}
        {activeTab === 'radio' && (
          <div className="space-y-6 animate-fade-in-up">
            <div className="glass-panel p-6 rounded-3xl border border-white/15 bg-gradient-to-r from-deepSpace to-obsidian space-y-3">
              <div className="text-xs text-neonCyan font-bold uppercase">RADIO PROGRAMMING PREVIEW</div>
              <h2 className="text-2xl sm:text-3xl font-black text-white uppercase font-sans">Red Planet Radio</h2>
              <p className="text-xs text-neutral-400">These station concepts are being prepared. Continuous live radio streams have not been connected yet.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {RADIO_STATIONS.map((station) => (
                <div key={station.id} className="glass-panel p-6 rounded-3xl border border-white/15 space-y-4 hover:border-marsRed/50 transition-all flex flex-col justify-between shadow-xl">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] text-neonCyan font-mono">
                      <span>IN DEVELOPMENT</span>
                      <span className="text-amber-300">NOT LIVE YET</span>
                    </div>
                    <h3 className="text-lg font-bold text-white uppercase font-sans">{station.title}</h3>
                    <p className="text-xs text-neutral-300">{station.subtitle}</p>
                  </div>
                  <div className="pt-4 border-t border-white/10 flex justify-between items-center">
                    <span className="text-[10px] text-neutral-500 uppercase">Stream delivery is not connected</span>
                    <button
                      type="button"
                      disabled
                      className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-neutral-500 uppercase font-bold tracking-wider cursor-not-allowed"
                    >
                      Coming Soon
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================= */}
        {/* TAB 4: LIBRARY (Saved Music & Custom Filters) */}
        {/* ========================================= */}
        {activeTab === 'library' && (
          <div className="space-y-6 animate-fade-in-up">
            <div className="glass-panel p-6 rounded-3xl border border-white/15 bg-gradient-to-r from-deepSpace to-obsidian flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <div className="text-xs text-marsRed font-bold uppercase">YOUR PERSONALIZED REPOSITORY</div>
                <h2 className="text-2xl sm:text-3xl font-black text-white uppercase font-sans">Saved Library &amp; Downloads</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLibraryViewMode('grid')}
                  className={`px-3 py-1.5 rounded-xl text-xs uppercase font-bold ${libraryViewMode === 'grid' ? 'bg-marsRed text-white' : 'bg-white/5 text-neutral-400'}`}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryViewMode('list')}
                  className={`px-3 py-1.5 rounded-xl text-xs uppercase font-bold ${libraryViewMode === 'list' ? 'bg-marsRed text-white' : 'bg-white/5 text-neutral-400'}`}
                >
                  List
                </button>
              </div>
            </div>

            {libraryMessage && <p role="status" className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-neutral-300">{libraryMessage}</p>}

            {recentTrackIds.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div><p className="text-[10px] uppercase tracking-widest text-neonCyan">Your listening history</p><h3 className="mt-1 text-lg font-bold text-white">Recently played</h3></div>
                  <span className="text-[10px] text-neutral-500">Saved to your account</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {recentTrackIds.map((trackId) => {
                    const track = tracks.find((item) => item.id === trackId);
                    if (!track) return null;
                    return (
                      <button key={trackId} type="button" onClick={() => { setPlaylist(tracks); playTrack(track); }}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-neonCyan/40">
                        <div className="truncate text-xs font-bold text-white">{track.title}</div>
                        <div className="mt-1 truncate text-[10px] text-neutral-500">{track.artist || 'Independent Artist'}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
              <form onSubmit={createPlaylist} className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                <label className="min-w-[220px] flex-1 text-xs text-neutral-400">Create a playlist<input value={playlistTitle} onChange={(event) => setPlaylistTitle(event.target.value)} maxLength={120} required placeholder="e.g. Nairobi After Dark" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" /></label>
                <button type="submit" className="rounded-xl bg-marsRed px-4 py-3 text-xs font-bold uppercase">Create playlist</button>
              </form>
              <label className="min-w-[220px] text-xs text-neutral-400">Add tracks to<select value={selectedPlaylistId} onChange={(event) => setSelectedPlaylistId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option value="">Select playlist</option>{playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.title}</option>)}</select></label>
            </div>

            {playlists.length > 0 && (libraryFilter === 'all' || libraryFilter === 'playlists') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {playlists.map((playlist) => {
                  const playlistTracks = memberLibraryTracks.filter((track) => (playlist.tracks || []).includes(track.id));
                  return (
                    <article key={playlist.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="font-bold text-sm text-white">{playlist.title}</div>
                      <div className="mt-1 text-[10px] uppercase tracking-wide text-neutral-500">{playlist.visibility} · {playlist.tracks?.length || 0} tracks</div>
                      <button
                        type="button"
                        disabled={!playlistTracks.length}
                        onClick={() => {
                          setPlaylist(playlistTracks);
                          if (playlistTracks[0]) playTrack(playlistTracks[0]);
                        }}
                        className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40"
                      >
                        Play playlist
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Filter Pills */}
            <div className="flex items-center gap-2 bg-obsidian p-3 rounded-2xl border border-white/10 overflow-x-auto">
              {(['all', 'playlists', 'artists', 'albums'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setLibraryFilter(filter)}
                  className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all ${
                    libraryFilter === filter ? 'bg-marsRed text-white shadow-mars' : 'text-neutral-400 hover:text-white bg-white/5'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            {libraryFilter === 'artists' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedArtists.map((artist) => (
                  <article key={artist} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-xs uppercase tracking-widest text-neonCyan">Artist</p>
                    <h3 className="mt-2 font-bold">{artist}</h3>
                    <p className="mt-1 text-xs text-neutral-500">{libraryTracks.filter((track) => (track.artist || 'Independent Artist') === artist).length} saved tracks</p>
                    <button type="button" onClick={() => {
                      setSearchQuery(artist);
                      setActiveTab('search');
                    }} className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase">Explore artist</button>
                  </article>
                ))}
                {savedArtists.length === 0 && <p className="text-xs text-neutral-400">Artists appear here when you save their music.</p>}
              </div>
            ) : libraryFilter === 'albums' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedAlbums.map((album) => {
                  const albumTracks = libraryTracks.filter((track) => (track.album || 'Singles') === album);
                  return (
                    <article key={album} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-xs uppercase tracking-widest text-marsRed">Album / release</p>
                      <h3 className="mt-2 font-bold">{album}</h3>
                      <p className="mt-1 text-xs text-neutral-500">{albumTracks.length} saved tracks</p>
                      <button type="button" disabled={!albumTracks.length} onClick={() => {
                        setPlaylist(albumTracks);
                        if (albumTracks[0]) playTrack(albumTracks[0]);
                      }} className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase disabled:opacity-40">Play release</button>
                    </article>
                  );
                })}
                {savedAlbums.length === 0 && <p className="text-xs text-neutral-400">Albums appear here when you save their tracks.</p>}
              </div>
            ) : savedTrackIds.length === 0 ? (
              <div className="text-center py-20 text-xs text-neutral-400 glass-panel rounded-3xl border border-white/10">
                {libraryMessage || 'Your library is currently empty. Save music from the catalogue to keep it in your account.'}
                <div className="mt-4"><Link href="/account" className="text-neonCyan underline">Sign in or create account</Link></div>
              </div>
            ) : libraryViewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {libraryTracks
                  .map((track) => (
                    <div
                      key={track.id}
                      onClick={() => {
                        setPlaylist(libraryTracks);
                        playTrack(track);
                      }}
                      className="glass-panel p-4 rounded-2xl border border-white/10 hover:border-marsRed/50 transition-all cursor-pointer group"
                    >
                      <div className="h-36 rounded-xl bg-gradient-to-br from-marsRed/30 to-neonCyan/20 mb-3 flex items-center justify-center font-bold text-xl text-white overflow-hidden relative group-hover:scale-[1.02] transition-transform border border-white/10">
                        {track.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
                        ) : (
                          <span>RP</span>
                        )}
                      </div>
                      <div className="font-bold text-sm text-white uppercase truncate font-sans">{track.title}</div>
                      <div className="text-xs text-neutral-400 truncate mt-0.5">{track.artist ?? 'Independent Artist'}</div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {libraryTracks
                  .map((track) => (
                    <div key={track.id} className="glass-panel p-4 rounded-2xl border border-white/10 flex justify-between items-center">
                      <div>
                        <div className="text-sm font-bold text-white uppercase font-sans">{track.title}</div>
                        <div className="text-xs text-neutral-400">{track.artist ?? 'Independent Artist'} · {track.album ?? 'Single'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPlaylist(tracks);
                          playTrack(track);
                        }}
                        className="px-4 py-2 rounded-xl bg-marsRed text-xs text-white uppercase font-bold shadow-mars"
                      >
                        Play ▶
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================= */}
        {/* TAB 5: SEARCH (Advanced Search Bar & Categories) */}
        {/* ========================================= */}
        {activeTab === 'search' && (
          <div className="space-y-6 animate-fade-in-up">
            <div className="glass-panel p-6 rounded-3xl border border-white/15 bg-gradient-to-r from-deepSpace to-obsidian space-y-4">
              <div className="text-xs text-neonCyan font-bold uppercase">GLOBAL MUSIC DISCOVERY</div>
              <h2 className="text-2xl sm:text-3xl font-black text-white uppercase font-sans">Search Across Songs, Artists &amp; Albums</h2>
              <div className="relative w-full">
                <i className="ti ti-search absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  placeholder="Search every published song, artist, album, or genre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-deepSpace border border-white/20 rounded-2xl pl-12 pr-4 py-3.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-marsRed shadow-inner"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
                <span>{loading ? 'Searching…' : String(totalTracks) + ' matching catalogue entries'}</span>
                <label className="flex items-center gap-2">
                  Sort by
                  <select
                    value={catalogSort}
                    onChange={(event) => setCatalogSort(event.target.value as 'newest' | 'artist' | 'title')}
                    className="rounded-lg border border-white/15 bg-obsidian px-3 py-2 text-white"
                  >
                    <option value="newest">Latest releases</option>
                    <option value="artist">Artist A–Z</option>
                    <option value="title">Title A–Z</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 gap-4">
              {filteredTracks.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">{tracks.length ? 'No tracks match your search.' : 'No published releases are available yet.'}</p>
              ) : filteredTracks.map((track) => (
                <div key={track.id} className="glass-panel p-4 rounded-2xl border border-white/10 flex justify-between items-center">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-marsRed/30 to-neonCyan/20 flex items-center justify-center font-bold text-white text-xs overflow-hidden">
                      {track.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
                      ) : (
                        <span>RP</span>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white uppercase font-sans">{track.title}</div>
                      <div className="text-xs text-neutral-400">{track.artist ?? 'Independent Artist'} · {track.album ?? 'Single'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaylist(tracks);
                      playTrack(track);
                    }}
                    className="px-4 py-2 rounded-xl bg-marsRed hover:bg-marsRed/80 text-xs text-white uppercase font-bold shadow-mars"
                  >
                    Play ▶
                  </button>
                </div>
              ))}
            </div>
            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => void loadMoreTracks()}
                  disabled={loadingMore || loading}
                  className="rounded-xl border border-white/15 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:border-neonCyan disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingMore ? 'Loading more results…' : 'Load more results'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Artist Incubation & Global Distribution Footer Callout */}
        <section className="glass-panel-strong p-8 rounded-3xl border border-white/15 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl bg-gradient-to-r from-obsidian to-deepSpace">
          <div className="space-y-2 text-center md:text-left">
            <div className="text-xs text-marsRed font-bold uppercase tracking-widest">ARTIST INCUBATION // RED PLANET RECORDS</div>
            <h3 className="text-xl font-black text-white uppercase font-sans">Ready to Distribute Your Music Globally?</h3>
            <p className="text-xs text-neutral-400 max-w-xl">
              Submit your master securely for editorial review. Approved releases appear in the Red Planet Music catalogue and can be streamed through the connected RedPlanet.TV player. External streaming distribution is a separate workflow.
            </p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <Link
              href="/music/submit"
              className="w-full md:w-auto px-6 py-3.5 rounded-xl bg-marsRed hover:bg-marsRed/80 text-white text-xs font-mono uppercase font-bold tracking-widest transition-all text-center glow-mars shadow-lg"
            >
              Submit Music for Review
            </Link>
          </div>
        </section>

      </div>
    </main>
  );
}