'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type MusicAccount = {
  id: string;
  artist_name: string;
  handle: string;
  biography: string | null;
  account_status: string;
  public_profile: boolean;
};
type MusicTrack = { id: string; title: string; track_number: number; duration_seconds: number | null; explicit_content: boolean };
type MusicNotification = {
  id: string;
  event_key: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
};
type Project = {
  id: string;
  title: string;
  project_type: 'single' | 'ep' | 'album';
  status: string;
  description: string | null;
  genre: string | null;
  release_date: string | null;
  rights_confirmed: boolean;
  ai_assistance_disclosed: boolean;
  submitted_at: string | null;
  reviewer_notes: string | null;
  created_at: string;
  label_name?: string | null;
  upc?: string | null;
  copyright_line?: string | null;
  cover_object_path?: string | null;
  tracks: MusicTrack[];
};

const panel = 'rounded-2xl border border-red-500/20 bg-[linear-gradient(145deg,rgba(127,29,29,0.12),rgba(9,9,14,0.92)_48%,rgba(7,7,12,0.98))] p-5 shadow-[0_0_30px_rgba(220,38,38,0.06)]';
const input = 'mt-2 w-full rounded-xl border border-red-500/20 bg-black/45 px-3 py-3 text-sm text-white focus:border-red-400/70 focus:outline-none focus:ring-1 focus:ring-red-500/20';
const label = 'block text-xs text-neutral-400';

async function readJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'The Music service could not complete this request.');
  return data;
}

