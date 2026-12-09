'use client';

import Link from 'next/link';
import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';

type Channel = {
  id: string; title: string; slug: string; category: string; description: string | null;
  channel_type: string; status: string; stream_url: string | null;
};
type Program = {
  id: string; channel_id: string; title: string; description: string | null;
  media_asset_id: string | null; poster_asset_id: string | null; program_type: string;
  status: string; scheduled_at: string | null; published_at: string | null;
};
type Asset = {
  id: string; media_type: string; original_filename: string; mime_type: string;
  byte_size: number; visibility: string; moderation_status: string; created_at: string;
};

const field = 'mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-neonCyan';
const label = 'block text-xs text-neutral-400';
const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function TVStudioPage() {
  const [channels,setChannels]=useState<Channel[]>([]);
  const [programs,setPrograms]=useState<Program[]>([]);
  const [assets,setAssets]=useState<Asset[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('Loading TV Studio…');
  const [error,setError]=useState('');
  const [previewUrls,setPreviewUrls]=useState<Record<string,string>>({});
  const [channel,setChannel]=useState({title:'',slug:'',description:'',category:'Red Planet Originals',channelType:'on_demand',streamUrl:''});
  const [program,setProgram]=useState({channelId:'',title:'',description:'',programType:'episode',mediaAssetId:'',posterAssetId:'',scheduledAt:''});

  const refresh=useCallback(async()=>{
    setLoading(true);setError('');
    try{
      const response=await fetch('/api/tv/studio',{cache:'no-store'});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'TV Studio access is unavailable.');
      setChannels(Array.isArray(data.channels)?data.channels:[]);
      setPrograms(Array.isArray(data.programs)?data.programs:[]);
      setAssets(Array.isArray(data.assets)?data.assets:[]);
      setMessage('TV Studio records are up to date.');
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not load TV Studio.');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);

  function changeChannel(key:string,value:string){setChannel(v=>({...v,[key]:value}));}
  function changeProgram(key:string,value:string){setProgram(v=>({...v,[key]:value}));}

  async function createChannel(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      const response=await fetch('/api/tv/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create_channel',...channel})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Channel could not be saved.');
      setChannel({title:'',slug:'',description:'',category:'Red Planet Originals',channelType:'on_demand',streamUrl:''});
      setMessage(data.message||'Channel draft saved.');await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'Channel could not be saved.');}
    finally{setBusy(false);}
  }

  async function createProgram(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      const response=await fetch('/api/tv/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create_program',...program,scheduledAt:program.scheduledAt?new Date(program.scheduledAt).toISOString():null})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Programme could not be saved.');
      setProgram(v=>({...v,title:'',description:'',mediaAssetId:'',posterAssetId:'',scheduledAt:''}));
      setMessage(data.message||'Programme draft saved.');await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'Programme could not be saved.');}
    finally{setBusy(false);}
  }

  async function uploadFile(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];if(!file)return;
    setBusy(true);setError('');setMessage('Creating a private TV upload…');
    try{
      const prepare=await fetch('/api/tv/media/upload-url',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fileName:file.name,contentType:file.type,size:file.size})});
      const signed=await prepare.json().catch(()=>({}));
      if(!prepare.ok)throw new Error(signed.error||'TV upload could not be prepared.');
      setMessage('Uploading media to private storage…');
      const uploaded=await fetch(signed.uploadUrl,{method:'PUT',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file});
      if(!uploaded.ok)throw new Error('The private TV media upload failed ('+uploaded.status+').');
      const register=await fetch('/api/tv/media/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({objectPath:signed.objectPath,fileName:file.name,contentType:file.type,declaredSize:file.size})});
      const result=await register.json().catch(()=>({}));
      if(!register.ok)throw new Error(result.error||'The uploaded TV file could not be registered.');
      setMessage(result.message||'TV media uploaded for review.');
      await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'TV upload failed.');}
    finally{setBusy(false);event.target.value='';}
  }

  async function patch(action:string,id:string,decision?:string){
    setBusy(true);setError('');setMessage('');
    try{
      const response=await fetch('/api/tv/studio',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,decision})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'TV Studio update failed.');
      setMessage(data.message||'TV Studio update saved.');await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:'TV Studio update failed.');}
    finally{setBusy(false);}
  }

  async function previewMedia(id:string){
    setBusy(true);setError('');setMessage('Creating a temporary private preview link…');
    try{
      const response=await fetch('/api/tv/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preview_media',id})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Media preview is unavailable.');
      setPreviewUrls(current=>({...current,[id]:data.previewUrl}));
      setMessage('Private media preview ready for 15 minutes.');
    }catch(cause){setError(cause instanceof Error?cause.message:'Media preview is unavailable.');}
    finally{setBusy(false);}
  }

  const approvedVideos=assets.filter(a=>a.media_type==='video'&&a.moderation_status==='approved'&&a.visibility==='public');
  const approvedImages=assets.filter(a=>a.media_type==='image'&&a.moderation_status==='approved'&&a.visibility==='public');
  const pending=assets.filter(a=>a.moderation_status==='pending');

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet TV · Broadcast operations</p><h1 className="mt-3 text-4xl font-semibold md:text-5xl">TV Studio.</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">Create channels, upload original video, preview private media, review assets and prepare programmes. Content reaches public playback only after media review and an explicit programme publish.</p></div>
          <Link href="/tv" className="rounded-xl border border-white/15 px-4 py-3 text-sm hover:bg-white/5">Open TV catalogue</Link>
        </div>
        {error&&<p role="alert" className="mt-6 rounded-xl border border-red-400/25 bg-red-400/5 p-4 text-sm text-red-100">{error}</p>}
        {message&&<p role="status" className="mt-5 text-xs text-neutral-400">{message}</p>}
        {loading?<p className="mt-8 text-sm text-neutral-400">Loading TV Studio…</p>:(
          <>
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-xl font-semibold">Create a channel</h2>
                <form onSubmit={createChannel} className="mt-4 grid gap-3">
                  <label className={label}>Channel name<input required minLength={2} maxLength={160} value={channel.title} onChange={e=>changeChannel('title',e.target.value)} className={field}/></label>
                  <label className={label}>URL slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={channel.slug} onChange={e=>changeChannel('slug',e.target.value)} placeholder="red-planet-originals" className={field}/></label>
                  <label className={label}>Description<textarea rows={3} maxLength={2000} value={channel.description} onChange={e=>changeChannel('description',e.target.value)} className={field}/></label>
                  <label className={label}>Category<input value={channel.category} onChange={e=>changeChannel('category',e.target.value)} className={field}/></label>
                  <label className={label}>Channel type<select value={channel.channelType} onChange={e=>changeChannel('channelType',e.target.value)} className={field}><option value="on_demand">On demand</option><option value="scheduled">Scheduled</option><option value="live">Live stream</option></select></label>
                  {channel.channelType==='live'&&<label className={label}>HTTPS HLS playback URL<input type="url" required value={channel.streamUrl} onChange={e=>changeChannel('streamUrl',e.target.value)} placeholder="https://…/index.m3u8" className={field}/><span className="mt-1 block text-[11px] text-neutral-500">Use a provider-approved playback URL. Keep the channel private until playback and rights are checked.</span></label>}
                  <button disabled={busy} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy?'Saving…':'Save channel draft'}</button>
                </form>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-xl font-semibold">Upload private TV media</h2>
                <p className="mt-2 text-sm leading-6 text-neutral-400">Accepted: MP4, WebM, MOV, JPEG, PNG and WebP. Videos up to 50 MB, images up to 10 MB. Files are registered as private and pending review.</p>
                <label className="mt-5 block text-xs text-neutral-400">Choose original media<input type="file" accept="video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp" onChange={uploadFile} disabled={busy} className="mt-3 block w-full text-sm text-white file:mr-4 file:rounded-lg file:border-0 file:bg-white/10 file:px-4 file:py-3 file:text-white"/></label>
                <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-neutral-300">Pending media review</p><p className="mt-2 text-2xl font-semibold">{pending.length}</p><p className="mt-1 text-xs text-neutral-500">Awaiting TV Producer review</p></div>
              </section>
            </div>

            <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-semibold">Media moderation</h2>
              <div className="mt-4 space-y-3">
                {assets.map(asset=><article key={asset.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
                  <div><h3 className="text-sm font-semibold">{asset.original_filename}</h3><p className="mt-1 text-xs text-neutral-500">{pretty(asset.media_type)} · {asset.mime_type} · {(asset.byte_size/1024/1024).toFixed(1)} MB</p><p className="mt-1 text-[10px] uppercase tracking-widest text-neutral-500">{asset.moderation_status} · {asset.visibility}</p></div>
                  <div className="flex flex-wrap gap-2">
                    {asset.moderation_status==='pending'&&<button disabled={busy} onClick={()=>void previewMedia(asset.id)} className="rounded-lg border border-white/20 px-3 py-2 text-xs disabled:opacity-50">Preview privately</button>}
                    {asset.moderation_status==='pending'&&<button disabled={busy} onClick={()=>void patch('moderate_media',asset.id,'approve')} className="rounded-lg border border-emerald-400/25 px-3 py-2 text-xs text-emerald-200 disabled:opacity-50">Approve</button>}
                    {asset.moderation_status==='pending'&&<button disabled={busy} onClick={()=>void patch('moderate_media',asset.id,'reject')} className="rounded-lg border border-white/15 px-3 py-2 text-xs disabled:opacity-50">Reject</button>}
                    {previewUrls[asset.id]&&<a href={previewUrls[asset.id]} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-neonCyan/25 px-3 py-2 text-xs text-neonCyan">Open 15-minute preview ↗</a>}
                  </div>
                </article>)}
                {assets.length===0&&<p className="text-sm text-neutral-500">No TV media has been uploaded yet.</p>}
              </div>
            </section>

            <section className="mt-8 grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-xl font-semibold">Create a programme</h2>
                <form onSubmit={createProgram} className="mt-4 grid gap-3">
                  <label className={label}>Channel<select required value={program.channelId} onChange={e=>changeProgram('channelId',e.target.value)} className={field}><option value="">Choose a channel</option>{channels.map(c=><option key={c.id} value={c.id}>{c.title} · {pretty(c.status)}</option>)}</select></label>
                  <label className={label}>Programme title<input required minLength={2} maxLength={180} value={program.title} onChange={e=>changeProgram('title',e.target.value)} className={field}/></label>
                  <label className={label}>Description<textarea rows={3} maxLength={4000} value={program.description} onChange={e=>changeProgram('description',e.target.value)} className={field}/></label>
                  <label className={label}>Programme type<select value={program.programType} onChange={e=>changeProgram('programType',e.target.value)} className={field}>{['episode','film','music_video','sports','talent','documentary','live_event','other'].map(v=><option key={v} value={v}>{pretty(v)}</option>)}</select></label>
                  {program.programType!=='live_event'&&<label className={label}>Approved video<select required value={program.mediaAssetId} onChange={e=>changeProgram('mediaAssetId',e.target.value)} className={field}><option value="">Select approved TV video</option>{approvedVideos.map(a=><option key={a.id} value={a.id}>{a.original_filename}</option>)}</select></label>}
                  <label className={label}>Approved poster (optional)<select value={program.posterAssetId} onChange={e=>changeProgram('posterAssetId',e.target.value)} className={field}><option value="">No poster</option>{approvedImages.map(a=><option key={a.id} value={a.id}>{a.original_filename}</option>)}</select></label>
                  <label className={label}>Planned release time (optional; publishing remains manual)<input type="datetime-local" value={program.scheduledAt} onChange={e=>changeProgram('scheduledAt',e.target.value)} className={field}/></label>
                  <button disabled={busy||!channels.length} className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy?'Saving…':'Save programme draft'}</button>
                </form>
              </section>
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h2 className="text-xl font-semibold">Channels & programmes</h2>
                <div className="mt-4 space-y-4">
                  {channels.map(c=><article key={c.id} className="rounded-xl border border-white/10 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{c.title}</h3><p className="mt-1 text-xs text-neutral-500">/{c.slug} · {pretty(c.channel_type)}</p></div><span className="text-[10px] uppercase tracking-widest text-neutral-400">{pretty(c.status)}</span></div>{c.status==='draft'&&(c.channel_type==='live'||programs.some(p=>p.channel_id===c.id))&&<button disabled={busy} onClick={()=>void patch('publish_channel',c.id)} className="mt-3 rounded-lg bg-marsRed px-3 py-2 text-xs font-semibold disabled:opacity-50">Publish channel</button>}<div className="mt-4 space-y-2">{programs.filter(p=>p.channel_id===c.id).map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/20 p-3"><div><p className="text-sm font-medium">{p.title}</p><p className="mt-1 text-[10px] uppercase tracking-widest text-neutral-500">{pretty(p.program_type)} · {pretty(p.status)}</p></div>{p.status!=='published'&&c.status==='published'&&<button disabled={busy} onClick={()=>void patch('publish_program',p.id)} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] disabled:opacity-50">Publish programme</button>}</div>)}</div></article>)}
                  {channels.length===0&&<p className="text-sm text-neutral-500">No channels yet. Create the first channel above.</p>}
                </div>
              </section>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
