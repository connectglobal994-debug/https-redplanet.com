import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabasePublicConfig, supabasePublic } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) => request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1] ?? request.cookies.get('rp_access_token')?.value ?? null;
async function rest<T>(request: NextRequest, path: string, init: RequestInit = {}): Promise<T> {
  const url=baseUrl(), key=publicKey(), token=tokenOf(request);
  if(!url||!key||!token) throw new Error('Signed-in session unavailable');
  const headers=new Headers(init.headers); headers.set('apikey',key); headers.set('Authorization','Bearer '+token); headers.set('Accept','application/json');
  if(init.body) headers.set('Content-Type','application/json');
  const response=await fetch(url+'/rest/v1/'+path,{...init,headers,cache:'no-store',signal:AbortSignal.timeout(8000)});
  const raw=await response.text(); if(!response.ok) throw new Error('Jobs service returned '+response.status);
  return (raw?JSON.parse(raw):undefined) as T;
}
const clean=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const allowedWork=new Set(['remote','hybrid','onsite']);
const allowedEngagement=new Set(['contract','part_time','full_time','task_based','project']);
const allowedComp=new Set(['hourly','fixed','per_task','not_disclosed']);

export async function GET(request:NextRequest){
  const params=new URLSearchParams({select:'id,organization_name,title,description,category,work_type,engagement,compensation_type,compensation_currency,compensation_min,compensation_max,skills,location,application_deadline,created_at',status:'eq.published',order:'created_at.desc',limit:'60'});
  const q=clean(request.nextUrl.searchParams.get('q'),80).replace(/[%,()]/g,' ');
  const category=clean(request.nextUrl.searchParams.get('category'),40);
  const work=clean(request.nextUrl.searchParams.get('work'),20);
  if(q) params.set('or','(title.ilike.*'+q+'*,description.ilike.*'+q+'*,organization_name.ilike.*'+q+'*)');
  if(category) params.set('category','eq.'+category);
  if(allowedWork.has(work)) params.set('work_type','eq.'+work);
  if (!hasSupabasePublicConfig()) return NextResponse.json({error:'AI work listings are not configured.'},{status:503});
  try{
    const rows=await supabasePublic<Array<Record<string,unknown>>>('ai_jobs?'+params.toString());
    return NextResponse.json({jobs:rows},{headers:{'Cache-Control':'public, max-age=30, stale-while-revalidate=60'}});
  }catch{return NextResponse.json({error:'AI work listings are temporarily unavailable.'},{status:503});}
}

export async function POST(request:NextRequest){
  const userId=await getAuthenticatedUserId(request);
  if(!userId||!tokenOf(request)) return NextResponse.json({error:'Sign in to submit an opportunity.'},{status:401});
  let body:Record<string,unknown>; try{body=await request.json() as Record<string,unknown>}catch{return NextResponse.json({error:'A valid request is required.'},{status:400});}
  const title=clean(body.title,180), description=clean(body.description,12000), organization=clean(body.organization,160);
  const work=clean(body.workType,20)||'remote', engagement=clean(body.engagement,20)||'task_based', compensation=clean(body.compensationType,20)||'not_disclosed';
  const min=body.compensationMin==null||body.compensationMin===''?null:Number(body.compensationMin);
  const max=body.compensationMax==null||body.compensationMax===''?null:Number(body.compensationMax);
  if(title.length<5||description.length<40||!allowedWork.has(work)||!allowedEngagement.has(engagement)||!allowedComp.has(compensation)) return NextResponse.json({error:'Provide a title, a detailed description and valid work and compensation terms.'},{status:400});
  if((min!==null&&(!Number.isFinite(min)||min<0))||(max!==null&&(!Number.isFinite(max)||max<0))||(min!==null&&max!==null&&max<min)) return NextResponse.json({error:'Compensation range is invalid.'},{status:400});
  const skills=Array.isArray(body.skills)?body.skills.filter((v):v is string=>typeof v==='string').map(v=>v.trim().slice(0,40)).filter(Boolean).slice(0,20):[];
  try{
    const profile=await rest<Array<{id:string;verification_status:string}>>(request,'job_employer_profiles?owner_user_id=eq.'+userId+'&select=id,verification_status&limit=1');
    if(profile[0] && ['rejected','suspended'].includes(profile[0].verification_status)){
      return NextResponse.json({error:'This employer profile cannot submit opportunities. Contact RED PLANET for a review.'},{status:403});
    }
    if(!profile[0]){
      const created=await rest<Array<{id:string;verification_status:string}>>(request,'job_employer_profiles',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({owner_user_id:userId,organization_name:organization||'Employer profile pending',website_url:clean(body.website,500)||null,contact_email:clean(body.contactEmail,254)||null,verification_status:'pending'})});
      if(!created[0]) return NextResponse.json({error:'Could not create employer profile.'},{status:503});
    }
    const rows=await rest<Array<{id:string;status:string}>>(request,'ai_jobs',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({
      poster_user_id:userId,organization_name:organization||null,title,description,category:clean(body.category,60)||'ai_training',
      work_type:work,engagement,compensation_type:compensation,compensation_currency:clean(body.currency,3).toUpperCase()||null,
      compensation_min:min,compensation_max:max,skills,location:clean(body.location,120)||null,status:'pending_review',
      application_deadline:clean(body.deadline,40)||null,
    })});
    return NextResponse.json({job:rows[0],message:'Your opportunity has been submitted for review. It is not public until approved.'},{status:201});
  }catch(error){
    console.error('AI opportunity submission failed:',error instanceof Error?error.message:'unknown');
    return NextResponse.json({error:'Could not submit this opportunity. Check your employer profile and try again.'},{status:503});
  }
}
