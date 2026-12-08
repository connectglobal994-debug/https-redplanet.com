'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type Tab = 'memory' | 'pins' | 'library' | 'plugins' | 'charts';
type MemoryItem = { id:string; label:string; memory_category:string; content:string; use_in_ai_context:boolean; status:string };
type PinItem = { id:string; conversation_id:string; label:string|null; created_at:string };
type LibraryItem = { id:string; original_filename:string; item_type:string; mime_type:string; byte_size:number; title:string|null; tags:string[]; processing_status:string };
type PluginItem = { plugin_key:string; display_name:string; category:string; description:string; connection_type:string; risk_tier:string; enabled:boolean; availability:string; connection:{status:string} };
type ArtifactItem = { id:string; artifact_type:string; title:string; payload:Record<string,unknown>; created_at:string };

function formatBytes(value:number) {
  if (!Number.isFinite(value) || value < 0) return '—';
  if (value < 1024) return value + ' B';
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
  return (value / (1024 * 1024)).toFixed(1) + ' MB';
}

function chartRows(payload:Record<string,unknown>) {
  if (!Array.isArray(payload.data)) return [];
  return payload.data.filter((row): row is {label:string;value:number} =>
    typeof row === 'object' && row !== null
    && typeof (row as {label?:unknown}).label === 'string'
    && typeof (row as {value?:unknown}).value === 'number'
    && Number.isFinite((row as {value:number}).value)
  ).slice(0, 30);
}

