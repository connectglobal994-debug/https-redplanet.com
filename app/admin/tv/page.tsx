'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

type TVChannel = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  channel_type: string;
  status: string;
};

type TVStream = {
  id: string;
  channel_id: string;
  provider: string;
  provider_stream_id: string;
  playback_id: string;
  playback_url: string;
  status: string;
  test_mode: boolean;
  last_event_at: string | null;
};

type ProvisionedStream = {
  streamKey: string;
  ingestUrl: string;
  playbackUrl: string;
  testMode: boolean;
  streamKeyHandling: string;
};

export default function AdminTVPage() {
  const [channels, setChannels] = useState<TVChannel[]>([]);
  const [streams, setStreams] = useState<TVStream[]>([]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('news');
  const [productionMode, setProductionMode] = useState(false);
  const [confirmProduction, setConfirmProduction] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [provisioned, setProvisioned] = useState<ProvisionedStream | null>(null);
  const [copied, setCopied] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [channelsResponse, streamsResponse] = await Promise.all([
        fetch('/api/admin/tv/channels', { cache: 'no-store' }),
        fetch('/api/admin/tv/live-streams', { cache: 'no-store' }),
      ]);
      const channelsData = await channelsResponse.json();
      const streamsData = await streamsResponse.json();
      if (!channelsResponse.ok) throw new Error(channelsData.error || 'Could not load TV channels.');
      if (!streamsResponse.ok) throw new Error(streamsData.error || 'Could not load live stream records.');
      setChannels(Array.isArray(channelsData.channels) ? channelsData.channels : []);
      setStreams(Array.isArray(streamsData.streams) ? streamsData.streams : []);
      setNotice('TV operations are connected.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'TV operations could not be loaded. Sign in as an administrator.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function createChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('channel');
    setNotice('');
    try {
      const response = await fetch('/api/admin/tv/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, slug, description, category }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Channel creation failed.');
      setTitle('');
      setSlug('');
      setDescription('');
      setNotice('Published live channel created. You can provision its test stream below.');
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Channel creation failed.');
    } finally {
      setBusy('');
    }
  }

  async function createStream(channelId: string) {
    setBusy(channelId);
    setNotice('');
    setProvisioned(null);
    try {
      const response = await fetch('/api/admin/tv/live-streams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          productionMode,
          confirmProduction,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Mux stream provisioning failed.');
      setProvisioned({
        streamKey: data.streamKey,
        ingestUrl: data.ingestUrl,
        playbackUrl: data.playbackUrl,
        testMode: data.testMode,
        streamKeyHandling: data.streamKeyHandling,
      });
      setNotice(data.testMode
        ? 'Mux test stream provisioned. The stream key is shown once below.'
        : 'Production Mux stream provisioned. The stream key is shown once below.');
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Mux stream provisioning failed.');
    } finally {
      setBusy('');
    }
  }

  async function copyValue(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied('Clipboard permission unavailable. Select and copy the value manually.');
    }
  }

  const streamByChannel = new Map(streams.map((stream) => [stream.channel_id, stream]));

  return (
    <main className="min-h-screen bg-[#08090d] px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.28em] text-red-300">Red Planet · Broadcast Operations</p>
            <h1 className="mt-3 text-3xl font-black uppercase sm:text-4xl">Live TV Control</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Create a live channel, provision its Mux ingest endpoint and monitor the verified provider state. Stream keys are returned once and are never saved by Red Planet.</p>
          </div>
          <button type="button" onClick={() => void refresh()} className="rounded-lg border border-white/15 px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:border-red-400">Refresh catalogue</button>
        </header>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-red-300">01 · Channel setup</p>
          <h2 className="mt-2 text-xl font-bold">Create a published live channel</h2>
          <form onSubmit={createChannel} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-xs text-neutral-400">Channel title
              <input required minLength={3} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Red Planet News Network" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-red-500"/>
            </label>
            <label className="text-xs text-neutral-400">Channel slug
              <input required maxLength={80} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="rnn-live" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-red-500"/>
            </label>
            <label className="text-xs text-neutral-400">Category
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white">
                <option value="news">News</option><option value="music">Music</option><option value="culture">Culture</option><option value="entertainment">Entertainment</option><option value="education">Education</option><option value="community">Community</option><option value="general">General</option>
              </select>
            </label>
            <label className="text-xs text-neutral-400">Description
              <input maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Live broadcasts and editorial programming" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-red-500"/>
            </label>
            <div className="sm:col-span-2">
              <button disabled={busy !== ''} className="rounded-lg bg-red-600 px-5 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-red-500 disabled:opacity-50">{busy === 'channel' ? 'Creating…' : 'Create live channel'}</button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-red-300">02 · Provider setup</p>
          <h2 className="mt-2 text-xl font-bold">Mux RTMPS broadcast streams</h2>
          <p className="mt-2 text-xs leading-5 text-neutral-400">Test mode is the default. Mux test streams are watermarked and limited to five minutes. A live stream becomes playable only after Mux reports it active through a verified webhook.</p>
          <div className="mt-5 flex flex-wrap items-start gap-4">
            <label className="flex items-center gap-2 text-xs text-neutral-300">
              <input type="checkbox" checked={productionMode} onChange={(e) => { setProductionMode(e.target.checked); setConfirmProduction(false); }} className="accent-red-500"/>
              Request a production stream
            </label>
            {productionMode ? (
              <label className="flex items-start gap-2 text-xs leading-5 text-amber-200">
                <input type="checkbox" checked={confirmProduction} onChange={(e) => setConfirmProduction(e.target.checked)} className="mt-1 accent-amber-500"/>
                I understand production streams may incur provider charges and should only be provisioned for an approved broadcast.
              </label>
            ) : null}
          </div>
          <div className="mt-5 space-y-3">
            {channels.map((channel) => {
              const stream = streamByChannel.get(channel.id);
              return (
                <article key={channel.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{channel.title}</h3>
                      <p className="mt-1 text-[10px] uppercase tracking-widest text-neutral-500">{channel.slug} · {channel.category} · {channel.status}</p>
                    </div>
                    {stream ? (
                      <span className={'rounded-full border px-3 py-1 text-[9px] uppercase tracking-widest ' + (stream.status === 'active' ? 'border-emerald-400/40 text-emerald-300' : 'border-amber-400/30 text-amber-200')}>
                        {stream.status} · {stream.test_mode ? 'test' : 'production'}
                      </span>
                    ) : (
                      <button type="button" disabled={busy !== '' || !channel.status || channel.status !== 'published'} onClick={() => void createStream(channel.id)} className="rounded-lg bg-red-700 px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-red-600 disabled:opacity-50">
                        {busy === channel.id ? 'Provisioning…' : 'Provision Mux stream'}
                      </button>
                    )}
                  </div>
                  {stream ? <p className="mt-3 break-all text-[10px] text-neutral-400">Playback: {stream.playback_url}</p> : null}
                </article>
              );
            })}
            {channels.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 p-5 text-xs text-neutral-500">Create a channel above to provision its first live stream.</p> : null}
          </div>
        </section>

        {provisioned ? (
          <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-emerald-300">{provisioned.testMode ? 'Mux test stream created' : 'Production stream created'}</p>
            <h2 className="mt-2 text-xl font-bold">Configure OBS Studio</h2>
            <p className="mt-2 text-xs leading-5 text-neutral-300">OBS → Settings → Stream → Service: Custom. Copy the server URL and stream key below. Keep the stream key private; anyone who has it can broadcast to this channel.</p>
            <div className="mt-5 grid gap-4">
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="flex items-center justify-between gap-3"><span className="text-[9px] uppercase tracking-widest text-neutral-500">Server (RTMPS)</span><button onClick={() => void copyValue('server', provisioned.ingestUrl)} className="text-[10px] font-bold text-emerald-300">Copy</button></div>
                <code className="mt-2 block break-all text-xs text-white">{provisioned.ingestUrl}</code>
              </div>
              <div className="rounded-xl border border-amber-400/20 bg-black/40 p-4">
                <div className="flex items-center justify-between gap-3"><span className="text-[9px] uppercase tracking-widest text-amber-200">One-time stream key</span><button onClick={() => void copyValue('key', provisioned.streamKey)} className="text-[10px] font-bold text-amber-200">Copy key</button></div>
                <code className="mt-2 block break-all text-xs text-white">{provisioned.streamKey}</code>
                <p className="mt-3 text-[10px] text-amber-200">{provisioned.streamKeyHandling} Refreshing this page will remove it from the screen.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <span className="text-[9px] uppercase tracking-widest text-neutral-500">HLS playback</span>
                <code className="mt-2 block break-all text-xs text-neutral-300">{provisioned.playbackUrl}</code>
              </div>
            </div>
            {copied ? <p role="status" className="mt-3 text-xs text-emerald-200">{copied === 'server' ? 'Ingest URL copied.' : copied === 'key' ? 'Stream key copied.' : copied}</p> : null}
          </section>
        ) : null}

        {notice ? <p role="status" className="rounded-xl border border-white/10 bg-black/40 p-4 text-xs text-neutral-300">{notice}</p> : null}
      </div>
    </main>
  );
}
