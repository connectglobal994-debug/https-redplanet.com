'use client';

import Link from 'next/link';
import MusicStudioCommand from '@/components/MusicStudioCommand';
import styles from '@/components/MusicStudioCommand.module.css';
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

const input=styles.field;
const label=styles.label;
const panel=styles.panel;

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

  return <main className={styles.workspace}>
    <div className={styles.container}>
      <MusicStudioCommand
        mode="ai"
        accountLabel={loading ? 'Checking reference library…' : error ? 'Library access not verified' : 'Reference library'}
        primaryHref="#add-reference"
        primaryLabel="Add reference"
        secondaryHref="#private-references"
        secondaryLabel="Open library"
        metrics={[
          { label: 'Your references', value: loading || error ? '—' : assets.length },
          { label: 'Training candidates', value: loading || error ? '—' : assets.filter((asset) => asset.usage_scope === 'team_training_candidate').length },
          { label: 'Approved team files', value: loading || error ? '—' : shared.length },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neonCyan/20 bg-neonCyan/[0.04] px-4 py-3 text-xs text-neutral-300">
        <span>Private reference storage and consented review. Model training and generation are not connected.</span>
        <Link href="/admin/music-ai-training" className="text-neonCyan underline">Staff training review</Link>
      </div>

      <section id="add-reference" className={panel}>
        <h2 className="text-xl font-bold">Add AI Music reference material</h2>
        <form onSubmit={(event)=>void uploadAsset(event)} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className={label}>Asset title<input required minLength={2} maxLength={180} value={title} onChange={(e)=>setTitle(e.target.value)} className={input} placeholder="e.g. Afro-fusion drum palette" /></label>
          <label className={label}>Asset type<select value={assetType} onChange={(e)=>setAssetType(e.target.value)} className={input}>
            <option value="beat">Beat / instrumental</option><option value="stem">Stem / loop</option><option value="reference_audio">Reference audio</option><option value="lyrics">Lyrics / writing</option><option value="style_guide">Style guide</option><option value="prompt_notes">Prompt notes</option>
          </select></label>
          <label className={label+' md:col-span-2'}>Description / context<textarea rows={3} maxLength={3000} value={description} onChange={(e)=>setDescription(e.target.value)} className={input} placeholder="Describe the sound, tempo, instruments, mood or intended creative use." /></label>
          <label className={label+' md:col-span-2'}>Reference file · audio MP3/WAV/M4A/FLAC/OGG, TXT/MD or PDF · max 100 MB<input required name="referenceFile" type="file" accept=".mp3,.wav,.m4a,.mp4,.flac,.ogg,.txt,.md,.pdf,audio/*,text/plain,application/pdf" className={input} /></label>
          <label className="flex items-start gap-3 text-xs text-neutral-300 md:col-span-2"><input type="checkbox" checked={rightsConfirmed} onChange={(e)=>setRightsConfirmed(e.target.checked)} className="mt-0.5" /> I own or have permission to store this recording, composition, writing or reference file.</label>
          <div className="rounded-xl border border-white/10 p-4 md:col-span-2">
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

      <section id="private-references" className={panel}>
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

      <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-6 text-neutral-300">
        <strong className="text-white">Training status:</strong> files are stored privately or entered into a consented team-review queue. They are not automatically fed to a model, and this feature does not claim a model has learned from them. Real model training, fine-tuning or generation with uploaded reference audio requires a supported music-model provider, its server-side credentials and a verified ingestion API. Those provider connections are not configured yet.
      </section>
    </div>
  </main>;
}
