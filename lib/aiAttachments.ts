// Media and text upload limits are checked on both intent and finalization.
const TYPES: Record<string,{extensions:string[];max:number}>={
  'text/plain':{extensions:['txt'],max:10*1024*1024},
  'text/markdown':{extensions:['md','markdown'],max:10*1024*1024},
  'text/csv':{extensions:['csv'],max:10*1024*1024},
  'application/json':{extensions:['json'],max:10*1024*1024},
  'audio/webm':{extensions:['webm'],max:2*1024*1024},
  'audio/mp4':{extensions:['m4a','mp4'],max:2*1024*1024},
  'audio/mpeg':{extensions:['mp3'],max:2*1024*1024},
  'audio/wav':{extensions:['wav'],max:2*1024*1024},
  'video/mp4':{extensions:['mp4'],max:6*1024*1024},
  'video/webm':{extensions:['webm'],max:6*1024*1024},
};
export const AI_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function normalizedMime(value:unknown) {
  return typeof value==='string'?(value.split(';')[0]??'').trim().toLowerCase():'';
}
export function isMediaMime(value:string){return value.startsWith('audio/')||value.startsWith('video/');}
export function attachmentValid(name:string,mime:string,size:number){
  const type=Object.hasOwn(TYPES,mime)?TYPES[mime]:undefined;
  return !!type&&name.length>0&&name.length<=180&&!/[\\/\x00-\x1f]/.test(name)&&type.extensions.includes(name.split('.').pop()?.toLowerCase()??'')&&Number.isSafeInteger(size)&&size>0&&size<=type.max;
}
export function ownedAttachmentPath(path:string,user:string,conversation:string){
  const parts=path.split('/');
  const filename=parts[2]??'';
  return AI_UUID.test(user)&&AI_UUID.test(conversation)&&parts.length===3&&parts[0]===user&&parts[1]===conversation&&AI_UUID.test(filename.slice(0,36))&&/^[A-Za-z0-9._-]{1,100}$/.test(filename.slice(37))&&filename[36]==='-';
}
export function signedUploadUrl(base:string,path:string,signed:{url?:unknown;token?:unknown}){
  if(typeof signed.url!=='string')return null;
  try{
    // Storage returns /object/upload/sign/... or /storage/v1/object/upload/sign/...
    const normalized=signed.url.startsWith('/object/')?'/storage/v1'+signed.url:signed.url.startsWith('object/')?'/storage/v1/'+signed.url:signed.url;
    const result=new URL(normalized,base);
    const expected='/storage/v1/object/upload/sign/rp-ai-private/'+path.split('/').map(encodeURIComponent).join('/');
    if(result.origin!==new URL(base).origin||result.pathname!==expected||result.username||result.password||result.hash)return null;
    if(typeof signed.token==='string'&&signed.token)result.searchParams.set('token',signed.token);
    return result.searchParams.get('token')?result.toString():null;
  }catch{return null;}
}
export function metadataMatches(info:unknown,mime:string,size:number){
  if(!info||typeof info!=='object')return false;
  const r=info as Record<string,unknown>;
  const meta=(r.metadata&&typeof r.metadata==='object'?r.metadata:{}) as Record<string,unknown>;
  return Number(r.size??meta.size)===size&&normalizedMime(r.content_type??r.contentType??r.mimetype??meta.mimetype??meta.contentType)===mime;
}
export function mediaProcessingAllowed(provider:string|undefined,enabled:string|undefined,consent:unknown){
  return provider==='gemini'&&enabled==='true'&&consent===true;
}
