'use client';
import {useEffect,useRef} from 'react';
type PlaybackStatus='waiting'|'playing'|'paused'|'error';
export default function TVVideoPlayer({source,poster,live,onStatus}:{source:string;poster?:string;live:boolean;onStatus:(status:PlaybackStatus)=>void}){
 const ref=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
   const video=ref.current;
   if(!video||!live)return;
   let cancelled=false;
   let destroy:undefined|(()=>void);
   const native=video.canPlayType('application/vnd.apple.mpegurl');
   if(native){video.src=source;video.load();}
   else {
     void import('hls.js').then(({default:Hls})=>{
       if(cancelled)return;
       if(!Hls.isSupported()){onStatus('error');return;}
       const hls=new Hls({enableWorker:false});
       destroy=()=>hls.destroy();
       hls.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal)onStatus('error');});
       hls.loadSource(source);hls.attachMedia(video);
     }).catch(()=>{if(!cancelled)onStatus('error');});
   }
   return ()=>{cancelled=true;destroy?.();video.removeAttribute('src');video.load();};
 },[live,source,onStatus]);
 return <video ref={ref} src={live?undefined:source} poster={poster} controls preload="metadata" playsInline className="w-full h-full object-contain" onPlaying={()=>onStatus('playing')} onPause={()=>onStatus('paused')} onError={()=>onStatus('error')}/>;
}
