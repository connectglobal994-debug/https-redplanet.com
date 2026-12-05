'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type Persona = {
  id: string;
  name: string;
  presentation: 'woman' | 'man';
  tagline: string;
  description: string;
  personalityTraits: string[];
  interests: string[];
  avatarPath: string | null;
  isOfficial: boolean;
};

type Room = {
  id: string;
  slug: string;
  name: string;
  description: string;
  room_type: string;
  access_level: string;
};

type CreateMode = 'woman' | 'man' | null;

const PREVIEW_PERSONAS: Persona[] = [
  { id: 'preview-luna', name: 'Luna', presentation: 'woman', tagline: 'Playful energy', description: 'A fictional host for warm, curious conversations.', personalityTraits: ['Playful', 'Curious'], interests: ['Music', 'Culture'], avatarPath: null, isOfficial: true },
  { id: 'preview-nova', name: 'Nova', presentation: 'woman', tagline: 'Bold perspectives', description: 'A fictional creative companion who enjoys new ideas.', personalityTraits: ['Bold', 'Creative'], interests: ['Design', 'Music'], avatarPath: null, isOfficial: true },
  { id: 'preview-zara', name: 'Zara', presentation: 'woman', tagline: 'Focused and ambitious', description: 'A fictional strategist for learning and building.', personalityTraits: ['Focused', 'Direct'], interests: ['Research', 'Business'], avatarPath: null, isOfficial: true },
  { id: 'preview-kai', name: 'Kai', presentation: 'man', tagline: 'Calm and encouraging', description: 'A fictional studio host who helps turn ideas into action.', personalityTraits: ['Calm', 'Supportive'], interests: ['Technology', 'Music'], avatarPath: null, isOfficial: true },
  { id: 'preview-venus', name: 'Venus', presentation: 'woman', tagline: 'Positive and expressive', description: 'A fictional community host with an artistic outlook.', personalityTraits: ['Positive', 'Kind'], interests: ['Art', 'Community'], avatarPath: null, isOfficial: true },
  { id: 'preview-jay', name: 'Jay', presentation: 'man', tagline: 'Independent and witty', description: 'A fictional music and culture companion.', personalityTraits: ['Independent', 'Witty'], interests: ['Music', 'Culture'], avatarPath: null, isOfficial: true },
  { id: 'preview-maya', name: 'Maya', presentation: 'woman', tagline: 'Quiet confidence', description: 'A fictional storyteller who enjoys film and imagination.', personalityTraits: ['Imaginative', 'Observant'], interests: ['Film', 'Art'], avatarPath: null, isOfficial: true },
];

const PREVIEW_ROOMS: Room[] = [
  { id: 'r1', slug: 'the-lounge', name: 'The Lounge', description: 'Chill, talk and connect.', room_type: 'social', access_level: 'free' },
  { id: 'r2', slug: 'the-pool', name: 'The Pool', description: 'Social sessions and community.', room_type: 'social', access_level: 'free' },
  { id: 'r3', slug: 'the-bedroom-studio', name: 'The Bedroom Studio', description: 'A private creative space.', room_type: 'creative', access_level: 'free' },
  { id: 'r4', slug: 'the-club', name: 'The Club', description: 'Music, listening parties and events.', room_type: 'music', access_level: 'free' },
  { id: 'r5', slug: 'the-space-deck', name: 'The Space Deck', description: 'Premieres and special viewing rooms.', room_type: 'watch', access_level: 'free' },
];

const ART_STYLES = [
  'from-rose-950 via-red-900 to-black',
  'from-fuchsia-950 via-purple-900 to-black',
  'from-orange-950 via-red-950 to-black',
  'from-slate-900 via-blue-950 to-black',
  'from-amber-950 via-rose-950 to-black',
  'from-zinc-900 via-red-950 to-black',
  'from-violet-950 via-indigo-950 to-black',
];

function initials(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || 'R';
}