export default function MusicStudioPage() {
  const [account, setAccount] = useState<MusicAccount | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [artistName, setArtistName] = useState('');
  const [handle, setHandle] = useState('');
  const [biography, setBiography] = useState('');
  const [projectForm, setProjectForm] = useState({
    title: '', projectType: 'single', genre: '', description: '', releaseDate: '',
    labelName: '', upc: '', copyrightLine: '',
    rightsConfirmed: false, aiAssistanceDisclosed: false, samplesDisclosure: '',
  });
  const [videoForm, setVideoForm] = useState({ projectId: '', title: '', description: '' });
  const [pricingProducts, setPricingProducts] = useState<Array<{ product_key: string; name: string; description: string; currency: string; price_minor: number | null }>>([]);
  const [pricingStatus, setPricingStatus] = useState('loading');
  const [notifications, setNotifications] = useState<MusicNotification[]>([]);
  const [preflight, setPreflight] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accountResponse, projectsResponse] = await Promise.all([
        fetch('/api/music/account', { cache: 'no-store' }),
        fetch('/api/music/projects', { cache: 'no-store' }),
      ]);
      const [accountData, projectData] = await Promise.all([
        readJson(accountResponse),
        readJson(projectsResponse),
      ]);
      setAccount(accountData.account ?? null);
      setProjects(Array.isArray(projectData.projects) ? projectData.projects : []);
      if (accountData.account) {
        try {
          const notificationResponse = await fetch('/api/music/notifications', { cache: 'no-store' });
          const notificationData = await notificationResponse.json().catch(() => ({}));
          setNotifications(notificationResponse.ok && Array.isArray(notificationData.notifications) ? notificationData.notifications : []);
        } catch {
          setNotifications([]);
        }
      } else {
        setNotifications([]);
      }
      try {
        const pricingResponse = await fetch('/api/music/pricing', { cache: 'no-store' });
        const pricingData = await readJson(pricingResponse);
        setPricingProducts(Array.isArray(pricingData.products) ? pricingData.products : []);
        setPricingStatus(typeof pricingData.status === 'string' ? pricingData.status : 'unavailable');
      } catch {
        setPricingProducts([]);
        setPricingStatus('unavailable');
      }
      if (accountData.account) {
        setArtistName(accountData.account.artist_name || '');
        setHandle(accountData.account.handle || '');
        setBiography(accountData.account.biography || '');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Music Studio could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function markNotificationRead(notificationId?: string) {
    try {
      const response = await fetch('/api/music/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notificationId ? { notificationId } : { markAllRead: true }),
      });
      await readJson(response);
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) =>
        !notificationId || item.id === notificationId ? { ...item, read_at: readAt } : item
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Music notifications could not be updated.');
    }
  }

  async function createMusicId(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/music/account', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistName, handle, biography }),
      });
      const data = await readJson(response);
      setAccount(data.account ?? null);
      setMessage(data.message || 'Music ID created.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Music ID could not be created.');
    } finally { setBusy(false); }
  }

  async function saveMusicId(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/music/account', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistName, handle, biography }),
      });
      await readJson(response);
      setMessage('Music ID profile saved.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Music ID could not be saved.');
    } finally { setBusy(false); }
  }

  async function createProject(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/music/projects', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(projectForm),
      });
      const data = await readJson(response);
      setMessage('Release project created. Add all tracks before submitting it for review.');
      setProjectForm({ title: '', projectType: 'single', genre: '', description: '', releaseDate: '', labelName: '', upc: '', copyrightLine: '', rightsConfirmed: false, aiAssistanceDisclosed: false, samplesDisclosure: '' });
      await refresh();
      if (data.project?.id) setVideoForm((current) => ({ ...current, projectId: data.project.id }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Release project could not be created.');
    } finally { setBusy(false); }
  }

  async function addTrack(event: FormEvent<HTMLFormElement>, project: Project) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError(''); setMessage('');
    const formData = new FormData(formElement);
    const title = String(formData.get('trackTitle') || '').trim();
    const isrc = String(formData.get('isrc') || '').trim();
    const file = formData.get('audioFile');
    if (!(file instanceof File) || !file.size) {
      setBusy(false); setError('Choose an audio master first.'); return;
    }
    try {
      const intentResponse = await fetch('/api/music/projects/upload-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, fileName: file.name, contentType: file.type, size: file.size, mediaType: 'audio' }),
      });
      const intent = await readJson(intentResponse);
      const upload = await fetch(intent.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type, 'x-upsert': 'false', 'cache-control': 'max-age=3600' },
        body: file,
      });
      if (!upload.ok) throw new Error('Private audio upload failed (' + upload.status + ').');
      const save = await fetch('/api/music/projects/tracks', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id, title, trackNumber: project.tracks.length + 1,
          audioObjectPath: intent.objectPath, mimeType: file.type, isrc: isrc || null,
        }),
      });
      await readJson(save);
      setMessage('Track uploaded privately and added to ' + project.title + '.');
      formElement.reset();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Track upload failed.');
    } finally { setBusy(false); }
  }

  async function prepareDistribution(project: Project, destination: 'spotify'|'apple_music'|'youtube_music') {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/music/distribution', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, destination }),
      });
      const data = await readJson(response);
      const missing = Array.isArray(data.preflight?.missing) ? data.preflight.missing.join(', ') : '';
      setPreflight((current) => ({ ...current, [project.id + ':' + destination]: missing || 'Metadata preflight passed; distributor access is still pending.' }));
      setMessage(data.message || 'Distribution preflight recorded.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Distribution preflight failed.');
    } finally { setBusy(false); }
  }

  async function uploadCover(event: FormEvent<HTMLFormElement>, project: Project) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const file = new FormData(formElement).get('coverFile');
    if (!(file instanceof File) || !file.size) {
      setError('Choose a cover image first.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const intentResponse = await fetch('/api/music/projects/upload-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, fileName: file.name, contentType: file.type, size: file.size, mediaType: 'cover' }),
      });
      const intent = await readJson(intentResponse);
      const upload = await fetch(intent.uploadUrl, {
        method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: file,
      });
      if (!upload.ok) throw new Error('Private cover upload failed (' + upload.status + ').');
      const save = await fetch('/api/music/projects', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, action: 'update', coverObjectPath: intent.objectPath }),
      });
      await readJson(save);
      setMessage('Private release artwork attached to ' + project.title + '.');
      formElement.reset();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cover artwork upload failed.');
    } finally { setBusy(false); }
  }

  async function submitProject(project: Project) {
    setBusy(true); setError(''); setMessage('');
    try {
      const requestSubmission = () => fetch('/api/music/projects', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, action: 'submit', rightsConfirmed: project.rights_confirmed }),
      });
      let response = await requestSubmission();
      let data = await response.json().catch(() => ({})) as { error?: string; message?: string; code?: string };
      if (response.status === 402 && data.code === 'MUSIC_PRICE_PENDING') {
        throw new Error(data.error || 'Submission pricing is awaiting Red Planet management approval. Your private release remains saved.');
      }
      if (response.status === 402 && data.code === 'MUSIC_PAYMENT_REQUIRED') {
        const checkoutResponse = await fetch('/api/music/checkout', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: project.id }),
        });
        const checkout = await checkoutResponse.json().catch(() => ({})) as { error?: string; code?: string; checkoutUrl?: string; alreadyPaid?: boolean };
        if (!checkoutResponse.ok) {
          throw new Error(checkout.error || 'The Music payment step is not available yet.');
        }
        if (checkout.alreadyPaid === true) {
          response = await requestSubmission();
          data = await response.json().catch(() => ({})) as { error?: string; message?: string; code?: string };
        } else if (typeof checkout.checkoutUrl === 'string' && checkout.checkoutUrl.startsWith('https://checkout.flutterwave.com/')) {
          setMessage('Opening secure Red Planet submission checkout…');
          window.location.assign(checkout.checkoutUrl);
          return;
        } else {
          throw new Error('The payment provider did not return a secure checkout link.');
        }
      }
      if (!response.ok) throw new Error(data.error || 'Release could not be submitted.');
      setMessage(data.message || 'Release submitted for review.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Release could not be submitted.');
    } finally { setBusy(false); }
  }

  async function uploadVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError(''); setMessage('');
    const formData = new FormData(formElement);
    const file = formData.get('videoFile');
    if (!(file instanceof File) || !file.size) { setBusy(false); setError('Choose a video file first.'); return; }
    try {
      const intentResponse = await fetch('/api/music/projects/upload-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: videoForm.projectId, fileName: file.name, contentType: file.type, size: file.size, mediaType: 'video' }),
      });
      const intent = await readJson(intentResponse);
      const upload = await fetch(intent.uploadUrl, {
        method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: file,
      });
      if (!upload.ok) throw new Error('Private video upload failed (' + upload.status + ').');
      const save = await fetch('/api/music/projects/videos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: videoForm.projectId, title: videoForm.title, description: videoForm.description, videoObjectPath: intent.objectPath, mimeType: file.type }),
      });
      await readJson(save);
      setMessage('Music video uploaded privately and sent for review.');
      setVideoForm({ projectId: '', title: '', description: '' });
      formElement.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Video upload failed.');
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_12%_0%,rgba(153,27,27,0.2),transparent_38%),radial-gradient(ellipse_at_88%_24%,rgba(8,145,178,0.08),transparent_30%),#07070b] px-5 py-10 pb-40 text-white md:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="relative overflow-hidden rounded-3xl border border-red-500/30 bg-[linear-gradient(120deg,rgba(69,10,10,0.86),rgba(7,7,12,0.96)_58%,rgba(8,47,73,0.32))] p-6 shadow-[0_0_55px_rgba(220,38,38,0.12)] sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-red-300">RED PLANET MUSIC · CREATOR SYSTEMS</p>
            <h1 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-5xl">Music Studio</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-300">Create your artist identity, build a personal release catalogue, upload private masters and submit music videos. Your artist workspace is separate from your listener library and other departments.</p>
            <div className="mt-5 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className="rounded-full border border-red-400/40 bg-red-500/10 px-3 py-1.5 text-red-200">Artist-owned catalogue</span>
              <span className="rounded-full border border-cyan-400/30 bg-cyan-400/5 px-3 py-1.5 text-cyan-200">Private uploads</span>
              <span className="rounded-full border border-amber-400/30 bg-amber-400/5 px-3 py-1.5 text-amber-200">Review before release</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/music/videos" className="rounded-xl border border-red-400/25 bg-red-950/30 px-4 py-2.5 text-sm hover:bg-red-900/30">Music Videos</Link>
            <Link href="/music/ai-studio" className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 px-4 py-2.5 text-sm hover:bg-cyan-900/30">AI Music Studio</Link>
            <Link href="/music" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:bg-white/5">Back to Music</Link>
          </div>
        </header>

        <section className={panel}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">Music submission pricing</p>
          <h2 className="mt-2 text-xl font-bold">Submission services are separate from AI subscriptions</h2>
          <p className="mt-2 text-sm text-neutral-400">{pricingStatus === 'awaiting_price_approval'
            ? 'Submission products are registered, but management has not approved final prices and terms. Checkout is disabled; no amount will be charged.'
            : pricingProducts.length
              ? 'Approved public submission products are listed below. Payment still requires the verified checkout and refund workflow.'
              : 'Pricing catalogue is not currently available.'}</p>
          {pricingProducts.length > 0 && <div className="mt-4 grid gap-3 md:grid-cols-2">{pricingProducts.map((product) => <div key={product.product_key} className="rounded-xl border border-white/10 p-4"><p className="font-semibold">{product.name}</p><p className="mt-1 text-xs text-neutral-400">{product.description}</p><p className="mt-3 text-sm">{product.price_minor && product.currency ? product.currency + ' ' + (product.price_minor / 100).toFixed(2) : 'Price pending approval'}</p></div>)}</div>}
        </section>

        {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm text-emerald-200">{message}</p>}
        {account && notifications.length > 0 && (
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-neonCyan">Artist activity</p>
                <h2 className="mt-1 text-lg font-bold">Release notifications</h2>
                <p className="mt-1 text-xs text-neutral-500">{notifications.filter((item) => !item.read_at).length} unread updates</p>
              </div>
              {notifications.some((item) => !item.read_at) && (
                <button type="button" onClick={() => void markNotificationRead()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-neutral-300 hover:text-white">Mark all as read</button>
              )}
            </div>
            <div className="mt-4 space-y-2">
              {notifications.slice(0, 8).map((item) => (
                <div key={item.id} className={'flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3 ' + (item.read_at ? 'border-white/5 bg-black/10' : 'border-neonCyan/25 bg-neonCyan/[0.04]')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      {!item.read_at && <span className="rounded-full bg-neonCyan/15 px-2 py-0.5 text-[9px] uppercase tracking-wider text-neonCyan">New</span>}
                    </div>
                    <p className="mt-1 text-xs leading-5 text-neutral-400">{item.message}</p>
                    <time className="mt-1 block text-[10px] text-neutral-600" dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
                  </div>
                  {!item.read_at && <button type="button" onClick={() => void markNotificationRead(item.id)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] text-neutral-400 hover:text-white">Mark read</button>}
                </div>
              ))}
            </div>
          </section>
        )}
        {loading && <section className={panel + ' text-sm text-neutral-400'}>Loading your Music workspace…</section>}

        {!loading && !account && (
          <section className={panel + ' max-w-2xl'}>
            <p className="text-xs uppercase tracking-widest text-marsRed">Create your Music ID</p>
            <h2 className="mt-2 text-2xl font-bold">One artist identity. Your own catalogue.</h2>
            <p className="mt-2 text-sm text-neutral-400">Create a Music ID for your artist or label workspace. It uses your verified RED PLANET sign-in but has its own music profile, releases and permissions. It does not grant access to other departments.</p>
            <p className="mt-2 text-xs text-neutral-400">Need a RED PLANET sign-in first? <Link href="/account" className="text-neonCyan underline">Sign in or create your account</Link>, then return here to create your Music ID.</p>
            <form onSubmit={createMusicId} className="mt-5 space-y-4">
              <label className={label}>Artist / label name<input required minLength={2} maxLength={120} value={artistName} onChange={(e) => setArtistName(e.target.value)} className={input} /></label>
              <label className={label}>Music ID handle<input required minLength={2} maxLength={40} value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/^@/, ''))} className={input} placeholder="yourartistname" /><span className="mt-1 block text-[11px] text-neutral-500">Your public handle will appear as @{handle || 'yourartistname'}</span></label>
              <label className={label}>Artist bio<textarea rows={3} maxLength={3000} value={biography} onChange={(e) => setBiography(e.target.value)} className={input} /></label>
              <button disabled={busy} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-bold disabled:opacity-50">{busy ? 'Creating Music ID…' : 'Create Music ID'}</button>
            </form>
          </section>
        )}

        {!loading && account && (
          <>
            <section className={panel}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-neonCyan">Music ID · @{account.handle}</p>
                  <h2 className="mt-2 text-2xl font-bold">{account.artist_name}</h2>
                  <p className="mt-1 text-sm text-neutral-400">{account.biography || 'Add a bio to introduce your music to listeners.'}</p>
                </div>
                <span className="rounded-full border border-emerald-400/30 px-3 py-1 text-[10px] uppercase text-emerald-300">{account.account_status}</span>
              </div>
              <form onSubmit={saveMusicId} className="mt-5 grid gap-4 md:grid-cols-3">
                <label className={label}>Artist name<input value={artistName} onChange={(e) => setArtistName(e.target.value)} className={input} maxLength={120} /></label>
                <label className={label}>Handle<input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/^@/, ''))} className={input} maxLength={40} /></label>
                <label className={label}>Biography<input value={biography} onChange={(e) => setBiography(e.target.value)} className={input} maxLength={3000} /></label>
                <div className="md:col-span-3"><button disabled={busy} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm disabled:opacity-50">Save Music ID</button></div>
              </form>
            </section>

            <section className={panel}>
              <p className="text-xs uppercase tracking-widest text-marsRed">Release builder</p>
              <h2 className="mt-2 text-2xl font-bold">Create a Single, EP or Album</h2>
              <p className="mt-2 text-sm text-neutral-400">Start a private draft, then upload each track in order. Multi-track EPs and albums are built as one release project.</p>
              <form onSubmit={createProject} className="mt-5 grid gap-4 md:grid-cols-2">
                <label className={label}>Release title<input required minLength={2} maxLength={180} value={projectForm.title} onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })} className={input} /></label>
                <label className={label}>Release type<select value={projectForm.projectType} onChange={(e) => setProjectForm({ ...projectForm, projectType: e.target.value })} className={input}><option value="single">Single</option><option value="ep">EP</option><option value="album">Album</option></select></label>
                <label className={label}>Genre<input maxLength={100} value={projectForm.genre} onChange={(e) => setProjectForm({ ...projectForm, genre: e.target.value })} className={input} placeholder="Afrobeats, hip-hop, R&B…" /></label>
                <label className={label}>Planned release date<input type="date" value={projectForm.releaseDate} onChange={(e) => setProjectForm({ ...projectForm, releaseDate: e.target.value })} className={input} /></label>
                <label className={label}>Label / self-releasing name<input maxLength={160} value={projectForm.labelName} onChange={(e) => setProjectForm({ ...projectForm, labelName: e.target.value })} className={input} /></label>
                <label className={label}>UPC / EAN<input inputMode="numeric" maxLength={13} value={projectForm.upc} onChange={(e) => setProjectForm({ ...projectForm, upc: e.target.value.replace(/[^0-9]/g,'').slice(0,13) })} className={input} placeholder="Optional until DSP delivery" /></label>
                <label className={label}>Copyright line<input maxLength={240} value={projectForm.copyrightLine} onChange={(e) => setProjectForm({ ...projectForm, copyrightLine: e.target.value })} className={input} placeholder="℗ 2026 Artist / Label" /></label>
                <label className={label + ' md:col-span-2'}>Release description<textarea rows={3} maxLength={4000} value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} className={input} /></label>
                <label className="flex items-start gap-3 text-xs text-neutral-300 md:col-span-2"><input type="checkbox" checked={projectForm.rightsConfirmed} onChange={(e) => setProjectForm({ ...projectForm, rightsConfirmed: e.target.checked })} className="mt-0.5" /> I own or control the rights to every recording, composition, sample, artwork and contributor element in this release.</label>
                <label className="flex items-start gap-3 text-xs text-neutral-300 md:col-span-2"><input type="checkbox" checked={projectForm.aiAssistanceDisclosed} onChange={(e) => setProjectForm({ ...projectForm, aiAssistanceDisclosed: e.target.checked })} className="mt-0.5" /> AI tools were used to create or materially edit this release.</label>
                <label className={label + ' md:col-span-2'}>Sample and third-party material notes<textarea rows={2} maxLength={2000} value={projectForm.samplesDisclosure} onChange={(e) => setProjectForm({ ...projectForm, samplesDisclosure: e.target.value })} className={input} /></label>
                <div className="md:col-span-2"><button disabled={busy} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-bold disabled:opacity-50">{busy ? 'Creating project…' : 'Create private release project'}</button></div>
              </form>
            </section>

            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-neonCyan">My catalogue</p><h2 className="mt-1 text-2xl font-bold">Release projects</h2></div><span className="text-xs text-neutral-500">{projects.length} project(s)</span></div>
              {projects.length === 0 ? <div className={panel + ' text-sm text-neutral-400'}>You have no release projects yet. Create a Single, EP or Album above.</div> : projects.map((project) => (
                <article key={project.id} className={panel + ' space-y-4'}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><p className="text-[10px] uppercase tracking-widest text-marsRed">{project.project_type} · {project.status.replaceAll('_',' ')}</p><h3 className="mt-1 text-xl font-bold">{project.title}</h3><p className="mt-1 text-xs text-neutral-500">{project.genre || 'Genre not set'} · {project.tracks.length} track(s)</p></div>
                    {project.status === 'draft' || project.status === 'needs_changes' ? <button disabled={busy || !project.rights_confirmed || project.tracks.length === 0} onClick={() => void submitProject(project)} className="rounded-xl bg-marsRed px-4 py-2.5 text-xs font-bold disabled:opacity-40">Submit for review</button> : <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase text-neutral-400">Locked for review</span>}
                  </div>
                  {project.reviewer_notes && <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">Reviewer notes: {project.reviewer_notes}</p>}
                  <div className="rounded-xl border border-white/5 bg-black/10 p-3 text-[10px] text-neutral-500">Label: {project.label_name || 'Not set'} · UPC/EAN: {project.upc || 'Not set'} · Copyright: {project.copyright_line || 'Not set'}</div>
                  {(project.status === 'draft' || project.status === 'needs_changes') && (
                    <form onSubmit={(event) => void uploadCover(event, project)} className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4 md:grid-cols-[1fr_auto] md:items-end">
                      <label className={label}>Cover artwork · JPEG, PNG or WebP · max 8 MB<input name="coverFile" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className={input} /></label>
                      <button disabled={busy} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold disabled:opacity-50">{project.cover_object_path ? 'Replace cover' : 'Upload cover'}</button>
                    </form>
                  )}
                  <div className="text-[10px] text-neutral-500">{project.cover_object_path ? 'Private cover artwork attached' : 'No cover artwork attached yet'}</div>
                  <div className="space-y-2">
                    {project.tracks.map((track) => <div key={track.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-white/5 bg-black/20 px-3 py-2 text-sm"><span>{String(track.track_number).padStart(2,'0')} · {track.title}</span><span className="text-xs text-neutral-500">{track.duration_seconds ? Math.floor(track.duration_seconds/60)+':'+String(track.duration_seconds%60).padStart(2,'0') : 'Duration pending'}</span></div>)}
                  </div>
                  {(project.status === 'draft' || project.status === 'needs_changes') && (
                    <form onSubmit={(event) => void addTrack(event, project)} className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
                      <label className={label}>Track title<input required name="trackTitle" maxLength={180} className={input} placeholder="Track title" /></label>
                      <label className={label}>ISRC (optional)<input name="isrc" maxLength={12} className={input} placeholder="CCXXXYYNNNNN" /></label>
                      <label className={label}>Audio master · MP3, WAV, FLAC, M4A etc. · max 50 MB<input required name="audioFile" type="file" accept=".mp3,.wav,.m4a,.mp4,.aac,.ogg,.flac,.webm,audio/*" className={input} /></label>
                      <button disabled={busy} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold disabled:opacity-50">Upload track #{project.tracks.length+1}</button>
                    </form>
                  )}
                  {(project.status === 'approved' || project.status === 'published') && (
                    <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
                      <p className="text-xs font-semibold text-neonCyan">External DSP distribution preflight</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} onClick={() => void prepareDistribution(project,'spotify')} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase disabled:opacity-50">Spotify</button>
                        <button type="button" disabled={busy} onClick={() => void prepareDistribution(project,'apple_music')} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase disabled:opacity-50">Apple Music</button>
                        <button type="button" disabled={busy} onClick={() => void prepareDistribution(project,'youtube_music')} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase disabled:opacity-50">YouTube Music</button>
                      </div>
                      {(['spotify','apple_music','youtube_music'] as const).map((destination) => preflight[project.id + ':' + destination] && <p key={destination} className="text-[11px] text-neutral-400">{destination.replaceAll('_',' ')}: {preflight[project.id + ':' + destination]}</p>)}
                      <p className="text-[10px] text-neutral-500">Preflight does not send files externally. A distributor contract, DDEX delivery and credentials are still required.</p>
                    </div>
                  )}
                  <p className="text-[11px] text-neutral-500">Submitting moves the project into the private editorial queue. Public streaming starts only after staff publish the approved release.</p>
                </article>
              ))}
            </section>

            <section className={panel}>
              <p className="text-xs uppercase tracking-widest text-marsRed">Music video uploads</p>
              <h2 className="mt-2 text-xl font-bold">Submit a video for review</h2>
              <p className="mt-1 text-sm text-neutral-400">Music videos are stored privately while reviewed. The current upload ceiling is 250 MB per file.</p>
              <form onSubmit={uploadVideo} className="mt-4 grid gap-3 md:grid-cols-2">
                <label className={label}>Video title<input required maxLength={180} value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} className={input} /></label>
                <label className={label}>Link to a release project<select required value={videoForm.projectId} onChange={(e) => setVideoForm({ ...videoForm, projectId: e.target.value })} className={input}><option value="">Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>
                <label className={label + ' md:col-span-2'}>Description<textarea rows={2} maxLength={5000} value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} className={input} /></label>
                <label className={label + ' md:col-span-2'}>Video file · MP4, WebM or MOV<input required name="videoFile" type="file" accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime" className={input} /></label>
                <div className="md:col-span-2"><button disabled={busy || !videoForm.title.trim()} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold disabled:opacity-50">Upload privately and submit video</button></div>
              </form>
            </section>
          </>
        )}
        <footer className="rounded-xl border border-white/10 p-4 text-xs leading-5 text-neutral-500">
          Red Planet currently plays approved tracks in its own catalogue. A release project does not automatically distribute to Spotify, Apple Music or YouTube Music. External DSP delivery needs an approved distribution partner, identifier/metadata checks and delivery credentials. Listener plays in Red Planet are first-party analytics, not official DSP royalty statements.
        </footer>
      </div>
    </main>
  );
}
