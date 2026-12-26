'use client';
import {useEffect,useRef,useState} from 'react';

export default function VoiceRecorder({disabled,onAttach}:{disabled:boolean;onAttach:(file:File)=>Promise<void>}){
  const recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const mounted=useRef(true),localUrl=useRef<string|null>(null);
  const [recording,setRecording]=useState(false),[starting,setStarting]=useState(false),[preview,setPreview]=useState<{url:string;file:File}|null>(null),[status,setStatus]=useState('');
  function stopTracks(){stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(timer.current)clearTimeout(timer.current);timer.current=null;}
  function discard(){if(localUrl.current)URL.revokeObjectURL(localUrl.current);localUrl.current=null;setPreview(null);}
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());if(timer.current)clearTimeout(timer.current);if(localUrl.current)URL.revokeObjectURL(localUrl.current);};},[]);
  async function start(){
    if(disabled||starting||recording)return;
    setStatus('');setStarting(true);
    try{
      if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error('Recording requires HTTPS and a supported browser. You can attach an audio file instead.');
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(x=>MediaRecorder.isTypeSupported(x));
      if(!mime)throw new Error('No supported recording format. Attach an MP3 or WAV file instead.');
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!mounted.current){mic.getTracks().forEach(t=>t.stop());return;}
      stream.current=mic;const chunks:Blob[]=[];const rec=new MediaRecorder(mic,{mimeType:mime});recorder.current=rec;
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onerror=()=>{stopTracks();if(mounted.current){setRecording(false);setStatus('Recording failed. Try again or attach a file.');}};
      rec.onstop=()=>{stopTracks();if(!mounted.current)return;setRecording(false);
        const type=rec.mimeType.split(';')[0],blob=new Blob(chunks,{type});
        if(!blob.size||blob.size>2*1024*1024){setStatus('Empty or oversized recording. Please try a shorter clip.');return;}
        const file=new File([blob],'voice-'+Date.now()+'.'+(type==='audio/mp4'?'m4a':'webm'),{type});const url=URL.createObjectURL(blob);localUrl.current=url;setPreview({url,file});};
      rec.start(200);setRecording(true);timer.current=setTimeout(()=>{if(rec.state==='recording')rec.stop();},30000);
    }catch(e){stopTracks();if(mounted.current)setStatus(e instanceof Error&&e.name==='NotAllowedError'?'Microphone permission was denied.': 'Microphone unavailable. Check permission, HTTPS and browser support.');}
    finally{if(mounted.current)setStarting(false);}
  }
  return <div className="flex flex-wrap items-center gap-2">
    {recording?<button type="button" onClick={()=>{if(recorder.current?.state==='recording')recorder.current.stop();}} className="rounded-lg border border-marsRed px-3 py-2 text-xs text-white">Stop recording</button>:!preview?<button type="button" disabled={disabled||starting} onClick={()=>void start()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-neutral-300 disabled:opacity-40">{starting?'Waiting for microphone…':'Record voice'}</button>:<>
      <audio controls src={preview.url} className="h-9 max-w-[220px]" />
      <button type="button" disabled={disabled} onClick={()=>{const file=preview.file;discard();void onAttach(file);}} className="rounded-lg bg-neonCyan px-3 py-2 text-xs font-bold text-deepSpace disabled:opacity-40">Attach voice</button>
      <button type="button" onClick={discard} className="text-xs text-neutral-400 underline">Discard</button>
    </>}
    {recording&&<span role="status" className="text-xs text-marsRed">Recording · max 30 sec</span>}
    {status&&<span role="status" className="text-xs text-neutral-300">{status}</span>}
  </div>;
}
