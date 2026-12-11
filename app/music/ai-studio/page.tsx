'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type Asset={
  id:string;title:string;asset_type:string;file_name:string;mime_type:string;file_size_bytes:number;
  description:string|null;usage_scope:string;rights_confirmed:boolean;training_consent:boolean;
  status:string;provider_sync_status:string;created_at:string;preview_url?:string|null;
};
type SharedAsset={
  id:string;title:string;asset_type:string;file_name:string;mime_type:string;description:string|null;
  usage_scope:string;status:string;provider_sync_status:string;created_at:string;
};

const input='mt-2 w-full rounded-xl border border-red-500/20 bg-black/45 px-3 py-3 text-sm text-white focus:border-red-400/70 focus:outline-none focus:ring-1 focus:ring-red-500/20';
const label='block text-xs text-neutral-400';
const panel='rounded-2xl border border-red-500/20 bg-[linear-gradient(145deg,rgba(127,29,29,0.13),rgba(10,10,16,0.92)_48%,rgba(8,8,12,0.98))] p-5 shadow-[0_0_32px_rgba(220,38,38,0.06)]';

async function readJson(response:Response){
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'AI Music Studio request failed.');
  return data;
}

export default function MusicAiStudioPage(){
  const [assets,setAssets]=useState<Asset[]>([]);
  const [shared,setShared]=useState<SharedAsset[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [title,setTitle]=useState('');
  const [assetType,setAssetType]=useState('beat');
  const [description,setDescription]=useState('');
  const [usageScope,setUsageScope]=useState('private_reference');
  const [rightsConfirmed,setRightsConfirmed]=useState(false);
  const [trainingConsent,setTrainingConsent]=useState(false);

  const refresh=useCallback(async()=>{
    setLoading(true);setError('');
    try{
      const response=await fetch('/api/music/ai-studio/assets',{cache:'no-store'});
      const data=await readJson(response);
      setAssets(Array.isArray(data.assets)?data.assets:[]);
      setShared(Array.isArray(data.sharedLibrary)?data.sharedLibrary:[]);
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not load the AI Music reference library.');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);

  async function uploadAsset(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const file=new FormData(form).get('referenceFile');
    if(!(file instanceof File)||!file.size){setError('Choose a beat, stem, reference audio or guide file first.');return;}
    if(!rightsConfirmed){setError('Confirm you own or have permission to store this material.');return;}
    if(usageScope==='team_training_candidate'&&!trainingConsent){setError('Explicit training and team-sharing consent is required for shared candidates.');return;}
    setBusy(true);setError('');setMessage('');
    const assetId=crypto.randomUUID();
    try{
      const intentResponse=await fetch('/api/music/ai-studio/upload-url',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({assetId,fileName:file.name,contentType:file.type,size:file.size,assetType}),
      });
      const intent=await readJson(intentResponse);
      const uploaded=await fetch(intent.uploadUrl,{
        method:'PUT',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file,
      });
      if(!uploaded.ok)throw new Error('Private reference upload failed ('+uploaded.status+').');
      const saved=await fetch('/api/music/ai-studio/assets',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          assetId,title,assetType,fileName:file.name,mimeType:file.type,fileSizeBytes:file.size,
          objectPath:intent.objectPath,description,usageScope,rightsConfirmed,trainingConsent,
        }),
      });
      const data=await readJson(saved);
      setMessage(data.message||'Reference asset saved.');
      setTitle('');setDescription('');setRightsConfirmed(false);setTrainingConsent(false);
      setUsageScope('private_reference');form.reset();
      await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'Reference upload failed.');}
    finally{setBusy(false);}
  }

  async function removeAsset(asset:Asset){
    if(!window.confirm('Delete this private reference file from your Music AI library?'))return;
    setError('');setMessage('');
    try{
      const response=await fetch('/api/music/ai-studio/assets',{
        method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({assetId:asset.id}),
      });
      await readJson(response);
      setMessage('Private reference removed.');
      await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'Reference could not be removed.');}
  }

  return <main className="min-h-screen bg-[radial-gradient(ellipse_at_12%_0%,rgba(153,27,27,0.22),transparent_38%),radial-gradient(ellipse_at_88%_24%,rgba(8,145,178,0.10),transparent_30%),#07070b] px-5 py-10 pb-40 text-white md:px-8">
    <div className="mx-auto max-w-6xl space-y-7">
      <header className="relative overflow-hidden rounded-3xl border border-red-500/30 bg-[linear-gradient(120deg,rgba(69,10,10,0.86),rgba(7,7,12,0.96)_58%,rgba(8,47,73,0.34))] p-6 shadow-[0_0_55px_rgba(220,38,38,0.12)] sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-red-300">RED PLANET MUSIC · CREATOR SYSTEMS</p>
          <h1 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-5xl">AI Music Studio</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-300">Build your own private sound library with beats, stems, reference audio, lyrics and style guides. Keep personal material private or send explicitly consented references to the team review desk.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <span className="rounded-full border border-red-400/40 bg-red-500/10 px-3 py-1.5 text-red-200">01 · Personal library</span>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-400/5 px-3 py-1.5 text-cyan-200">02 · Rights-aware references</span>
            <span className="rounded-full border border-amber-400/30 bg-amber-400/5 px-3 py-1.5 text-amber-200">03 · Generation provider not connected</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/music-ai-training" className="rounded-xl border border-red-400/30 bg-red-950/40 px-4 py-2.5 text-sm hover:bg-red-900/40">Training review desk</Link>
          <Link href="/music/studio" className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 px-4 py-2.5 text-sm hover:bg-cyan-900/30">Release Studio</Link>
          <Link href="/music" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:bg-white/5">Music home</Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-red-500/20 bg-black/35 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-300">01 · Your library</p>
          <h2 className="mt-2 text-lg font-bold">Private sounds</h2>
          <p className="mt-1 text-xs leading-5 text-neutral-400">Upload and preview your own recordings, beats and stems.</p>
        </article>
        <article className="rounded-2xl border border-cyan-400/20 bg-black/35 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200">02 · Team references</p>
          <h2 className="mt-2 text-lg font-bold">Consent-led sharing</h2>
          <p className="mt-1 text-xs leading-5 text-neutral-400">Share only what you have rights to and explicitly submit for review.</p>
        </article>
        <article className="rounded-2xl border border-amber-400/20 bg-black/35 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200">03 · Generation</p>
          <h2 className="mt-2 text-lg font-bold">Provider connection pending</h2>
          <p className="mt-1 text-xs leading-5 text-neutral-400">This workspace stores source material; it does not yet generate music.</p>
        </article>
      </section>

      <section className={panel}>
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-red-300">Creator intake · private by default</p>
        <h2 className="mt-2 text-xl font-bold">Add music source material</h2>
        <form onSubmit={(event)=>void uploadAsset(event)} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className={label}>Asset title<input required minLength={2} maxLength={180} value={title} onChange={(e)=>setTitle(e.target.value)} className={input} placeholder="e.g. Afro-fusion drum palette" /></label>
          <label className={label}>Asset type<select value={assetType} onChange={(e)=>setAssetType(e.target.value)} className={input}>
            <option value="beat">Beat / instrumental</option><option value="stem">Stem / loop</option><option value="reference_audio">Reference audio</option><option value="lyrics">Lyrics / writing</option><option value="style_guide">Style guide</option><option value="prompt_notes">Prompt notes</option>
          </select></label>
          <label className={label+' md:col-span-2'}>Description / context<textarea rows={3} maxLength={3000} value={description} onChange={(e)=>setDescription(e.target.value)} className={input} placeholder="Describe the sound, tempo, instruments, mood or intended creative use." /></label>
          <label className={label+' md:col-span-2'}>Reference file · audio MP3/WAV/M4A/FLAC/OGG, TXT/MD or PDF · max 100 MB<input required name="referenceFile" type="file" accept=".mp3,.wav,.m4a,.mp4,.flac,.ogg,.txt,.md,.pdf,audio/*,text/plain,application/pdf" className={input} /></label>
          <label className="flex items-start gap-3 text-xs text-neutral-300 md:col-span-2"><input type="checkbox" checked={rightsConfirmed} onChange={(e)=>setRightsConfirmed(e.target.checked)} className="mt-0.5" /> I own or have permission to store this recording, composition, writing or reference file.</label>
          <div className="rounded-xl border border-red-500/20 bg-red-950/10 p-4 md:col-span-2">
            <label className={label}>Usage scope<select value={usageScope} onChange={(e)=>setUsageScope(e.target.value)} className={input}>
              <option value="private_reference">Private reference — only my Music account</option><option value="team_training_candidate">Team training candidate — submit for Red Planet review</option>
            </select></label>
            {usageScope==='team_training_candidate'&&<label className="mt-4 flex items-start gap-3 text-xs text-neutral-300"><input type="checkbox" checked={trainingConsent} onChange={(e)=>setTrainingConsent(e.target.checked)} className="mt-0.5" /> I explicitly consent to this rights-cleared material being shared with Red Planet's approved Music AI workflow as a training candidate.</label>}
          </div>
          <div className="md:col-span-2"><button disabled={busy||!rightsConfirmed||(usageScope==='team_training_candidate'&&!trainingConsent)} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-bold disabled:opacity-40">{busy?'Uploading securely…':'Save reference material'}</button></div>
        </form>
      </section>

      {error&&<p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
      {message&&<p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm text-emerald-200">{message}</p>}

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-marsRed">Your library</p><h2 className="mt-1 text-xl font-bold">Private references & review status</h2></div><button onClick={()=>void refresh()} disabled={loading} className="rounded-lg border border-white/15 px-3 py-2 text-xs">Refresh</button></div>
        {loading?<p className="mt-4 text-sm text-neutral-400">Loading references…</p>:assets.length===0?<p className="mt-4 text-sm text-neutral-400">No reference files saved yet.</p>:<div className="mt-4 space-y-3">{assets.map((asset)=><article key={asset.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{asset.title}</h3><p className="mt-1 text-xs text-neutral-400">{asset.asset_type.replaceAll('_',' ')} · {asset.file_name} · {(asset.file_size_bytes/1024/1024).toFixed(1)} MB</p><p className="mt-1 text-[10px] uppercase tracking-wide text-neonCyan">{asset.status.replaceAll('_',' ')} · provider {asset.provider_sync_status.replaceAll('_',' ')}</p></div>{['private_reference','needs_changes','rejected','archived'].includes(asset.status)&&<button onClick={()=>void removeAsset(asset)} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase">Delete</button>}</div>
          {asset.description&&<p className="mt-2 text-xs text-neutral-400">{asset.description}</p>}
          {asset.preview_url&&asset.mime_type.startsWith('audio/')&&<audio controls preload="none" src={asset.preview_url} className="mt-3 w-full" aria-label={'Preview '+asset.title} />}
          {asset.preview_url&&asset.mime_type==='application/pdf'&&<a href={asset.preview_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-neonCyan underline">Open private PDF</a>}
          {asset.usage_scope==='team_training_candidate'&&<p className="mt-2 text-xs text-neutral-500">Rights confirmed: {asset.rights_confirmed?'yes':'no'} · Training consent: {asset.training_consent?'yes':'no'}</p>}
        </article>)}</div>}
      </section>

      <section className={panel}>
        <p className="text-xs uppercase tracking-widest text-neonCyan">Red Planet shared Music AI library</p>
        <h2 className="mt-1 text-xl font-bold">Approved team references</h2>
        {shared.length===0?<p className="mt-3 text-sm text-neutral-400">No team training references have been approved yet.</p>:<div className="mt-4 space-y-2">{shared.map((asset)=><div key={asset.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="font-semibold text-sm">{asset.title}</p><p className="mt-1 text-xs text-neutral-400">{asset.asset_type.replaceAll('_',' ')} · {asset.file_name}</p><p className="mt-1 text-[10px] uppercase text-neonCyan">Shared reference · provider {asset.provider_sync_status.replaceAll('_',' ')}</p></div>)}</div>}
      </section>

      <section className="rounded-2xl border border-amber-400/25 bg-[linear-gradient(120deg,rgba(120,53,15,0.12),rgba(7,7,12,0.94))] p-5 text-sm leading-6 text-neutral-300">
        <strong className="text-white">Training status:</strong> files are stored privately or entered into a consented team-review queue. They are not automatically fed to a model, and this feature does not claim a model has learned from them. Real model training, fine-tuning or generation with uploaded reference audio requires a supported music-model provider, its server-side credentials and a verified ingestion API. Those provider connections are not configured yet.
      </section>
    </div>
  </main>;
}
