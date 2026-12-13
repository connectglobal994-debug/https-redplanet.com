import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'rp-tv-media';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const TYPES: Record<string,string[]> = {
  'video/mp4':['mp4'], 'video/webm':['webm'], 'video/quicktime':['mov'],
  'image/jpeg':['jpg','jpeg'], 'image/png':['png'], 'image/webp':['webp'],
};
function config(){return {url:process.env.SUPABASE_URL?.replace(/\/$/,''),key:process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY};}
function token(request:NextRequest){return request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]??request.cookies.get('rp_access_token')?.value??null;}
function fail(message:string,status:number){return NextResponse.json({error:message},{status,headers:{'Cache-Control':'no-store'}});}
async function hasRole(url:string,key:string,access:string){const response=await fetch(url+'/rest/v1/rpc/has_redplanet_role',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({required_roles:['administrator','platform_owner','tv_producer']}),cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok)throw new Error('Role check failed');return await response.json()===true;}

export async function POST(request:NextRequest){
  const userId=await getAuthenticatedUserId(request);const access=token(request);const {url,key}=config();
  if(!userId||!UUID.test(userId)||!access)return fail('Sign in to upload TV media.',401);
  if(!url||!key)return fail('TV storage is not configured.',503);
  let body:{fileName?:unknown;contentType?:unknown;size?:unknown};
  try{body=await request.json() as typeof body;}catch{return fail('A valid JSON body is required.',400);}
  const fileName=typeof body.fileName==='string'?body.fileName.trim():'';const contentType=typeof body.contentType==='string'?body.contentType.toLowerCase().trim():'';const size=typeof body.size==='number'?body.size:NaN;
  const extension=fileName.includes('.')?fileName.split('.').pop()!.toLowerCase():'';
  if(!fileName||fileName.length>180||!TYPES[contentType]?.includes(extension))return fail('Unsupported TV media format.',400);
  const maxBytes = contentType.startsWith('image/') ? 10*1024*1024 : 50*1024*1024;
  if(!Number.isFinite(size)||size<=0||size>maxBytes)return fail(contentType.startsWith('image/')?'TV images must be 10 MB or smaller.':'TV videos must be 50 MB or smaller.',413);
  try{
    if(!await hasRole(url,key,access))return fail('Only approved TV producers or administrators can upload media.',403);
    const objectPath=userId+'/'+crypto.randomUUID()+'/source.'+extension;
    const response=await fetch(url+'/storage/v1/object/upload/sign/'+BUCKET+'/'+objectPath.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({}),cache:'no-store',signal:AbortSignal.timeout(10000)});
    const result=await response.json().catch(()=>({})) as {url?:unknown;token?:unknown};
    if(!response.ok||typeof result.url!=='string'||typeof result.token!=='string')return fail('Could not create a secure upload URL. Check TV Storage permissions.',502);
    // Supabase Storage returns a path relative to /storage/v1. Preserve that
    // prefix instead of resolving it against the project root.
    const projectOrigin = new URL(url).origin;
    const returnedUrl = result.url.trim();
    let uploadUrl: URL;
    if (returnedUrl.startsWith('https://') || returnedUrl.startsWith('http://')) {
      uploadUrl = new URL(returnedUrl);
    } else if (returnedUrl.startsWith('/storage/v1/')) {
      uploadUrl = new URL(projectOrigin + returnedUrl);
    } else {
      let relativePath = returnedUrl;
      while (relativePath.startsWith('/')) relativePath = relativePath.slice(1);
      uploadUrl = new URL(projectOrigin + '/storage/v1/' + relativePath);
    }
    if (uploadUrl.origin !== projectOrigin || !uploadUrl.pathname.startsWith('/storage/v1/object/upload/sign/')) {
      return fail('Supabase returned an invalid TV upload URL.', 502);
    }
    uploadUrl.searchParams.set('token',result.token);
    return NextResponse.json({bucket:BUCKET,objectPath,uploadUrl:uploadUrl.toString(),expiresInSeconds:7200,maxBytes:50*1024*1024},{headers:{'Cache-Control':'no-store'}});
  }catch(e){console.error('TV media upload preparation failed:',e instanceof Error?e.message:'unknown error');return fail('TV media upload could not be prepared.',503);}
}
