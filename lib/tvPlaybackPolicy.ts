export function encodedTVPath(path:string):string|null {
  if(!path || path.length>1024 || path.startsWith('/') || /[\\\u0000-\u001f]/.test(path)) return null;
  const parts=path.split('/');
  if(parts.some(p=>!p||p==='.'||p==='..')) return null;
  return parts.map(encodeURIComponent).join('/');
}
export function tvStorageUrl(raw:string,base:string,objectPath:string,operation:'sign'|'upload/sign',token?:string):string|null {
  const path=encodedTVPath(objectPath); if(!path) return null;
  try {
    const origin=new URL(base).origin;
    const trimmed=raw.trim();
    if(trimmed.startsWith('//'))return null;
    const url=new URL(/^https?:\/\//i.test(trimmed)?trimmed:origin+(trimmed.startsWith('/storage/v1/')?trimmed:'/storage/v1/'+trimmed.replace(/^\/+/,'')));
    if(url.origin!==origin||url.username||url.password||url.hash||url.pathname!=='/storage/v1/object/'+operation+'/rp-tv-media/'+path) return null;
    if(token)url.searchParams.set('token',token);
    if(!url.searchParams.get('token'))return null;
    return url.toString();
  } catch{return null;}
}
export function programDue(scheduledAt:string|null,now:number):boolean {
  if(!scheduledAt)return true;
  const date=Date.parse(scheduledAt);return Number.isFinite(date)&&date<=now;
}
export function verifiedLiveUrl(stream:{status:string;playback_id:string;playback_policy:string;test_mode:boolean}|undefined,allowTest:boolean,enabled:boolean):string|null {
  if(!enabled||!stream||stream.status!=='active'||stream.playback_policy!=='public'||(stream.test_mode&&!allowTest)||!/^[A-Za-z0-9_-]{6,255}$/.test(stream.playback_id))return null;
  return 'https://stream.mux.com/'+stream.playback_id+'.m3u8';
}

export function verifiedTVObjectMetadata(raw:unknown,declaredSize:number,declaredMime:string,maxBytes:number):{size:number;mime:string}|null {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const info=raw as Record<string,unknown>;
  const nested=info.metadata&&typeof info.metadata==='object'?info.metadata as Record<string,unknown>:{};
  const size=Number(info.size??nested.size??NaN);
  const type=info.content_type??info.contentType??info.mimetype??nested.mimetype??nested.content_type;
  const mime=typeof type==='string'?type.split(';')[0]?.trim().toLowerCase():null;
  if(!Number.isSafeInteger(size)||size<=0||size!==declaredSize||size>maxBytes||mime!==declaredMime)return null;
  return {size,mime};
}
