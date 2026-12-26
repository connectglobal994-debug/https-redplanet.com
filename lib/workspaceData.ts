import { NextRequest } from 'next/server';
import { isPublicSupabaseKey } from '@/lib/publicSupabaseKey';

export const privateHeaders={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Authorization'};
export function sameOrigin(request:NextRequest){
 return request.headers.get('sec-fetch-site')!=='cross-site'&&request.headers.get('origin')===new URL(request.url).origin;
}
/** Uses the verified user's token and Supabase RLS, never the service-role credential. */
export async function workspaceRest<T>(request:NextRequest,path:string,init:RequestInit={}):Promise<T>{
 const url=process.env.SUPABASE_URL?.replace(/\/$/,'');
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
 const token=request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]||request.cookies.get('rp_access_token')?.value;
 if(!url||!key||!isPublicSupabaseKey(key)||!token)throw Error('Workspace session unavailable.');
 const headers=new Headers(init.headers);headers.set('apikey',key);headers.set('Authorization','Bearer '+token);headers.set('Accept','application/json');
 if(init.body)headers.set('Content-Type','application/json');
 const r=await fetch(url+'/rest/v1/'+path,{...init,headers,cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Workspace storage unavailable.');
 const raw=await r.text();return (raw?JSON.parse(raw):undefined) as T;
}