function MiniChart({ artifact }: { artifact:ArtifactItem }) {
  const rows = chartRows(artifact.payload);
  if (!rows.length) return <p className="text-xs text-neutral-500">Chart data unavailable or invalid.</p>;
  const max = Math.max(1, ...rows.map((row) => Math.max(0, row.value)));
  return (
    <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
      <svg viewBox="0 0 520 190" role="img" aria-label={artifact.title + ' bar chart'} className="w-full">
        <line x1="12" y1="160" x2="508" y2="160" stroke="currentColor" opacity=".35" />
        {rows.map((row, index) => {
          const slot = 496 / rows.length;
          const barWidth = Math.max(5, Math.min(42, slot * .62));
          const height = Math.max(2, (Math.max(0, row.value) / max) * 130);
          return (
            <g key={row.label + index}>
              <rect x={12 + index * slot + (slot - barWidth) / 2} y={160 - height} width={barWidth} height={height} rx="4" fill="#46d7e8" opacity=".82" />
              <text x={12 + index * slot + slot / 2} y="178" fontSize="10" textAnchor="middle" fill="currentColor">{row.label.slice(0, 9)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AIWorkspacePage() {
  const [tab, setTab] = useState<Tab>('memory');
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [pins, setPins] = useState<PinItem[]>([]);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [plugins, setPlugins] = useState<PluginItem[]>([]);
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>([]);
  const [memoryLabel, setMemoryLabel] = useState('');
  const [memoryCategory, setMemoryCategory] = useState('preference');
  const [memoryContent, setMemoryContent] = useState('');
  const [memoryConsent, setMemoryConsent] = useState(false);
  const [memoryUseInAI, setMemoryUseInAI] = useState(false);
  const [chartTitle, setChartTitle] = useState('');
  const [chartJson, setChartJson] = useState('[{"label":"Jan","value":12},{"label":"Feb","value":18},{"label":"Mar","value":15}]');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sessionResponse = await fetch('/api/account/session', { cache:'no-store' });
      const session = await sessionResponse.json();
      setAuthenticated(session.authenticated === true);
      if (!session.authenticated) {
        setMemories([]); setPins([]); setLibrary([]); setPlugins([]); setArtifacts([]);
        return;
      }
      const [memoryResponse,pinsResponse,libraryResponse,pluginsResponse,artifactsResponse] = await Promise.all([
        fetch('/api/ai/memory',{cache:'no-store'}),
        fetch('/api/ai/pins',{cache:'no-store'}),
        fetch('/api/ai/library',{cache:'no-store'}),
        fetch('/api/ai/plugins',{cache:'no-store'}),
        fetch('/api/ai/artifacts',{cache:'no-store'}),
      ]);
      const [memoryData,pinsData,libraryData,pluginsData,artifactsData] = await Promise.all([
        memoryResponse.json(),pinsResponse.json(),libraryResponse.json(),pluginsResponse.json(),artifactsResponse.json(),
      ]);
      const failed = [memoryResponse,pinsResponse,libraryResponse,pluginsResponse,artifactsResponse].find((response)=>!response.ok);
      if (failed) {
        const data = [memoryData,pinsData,libraryData,pluginsData,artifactsData][[memoryResponse,pinsResponse,libraryResponse,pluginsResponse,artifactsResponse].indexOf(failed)];
        throw new Error(data?.error || 'Some AI workspace services are not ready. Apply the AI workspace migration to the correct Supabase project.');
      }
      setMemories(Array.isArray(memoryData.items)?memoryData.items:[]);
      setPins(Array.isArray(pinsData.pins)?pinsData.pins:[]);
      setLibrary(Array.isArray(libraryData.items)?libraryData.items:[]);
      setPlugins(Array.isArray(pluginsData.plugins)?pluginsData.plugins:[]);
      setArtifacts(Array.isArray(artifactsData.items)?artifactsData.items:[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the AI workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(()=>{ void load(); },[load]);

  async function saveMemory(event:FormEvent) {
    event.preventDefault();
    if (!memoryConsent) { setError('Confirm that you want this information stored in your private account.'); return; }
    setSaving(true); setError(''); setMessage('');
    try {
      const response=await fetch('/api/ai/memory',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          label:memoryLabel,category:memoryCategory,content:memoryContent,
          consentConfirmed:memoryConsent,useInAIContext:memoryUseInAI,
        }),
      });
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not save memory.');
      setMemoryLabel('');setMemoryContent('');setMemoryConsent(false);setMemoryUseInAI(false);
      setMessage('Saved to your private AI memory.'); await load();
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not save memory.'); }
    finally { setSaving(false); }
  }

  async function removeMemory(id:string) {
    setSaving(true);setError('');setMessage('');
    try {
      const response=await fetch('/api/ai/memory/'+id,{method:'DELETE'});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not delete memory.');
      setMemories((items)=>items.filter((item)=>item.id!==id));
      setMessage('Memory deleted from your account.');
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not delete memory.'); }
    finally { setSaving(false); }
  }

  async function removePin(id:string) {
    setSaving(true);setError('');setMessage('');
    try {
      const response=await fetch('/api/ai/pins?id='+encodeURIComponent(id),{method:'DELETE'});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not remove pin.');
      setPins((items)=>items.filter((item)=>item.id!==id));
      setMessage('Conversation unpinned.');
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not remove pin.'); }
    finally { setSaving(false); }
  }

  async function removeLibraryItem(id:string) {
    setSaving(true);setError('');setMessage('');
    try {
      const response=await fetch('/api/ai/library?id='+encodeURIComponent(id),{method:'DELETE'});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not remove library item.');
      setLibrary((items)=>items.filter((item)=>item.id!==id));
      setMessage('Removed from the library. The original private conversation attachment remains stored.');
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not remove library item.'); }
    finally { setSaving(false); }
  }

  async function saveChart(event:FormEvent) {
    event.preventDefault();setSaving(true);setError('');setMessage('');
    try {
      const parsed=JSON.parse(chartJson);
      if(!Array.isArray(parsed)||parsed.length<1||parsed.length>30||parsed.some((row)=>typeof row?.label!=='string'||typeof row?.value!=='number'||!Number.isFinite(row.value))) {
        throw new Error('Chart data must be a JSON array of 1–30 {label, value} rows using numeric values.');
      }
      const response=await fetch('/api/ai/artifacts',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({artifactType:'chart',title:chartTitle,payload:{chartType:'bar',data:parsed}}),
      });
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not save chart.');
      setChartTitle('');setMessage('Chart saved to your AI workspace.');
      await load();
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not save chart.'); }
    finally { setSaving(false); }
  }

  async function removeArtifact(id:string) {
    setSaving(true);setError('');setMessage('');
    try {
      const response=await fetch('/api/ai/artifacts?id='+encodeURIComponent(id),{method:'DELETE'});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not delete artifact.');
      setArtifacts((items)=>items.filter((item)=>item.id!==id));
      setMessage('Saved item deleted.');
    } catch(cause) { setError(cause instanceof Error?cause.message:'Could not delete artifact.'); }
    finally { setSaving(false); }
  }

  const counts=useMemo(()=>({memory:memories.length,pins:pins.length,library:library.length,plugins:plugins.length,charts:artifacts.length}),[memories,pins,library,plugins,artifacts]);

  const tabs: {id:Tab;label:string;count:number}[]=[
    {id:'memory',label:'Personal memory',count:counts.memory},
    {id:'pins',label:'Pinned chats',count:counts.pins},
    {id:'library',label:'Library',count:counts.library},
    {id:'plugins',label:'Plugins',count:counts.plugins},
    {id:'charts',label:'Charts & saves',count:counts.charts},
  ];

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/ai" className="text-sm text-cyan-300 hover:text-white">← Back to Red Planet AI</Link>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[.24em] text-cyan-300">Red Planet / AI Workspace</p>
            <h1 className="mt-2 text-3xl font-semibold md:text-5xl">Your private workspace</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Keep selected memories, useful files, pinned conversations, model connectors and saved charts in one place. You control what is stored and what is sent to an AI provider.</p>
          </div>
          <button type="button" onClick={()=>void load()} disabled={loading} className="rounded-xl border border-white/15 px-4 py-2 text-sm disabled:opacity-40">{loading?'Refreshing…':'Refresh'}</button>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-300">{message}</p>}

        {!authenticated && !loading ? (
          <section className="mt-8 rounded-2xl border border-white/10 p-6">
            <h2 className="text-xl font-semibold">Sign in to your Red Planet account</h2>
            <p className="mt-2 text-sm text-neutral-400">Your private memories, library and saved work are only available to you.</p>
            <Link href="/account" className="mt-4 inline-flex rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold">Sign in / create account</Link>
          </section>
        ) : (
          <>
            <nav className="mt-8 flex flex-wrap gap-2 border-b border-white/10 pb-3" aria-label="AI workspace sections">
              {tabs.map((item)=>(
                <button key={item.id} type="button" onClick={()=>setTab(item.id)} className={`rounded-xl px-3 py-2 text-xs font-semibold ${tab===item.id?'bg-cyan-300 text-slate-950':'border border-white/10 text-neutral-300 hover:border-cyan-300/40'}`}>
                  {item.label} <span className="ml-1 opacity-70">{item.count}</span>
                </button>
              ))}
            </nav>

            {loading ? <p className="py-8 text-sm text-neutral-400">Loading your private workspace…</p> : null}

            {!loading && tab==='memory' && (
              <section className="grid gap-6 py-6 lg:grid-cols-[.95fr_1.05fr]">
                <form onSubmit={saveMemory} className="space-y-4 rounded-2xl border border-white/10 bg-white/[.025] p-5">
                  <h2 className="text-lg font-semibold">Save a memory</h2>
                  <p className="text-xs leading-5 text-neutral-400">This is account memory, not model training. Store non-sensitive preferences, active project context or learning goals only.</p>
                  <label className="block text-xs text-neutral-400">Label<input value={memoryLabel} onChange={(e)=>setMemoryLabel(e.target.value)} required maxLength={120} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white" placeholder="e.g. Preferred writing style"/></label>
                  <label className="block text-xs text-neutral-400">Category<select value={memoryCategory} onChange={(e)=>setMemoryCategory(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white"><option value="preference">Preference</option><option value="project_context">Project context</option><option value="learning_goal">Learning goal</option><option value="working_style">Working style</option><option value="general_fact">General fact</option></select></label>
                  <label className="block text-xs text-neutral-400">What should Red Planet remember?<textarea value={memoryContent} onChange={(e)=>setMemoryContent(e.target.value)} required maxLength={2000} rows={4} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white" placeholder="Write a short non-sensitive fact or preference."/></label>
                  <label className="flex items-start gap-2 text-xs text-neutral-300"><input type="checkbox" checked={memoryConsent} onChange={(e)=>setMemoryConsent(e.target.checked)} className="mt-0.5"/><span>I consent to storing this memory in my private Red Planet account. I can edit or delete it later.</span></label>
                  <label className="flex items-start gap-2 text-xs text-neutral-300"><input type="checkbox" checked={memoryUseInAI} onChange={(e)=>setMemoryUseInAI(e.target.checked)} className="mt-0.5"/><span>Allow this memory to be included in my future AI model prompts when relevant. This is optional.</span></label>
                  <button type="submit" disabled={saving||!memoryConsent} className="rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-40">{saving?'Saving…':'Save memory'}</button>
                </form>
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Saved memories ({memories.length})</h2>
                  {memories.length===0?<p className="rounded-xl border border-white/10 p-4 text-sm text-neutral-500">No memories saved yet.</p>:memories.map((item)=>(
                    <article key={item.id} className="rounded-xl border border-white/10 bg-white/[.025] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.label}</p><p className="mt-1 text-[10px] uppercase text-cyan-300">{item.memory_category} · {item.use_in_ai_context?'included in AI context':'stored only'}</p></div><button type="button" disabled={saving} onClick={()=>void removeMemory(item.id)} className="text-xs text-red-300 underline">Delete</button></div>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-neutral-300">{item.content}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {!loading && tab==='pins' && (
              <section className="space-y-3 py-6">
                <h2 className="text-lg font-semibold">Pinned conversations</h2>
                {pins.length===0?<p className="rounded-xl border border-white/10 p-4 text-sm text-neutral-500">No pinned chats. Use “Pin chat” in the assistant to save one here.</p>:pins.map((pin)=>(
                  <article key={pin.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
                    <div><p className="font-semibold">{pin.label||'Pinned conversation'}</p><p className="mt-1 text-[10px] text-neutral-500">{pin.conversation_id} · {new Date(pin.created_at).toLocaleString()}</p></div>
                    <div className="flex gap-2"><Link href="/ai" className="rounded-lg border border-white/15 px-3 py-2 text-xs">Open AI</Link><button type="button" disabled={saving} onClick={()=>void removePin(pin.id)} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-red-300">Unpin</button></div>
                  </article>
                ))}
              </section>
            )}

            {!loading && tab==='library' && (
              <section className="space-y-3 py-6">
                <h2 className="text-lg font-semibold">Personal library</h2>
                <p className="text-xs leading-5 text-neutral-400">Files are stored privately. Save an uploaded conversation attachment to this index after confirming you own it or have permission to use it.</p>
                {library.length===0?<p className="rounded-xl border border-white/10 p-4 text-sm text-neutral-500">Your library is empty. Upload a file in AI chat and save it to the library.</p>:library.map((item)=>(
                  <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
                    <div><p className="font-semibold">{item.title||item.original_filename}</p><p className="mt-1 text-xs text-neutral-400">{item.original_filename} · {item.mime_type} · {formatBytes(item.byte_size)}</p><p className="mt-1 text-[10px] uppercase text-cyan-300">{item.item_type} · {item.processing_status}</p></div>
                    <button type="button" disabled={saving} onClick={()=>void removeLibraryItem(item.id)} className="text-xs text-red-300 underline">Remove from library</button>
                  </article>
                ))}
              </section>
            )}

            {!loading && tab==='plugins' && (
              <section className="space-y-3 py-6">
                <h2 className="text-lg font-semibold">AI plugins & connections</h2>
                <p className="text-xs leading-5 text-neutral-400">Built-in tools and third-party connectors are listed separately. External accounts require OAuth consent and least-privilege permissions; no provider passwords are stored in the plugin catalogue.</p>
                <div className="grid gap-3 md:grid-cols-2">
                  {plugins.map((plugin)=>(
                    <article key={plugin.plugin_key} className="rounded-xl border border-white/10 bg-white/[.025] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{plugin.display_name}</h3><span className="rounded-full border border-white/15 px-2 py-1 text-[9px] uppercase text-neutral-300">{plugin.availability.replace('_',' ')}</span></div>
                      <p className="mt-2 text-xs leading-5 text-neutral-400">{plugin.description}</p>
                      <p className="mt-3 text-[10px] uppercase tracking-wider text-neutral-500">{plugin.category} · {plugin.connection_type} · {plugin.risk_tier} · {plugin.connection.status.replace('_',' ')}</p>
                    </article>
                  ))}
                </div>
                <p className="rounded-xl border border-amber-400/20 p-3 text-xs leading-5 text-amber-200">Google Drive, Gmail, Slack, GitHub and Notion are catalogue entries only until their OAuth apps, callback URLs, scopes and secret vault are configured. They are not connected.</p>
              </section>
            )}

            {!loading && tab==='charts' && (
              <section className="grid gap-6 py-6 lg:grid-cols-[.9fr_1.1fr]">
                <form onSubmit={saveChart} className="space-y-4 rounded-2xl border border-white/10 bg-white/[.025] p-5">
                  <h2 className="text-lg font-semibold">Create a chart</h2>
                  <p className="text-xs leading-5 text-neutral-400">Paste structured data. Charts are saved in your private workspace and are not published externally.</p>
                  <label className="block text-xs text-neutral-400">Chart title<input value={chartTitle} onChange={(e)=>setChartTitle(e.target.value)} required maxLength={180} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white" placeholder="Monthly performance"/></label>
                  <label className="block text-xs text-neutral-400">Data (JSON array of label/value rows)<textarea value={chartJson} onChange={(e)=>setChartJson(e.target.value)} required rows={7} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 p-3 font-mono text-xs text-white"/></label>
                  <button type="submit" disabled={saving} className="rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-40">{saving?'Saving…':'Save chart'}</button>
                </form>
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Saved charts & artifacts ({artifacts.length})</h2>
                  {artifacts.length===0?<p className="rounded-xl border border-white/10 p-4 text-sm text-neutral-500">No charts or saved artifacts yet.</p>:artifacts.map((artifact)=>(
                    <article key={artifact.id} className="rounded-xl border border-white/10 p-4">
                      <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">{artifact.title}</p><p className="mt-1 text-[10px] uppercase text-cyan-300">{artifact.artifact_type}</p></div><button type="button" disabled={saving} onClick={()=>void removeArtifact(artifact.id)} className="text-xs text-red-300 underline">Delete</button></div>
                      {artifact.artifact_type==='chart'?<MiniChart artifact={artifact}/>:<pre className="mt-3 max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 text-[10px] text-neutral-400">{JSON.stringify(artifact.payload,null,2)}</pre>}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
