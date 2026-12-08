'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type MusicVideo={
  id:string;title:string;description:string|null;durationSeconds:number|null;mimeType:string|null;
  visibility:'public'|'unlisted';publishedAt:string|null;artist:string;artistHandle:string|null;videoUrl:string;
};

const panel='rounded-2xl border border-white/10 bg-white/[0.03] p-4';

export default function MusicVideosPage(){
  const [videos,setVideos]=useState<MusicVideo[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try{
      const response=await fetch('/api/music/videos',{cache:'no-store'});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Music videos are unavailable.');
      setVideos(Array.isArray(data.videos)?data.videos:[]);
    }catch(cause){
      setError(cause instanceof Error?cause.message:'Music video catalogue is unavailable.');
    }finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);

  async function share(video:MusicVideo){
    const url=window.location.origin+'/music/videos/'+video.id;
    try{
      await navigator.clipboard.writeText(url);
      setMessage('Video link copied.');
    }catch{
      setMessage(url);
    }
  }

  return <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
    <div className="mx-auto max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music</p>
          <h1 className="mt-2 text-3xl font-black uppercase sm:text-5xl">Music Videos</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Official videos and visual releases published by artists on Red Planet.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/music/studio" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Artist Studio</Link>
          <Link href="/music" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Music Library</Link>
        </div>
      </header>
      {message&&<p role="status" className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-neutral-300">{message}</p>}
      {error&&<p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
      {loading&&<div className={panel+' text-sm text-neutral-400'}>Loading published music videos…</div>}
      {!loading&&videos.length===0&&!error&&<div className={panel+' py-16 text-center'}>
        <p className="text-lg font-semibold">No public music videos yet</p>
        <p className="mt-2 text-sm text-neutral-400">Approved videos appear here after a Red Planet editor publishes them.</p>
      </div>}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {videos.map(video=><article key={video.id} className={panel+' space-y-3'}>
          <Link href={'/music/videos/'+video.id} className="block overflow-hidden rounded-xl bg-black">
            <video src={video.videoUrl} className="aspect-video w-full object-contain" preload="metadata" muted playsInline />
          </Link>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={'/music/videos/'+video.id} className="font-bold text-white hover:text-neonCyan">{video.title}</Link>
              <p className="mt-1 text-xs text-neutral-400">{video.artist}{video.artistHandle?' · @'+video.artistHandle:''}</p>
              {video.description&&<p className="mt-2 line-clamp-2 text-xs leading-5 text-neutral-500">{video.description}</p>}
            </div>
            <button onClick={()=>void share(video)} className="shrink-0 rounded-lg border border-white/15 px-3 py-2 text-[10px] uppercase">Share</button>
          </div>
          <p className="text-[10px] uppercase tracking-wider text-neutral-600">Published {video.publishedAt?new Date(video.publishedAt).toLocaleDateString():'on Red Planet'}</p>
        </article>)}
      </div>
    </div>
  </main>;
}
