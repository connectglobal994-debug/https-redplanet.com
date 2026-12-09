'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect,useState } from 'react';

type MusicVideo={
  id:string;title:string;description:string|null;durationSeconds:number|null;mimeType:string|null;
  visibility:'public'|'unlisted';publishedAt:string|null;artist:string;artistHandle:string|null;videoUrl:string;
};

export default function MusicVideoWatchPage(){
  const params=useParams<{videoId:string}>();
  const videoId=params.videoId;
  const [video,setVideo]=useState<MusicVideo|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [shared,setShared]=useState(false);

  useEffect(()=>{
    let active=true;
    fetch('/api/music/videos?videoId='+encodeURIComponent(videoId),{cache:'no-store'})
      .then(async response=>{
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.error||'This video is unavailable.');
        if(active)setVideo(data.video??null);
      })
      .catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'This video is unavailable.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[videoId]);

  async function share(){
    try{
      await navigator.clipboard.writeText(window.location.href);
      setShared(true);
    }catch{
      setError('Copy the video URL from your browser address bar to share it.');
    }
  }

  return <main className="min-h-screen bg-obsidian px-5 py-10 text-white md:px-8">
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/music/videos" className="text-xs text-neonCyan underline">← All Music Videos</Link>
        <Link href="/music" className="rounded-xl border border-white/15 px-4 py-2 text-xs">Music Library</Link>
      </header>
      {loading&&<div className="rounded-2xl border border-white/10 p-6 text-sm text-neutral-400">Loading video…</div>}
      {error&&<p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
      {video&&<>
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
          <video controls autoPlay={false} playsInline preload="metadata" src={video.videoUrl} className="max-h-[75vh] w-full bg-black" />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black sm:text-4xl">{video.title}</h1>
            <p className="mt-2 text-sm text-neutral-400">{video.artist}{video.artistHandle?' · @'+video.artistHandle:''}</p>
            {video.description&&<p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-neutral-300">{video.description}</p>}
            <p className="mt-3 text-[10px] uppercase tracking-wider text-neutral-600">Published on Red Planet</p>
          </div>
          <button onClick={()=>void share()} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs uppercase">{shared?'Link copied':'Share video'}</button>
        </div>
      </>}
    </div>
  </main>;
}