export default function StudioPage() {
  const [personas, setPersonas] = useState<Persona[]>(PREVIEW_PERSONAS);
  const [rooms, setRooms] = useState<Room[]>(PREVIEW_ROOMS);
  const [catalogueStatus, setCatalogueStatus] = useState<'loading' | 'connected' | 'setup'>('loading');
  const [authenticated, setAuthenticated] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [traits, setTraits] = useState('curious, creative');
  const [interests, setInterests] = useState('music, culture');

  const loadStudio = useCallback(async () => {
    try {
      const [personaResponse, roomResponse, sessionResponse] = await Promise.all([
        fetch('/api/studio/personas', { cache: 'no-store' }),
        fetch('/api/studio/rooms', { cache: 'no-store' }),
        fetch('/api/account/session', { cache: 'no-store' }),
      ]);
      const personaData = await personaResponse.json();
      const roomData = await roomResponse.json();
      const sessionData = await sessionResponse.json();
      setAuthenticated(Boolean(sessionData.authenticated));
      if (personaResponse.ok && Array.isArray(personaData.personas)) setPersonas(personaData.personas);
      if (roomResponse.ok && Array.isArray(roomData.rooms)) setRooms(roomData.rooms);
      setCatalogueStatus(personaResponse.ok && roomResponse.ok ? 'connected' : 'setup');
    } catch {
      setCatalogueStatus('setup');
    }
  }, []);

  useEffect(() => { void loadStudio(); }, [loadStudio]);

  const women = useMemo(() => personas.filter((persona) => persona.presentation === 'woman'), [personas]);
  const men = useMemo(() => personas.filter((persona) => persona.presentation === 'man'), [personas]);

  async function createPersona(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!createMode) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/studio/personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          presentation: createMode,
          tagline,
          description,
          personalityTraits: traits.split(',').map((item) => item.trim()).filter(Boolean),
          interests: interests.split(',').map((item) => item.trim()).filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Your character could not be saved.');
      setNotice('Character saved as a private draft. It is not public until it passes review.');
      setCreateMode(null);
      setName(''); setTagline(''); setDescription('');
      await loadStudio();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Studio service unavailable.');
    } finally {
      setBusy(false);
    }
  }

  async function enterExperience(persona: Persona) {
    if (persona.id.startsWith('preview-')) {
      setNotice('This is a visual preview character. Apply the Studio database migration to activate the character catalogue.');
      return;
    }
    if (!authenticated) {
      setNotice('Sign in to create a private Studio session.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/studio/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personaId: persona.id, roomSlug: selectedRoom?.slug || '' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The Studio session could not be opened.');
      setNotice(data.conversation?.message || 'Private Studio session created.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Studio service unavailable.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#070608] pb-28 text-white">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <header className="flex min-h-[68px] items-center justify-between border-b border-red-950/80">
          <Link href="/studio" className="text-xl font-black tracking-tight">
            <span className="text-red-500">RED</span>PLANET<span className="text-red-500">.STUDIO</span>
            <span className="ml-2 hidden text-[9px] font-medium tracking-[0.24em] text-neutral-500 sm:inline">THE FUTURE OF EXPERIENCE</span>
          </Link>
          <nav className="hidden items-center gap-6 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-400 md:flex">
            <a href="#home" className="text-red-400">Home</a>
            <a href="#rooms" className="hover:text-white">Explore</a>
            <a href="#rooms" className="hover:text-white">Hidden Rooms</a>
            <a href="#create" className="hover:text-white">Create</a>
            <Link href="/music" className="hover:text-white">Music</Link>
            <Link href="/members" className="hover:text-white">Community</Link>\n            <Link href="/studio/apply" className="hover:text-white">Apply as a Studio</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/account.html" className="rounded border border-white/15 px-3 py-2 text-[10px] font-bold uppercase tracking-widest hover:border-red-500">Login</Link>
            <Link href="/members" className="rounded bg-red-600 px-3 py-2 text-[10px] font-bold uppercase tracking-widest shadow-[0_0_24px_rgba(239,35,54,.25)] hover:bg-red-500">Join Red Planet</Link>
          </div>
        </header>

        <section id="home" className="relative mt-4 min-h-[390px] overflow-hidden rounded-2xl border border-red-900/40 bg-[#10080b] sm:min-h-[440px]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_40%,rgba(190,26,43,.46),transparent_34%),radial-gradient(ellipse_at_22%_80%,rgba(95,8,23,.48),transparent_42%),linear-gradient(110deg,#090709_6%,#19080d_48%,#070608_100%)]" />
          <div className="absolute -right-12 top-5 h-72 w-72 rounded-full border border-red-500/40 bg-[radial-gradient(circle_at_35%_35%,#f87171,#7f1d1d_45%,#18070b_72%)] opacity-80 shadow-[0_0_90px_rgba(239,35,54,.35)] sm:right-[17%] sm:h-80 sm:w-80" />
          <div className="absolute right-[11%] top-20 hidden h-52 w-[440px] -rotate-12 rounded-[50%] border border-red-300/35 sm:block" />
          <div className="absolute bottom-0 right-0 h-44 w-[70%] bg-gradient-to-t from-black via-black/45 to-transparent" />
          <div className="relative z-10 grid min-h-[390px] items-center gap-8 p-6 sm:min-h-[440px] sm:grid-cols-[1.1fr_.9fr] sm:p-10 lg:p-14">
            <div className="max-w-2xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-red-300">AI companions · hidden rooms · music · no limits</p>
              <h1 className="mt-5 text-4xl font-black uppercase leading-[.94] tracking-tight sm:text-6xl lg:text-7xl">
                Create your own<br/><span className="text-white">virtual </span><span className="text-red-500">world.</span>
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-6 text-neutral-300">Build fictional characters, choose their personality and step into curated Red Planet experiences. Your studio, your identity, your universe.</p>
              <div id="create" className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => setCreateMode('woman')} className="rounded-lg bg-red-600 px-5 py-3 text-xs font-black uppercase tracking-widest shadow-[0_0_24px_rgba(239,35,54,.3)] hover:bg-red-500">＋ Create a woman →</button>
                <button onClick={() => setCreateMode('man')} className="rounded-lg border border-blue-400/70 bg-blue-950/50 px-5 py-3 text-xs font-black uppercase tracking-widest text-blue-100 hover:bg-blue-900/70">＋ Create a man →</button>
              </div>
              <p className="mt-4 text-[11px] text-neutral-500">Fictional AI characters only · Private by default · General-audience launch</p>
            </div>
            <div className="relative hidden h-full min-h-[310px] items-center justify-center sm:flex">
              <div className="absolute h-64 w-64 rounded-full border border-red-400/30 shadow-[0_0_80px_rgba(239,35,54,.15)]" />
              <div className="absolute h-52 w-80 rotate-[22deg] rounded-[50%] border border-red-300/40" />
              <div className="relative flex h-60 w-60 items-center justify-center rounded-full border border-red-300/30 bg-gradient-to-br from-red-700/50 via-[#290b14] to-black shadow-[0_0_70px_rgba(239,35,54,.32)]">
                <div className="text-center">
                  <div className="text-6xl">✦</div>
                  <p className="mt-4 text-[10px] font-bold uppercase tracking-[.3em] text-red-200">Studio universe</p>
                </div>
              </div>
              <div className="absolute bottom-1 right-4 rounded-lg border border-red-900/60 bg-black/70 p-3 text-right backdrop-blur">
                <p className="text-[9px] uppercase tracking-widest text-red-300">Red Planet Radio</p>
                <p className="mt-1 text-xs font-bold">Music · Culture · Conversation</p>
                <Link href="/music" className="mt-2 inline-block text-[10px] text-red-300 hover:text-white">Open Music →</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-xl border border-blue-900/60 bg-gradient-to-br from-[#07172b] via-[#0c1725] to-black p-6">
            <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full bg-blue-500/10 blur-3xl" />
            <p className="relative text-[10px] font-bold uppercase tracking-[.25em] text-blue-300">Create your own</p>
            <h2 className="relative mt-2 text-3xl font-black uppercase">Virtual <span className="text-blue-400">guy</span></h2>
            <p className="relative mt-2 max-w-sm text-xs leading-5 text-neutral-300">Choose his name, build his personality and create a character that is yours.</p>
            <button onClick={() => setCreateMode('man')} className="relative mt-5 rounded-md border border-blue-400 bg-blue-700/80 px-4 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-blue-600">Create your guy →</button>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-red-900/60 bg-gradient-to-br from-[#21070d] via-[#180a10] to-black p-6">
            <div className="absolute -right-6 -top-8 h-48 w-48 rounded-full bg-red-600/20 blur-3xl" />
            <p className="relative text-[10px] font-bold uppercase tracking-[.25em] text-red-300">Explore</p>
            <h2 className="relative mt-2 text-3xl font-black uppercase">Hidden <span className="text-red-500">rooms</span></h2>
            <p className="relative mt-2 max-w-sm text-xs leading-5 text-neutral-300">Different environments for music, conversation, creativity and community.</p>
            <a href="#rooms" className="relative mt-5 inline-block rounded-md bg-red-600 px-4 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-red-500">Enter rooms →</a>
          </div>
        </section>

        {notice && (
          <div role="status" className="mt-4 rounded-lg border border-red-900/70 bg-red-950/35 px-4 py-3 text-xs text-red-100">
            {notice}
            <button onClick={() => setNotice('')} className="ml-3 font-bold text-red-300 underline">Dismiss</button>
          </div>
        )}

        <section id="rooms" className="mt-9">
          <div className="mb-4 flex items-end justify-between">
            <div><p className="text-[10px] font-bold uppercase tracking-[.25em] text-red-400">◉ Experiences</p><h2 className="mt-1 text-xl font-black uppercase tracking-wide sm:text-2xl">Featured rooms</h2></div>
            <span className="text-[10px] uppercase tracking-widest text-neutral-500">{rooms.length} rooms</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {rooms.map((room, index) => (
              <button key={room.id} onClick={() => { setSelectedRoom(room); setNotice('Selected ' + room.name + '. Choose a character below to create a private session in this room.'); }} className={'group relative min-h-[155px] overflow-hidden rounded-xl border p-4 text-left transition ' + (selectedRoom?.id === room.id ? 'border-red-400 ring-1 ring-red-500/40' : 'border-white/10 hover:border-red-500/60') + ' bg-gradient-to-br ' + ART_STYLES[index % ART_STYLES.length]}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_18%,rgba(255,255,255,.15),transparent_32%),linear-gradient(160deg,transparent,rgba(0,0,0,.85))]" />
                <div className="relative flex h-full flex-col justify-between">
                  <span className="text-3xl">{['◈','◉','✧','♫','◎'][index % 5]}</span>
                  <div><h3 className="text-sm font-black uppercase">{room.name}</h3><p className="mt-1 text-[9px] uppercase tracking-widest text-neutral-300">{room.description}</p><p className="mt-3 text-[9px] font-bold uppercase tracking-widest text-red-300">{selectedRoom?.id === room.id ? 'Selected' : 'Explore room →'}</p></div>
                </div>
              </button>
            ))}
          </div>
          {catalogueStatus === 'setup' && <p className="mt-3 text-[10px] text-amber-300">Preview catalogue shown. The Studio database migration must be applied before rooms and characters are live.</p>}
        </section>

        <section className="mt-10">
          <div className="mb-4 flex items-end justify-between">
            <div><p className="text-[10px] font-bold uppercase tracking-[.25em] text-red-400">♡ Discover</p><h2 className="mt-1 text-xl font-black uppercase tracking-wide sm:text-2xl">Popular characters</h2></div>
            <span className="text-[10px] uppercase tracking-widest text-neutral-500">{personas.length} profiles</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
            {personas.map((persona, index) => (
              <article key={persona.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#100d11] transition hover:-translate-y-1 hover:border-red-500/50">
                <div className={'relative flex aspect-[4/5] items-end overflow-hidden bg-gradient-to-br ' + ART_STYLES[index % ART_STYLES.length]}>
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_32%,rgba(255,255,255,.22),transparent_30%),linear-gradient(180deg,transparent_35%,rgba(0,0,0,.9))]" />
                  {persona.avatarPath ? <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(' + persona.avatarPath + ')' }} /> : (
                    <div className="relative mx-auto mb-7 flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-black/20 text-4xl font-black text-white/80 shadow-[0_0_45px_rgba(255,255,255,.12)]">{initials(persona.name)}</div>
                  )}
                  <div className="relative z-10 w-full p-3"><h3 className="text-sm font-black uppercase tracking-wider">{persona.name}</h3><p className="mt-1 text-[9px] uppercase tracking-widest text-neutral-300">{persona.tagline}</p></div>
                </div>
                <div className="p-3">
                  <div className="flex flex-wrap gap-1">{persona.personalityTraits.slice(0,2).map((trait) => <span key={trait} className="rounded-full bg-white/5 px-2 py-1 text-[8px] text-neutral-300">{trait}</span>)}</div>
                  <button disabled={busy} onClick={() => void enterExperience(persona)} className="mt-3 w-full rounded border border-red-900/70 px-2 py-2 text-[9px] font-bold uppercase tracking-widest text-red-300 hover:bg-red-950/40 disabled:opacity-50">Choose character</button>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => setCreateMode('woman')} className="rounded-lg border border-red-700/70 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-200 hover:bg-red-950/40">＋ Create a woman</button>
            <button onClick={() => setCreateMode('man')} className="rounded-lg border border-blue-700/70 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-200 hover:bg-blue-950/40">＋ Create a man</button>
          </div>
        </section>

        <section className="mt-10 grid gap-3 md:grid-cols-3">
          <Link href="/ai" className="group relative min-h-[145px] overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-rose-950 via-[#2a101b] to-black p-5 hover:border-red-500/60"><p className="text-3xl">✧</p><h3 className="mt-5 text-sm font-black uppercase tracking-widest">AI experiences</h3><p className="mt-2 text-[9px] uppercase tracking-widest text-neutral-400">Guided learning · creative ideas · AI tools</p></Link>
          <Link href="/music" className="group relative min-h-[145px] overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-fuchsia-950 via-[#211126] to-black p-5 hover:border-red-500/60"><p className="text-3xl">♫</p><h3 className="mt-5 text-sm font-black uppercase tracking-widest">Listen & vibe</h3><p className="mt-2 text-[9px] uppercase tracking-widest text-neutral-400">Red Planet Music · playlists · artist releases</p></Link>
          <Link href="/members" className="group relative min-h-[145px] overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-red-950 via-[#241016] to-black p-5 hover:border-red-500/60"><p className="text-3xl">◎</p><h3 className="mt-5 text-sm font-black uppercase tracking-widest">Community</h3><p className="mt-2 text-[9px] uppercase tracking-widest text-neutral-400">Meet others · share · build together</p></Link>
        </section>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 text-[9px] uppercase tracking-[.2em] text-neutral-500">
          <span>RED PLANET STUDIO · FICTIONAL AI CHARACTERS</span>
          <span>Private by default · Human-reviewed publishing</span>
          <Link href="/" className="text-red-400 hover:text-white">Back to Red Planet ↗</Link>
        </footer>
      </div>

      {createMode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form onSubmit={createPersona} className="my-8 w-full max-w-lg rounded-2xl border border-red-900/70 bg-[#100c10] p-6 shadow-[0_0_80px_rgba(239,35,54,.18)]">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[.25em] text-red-400">Character creator</p><h2 className="mt-2 text-2xl font-black uppercase">Create a {createMode}</h2><p className="mt-2 text-xs text-neutral-400">Create an original fictional character. New characters are private drafts until reviewed.</p></div>
              <button type="button" onClick={() => setCreateMode(null)} aria-label="Close" className="rounded border border-white/15 px-3 py-2 text-sm">×</button>
            </div>
            <label className="mt-6 block text-[10px] font-bold uppercase tracking-widest text-neutral-300">Character name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={48} required className="mt-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm outline-none focus:border-red-500" placeholder="Give your character a name"/></label>
            <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-neutral-300">Tagline<input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={120} className="mt-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm outline-none focus:border-red-500" placeholder="A short introduction"/></label>
            <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-neutral-300">Personality traits<input value={traits} onChange={(e) => setTraits(e.target.value)} maxLength={200} required className="mt-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm outline-none focus:border-red-500" placeholder="curious, creative, thoughtful"/></label>
            <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-neutral-300">Interests<input value={interests} onChange={(e) => setInterests(e.target.value)} maxLength={200} className="mt-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm outline-none focus:border-red-500" placeholder="music, film, research"/></label>
            <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-neutral-300">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1200} rows={3} className="mt-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm outline-none focus:border-red-500" placeholder="Describe the fictional character and how they communicate."/></label>
            <button disabled={busy} type="submit" className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 text-xs font-black uppercase tracking-widest hover:bg-red-500 disabled:opacity-50">{busy ? 'Saving…' : 'Save private character'}</button>
            <p className="mt-3 text-[10px] leading-5 text-neutral-500">The first release supports general-audience fictional characters. Voice cloning, real-person impersonation and mature rooms are not enabled.</p>
          </form>
        </div>
      )}
    </main>
  );
}
