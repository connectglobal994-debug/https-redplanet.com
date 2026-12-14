import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const url=()=>process.env.SUPABASE_URL?.replace(/\/$/,'');
const key=()=>process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
const token=(r:NextRequest)=>r.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]??r.cookies.get('rp_access_token')?.value??null;
async function rest<T>(r:NextRequest,path:string,init:RequestInit={}):Promise<T>{
 const u=url(),k=key(),t=token(r);if(!u||!k||!t)throw new Error('Session unavailable');
 const h=new Headers(init.headers);h.set('apikey',k);h.set('Authorization','Bearer '+t);h.set('Accept','application/json');if(init.body)h.set('Content-Type','application/json');
 const res=await fetch(u+'/rest/v1/'+path,{...init,headers:h,cache:'no-store',signal:AbortSignal.timeout(8000)});const raw=await res.text();if(!res.ok)throw new Error('Application service returned '+res.status+': '+raw.slice(0,300));return(raw?JSON.parse(raw):undefined) as T;
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function GET(request:NextRequest){
 const userId=await getAuthenticatedUserId(request);if(!userId||!token(request))return NextResponse.json({error:'Sign in to view your applications.'},{status:401});
 try{
  const rows=await rest<Array<Record<string,unknown>>>(request,'ai_job_applications?applicant_user_id=eq.'+userId+'&select=id,job_id,cover_note,status,submitted_at,updated_at&order=submitted_at.desc&limit=100');
  return NextResponse.json({applications:rows},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return NextResponse.json({error:'Could not load your applications.'},{status:503});}
}
export async function POST(request:NextRequest){
 const userId=await getAuthenticatedUserId(request);if(!userId||!token(request))return NextResponse.json({error:'Sign in before applying.'},{status:401});
 let body:{jobId?:unknown;coverNote?:unknown;cvObjectPath?:unknown;screeningAnswers?:unknown};try{body=await request.json() as typeof body}catch{return NextResponse.json({error:'A valid application is required.'},{status:400});}
 const jobId=typeof body.jobId==='string'?body.jobId:'';
 const coverNote=typeof body.coverNote==='string'?body.coverNote.trim().slice(0,5000):'';
 const cvPath=typeof body.cvObjectPath==='string'?body.cvObjectPath:'';
 const answers=body.screeningAnswers&&typeof body.screeningAnswers==='object'&&!Array.isArray(body.screeningAnswers)?body.screeningAnswers:{};
 if(!UUID.test(jobId))return NextResponse.json({error:'Select a valid opportunity.'},{status:400});
 if(cvPath&&!cvPath.startsWith(userId+'/'))return NextResponse.json({error:'CV file must belong to your private account folder.'},{status:403});
 try{
  const jobs=await rest<Array<{id:string;status:string;application_deadline:string|null}>>(request,'ai_jobs?id=eq.'+jobId+'&status=eq.published&select=id,status,application_deadline&limit=1');
  if(!jobs[0])return NextResponse.json({error:'This opportunity is no longer open.'},{status:404});
  if(jobs[0].application_deadline&&new Date(jobs[0].application_deadline).getTime()<Date.now())return NextResponse.json({error:'The application deadline has passed.'},{status:410});
  const rows=await rest<Array<{id:string;status:string;submitted_at:string}>>(request,'ai_job_applications',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({job_id:jobId,applicant_user_id:userId,cover_note:coverNote||null,cv_object_path:cvPath||null,screening_answers:answers,status:'submitted'})});
  return NextResponse.json({application:rows[0]},{status:201,headers:{'Cache-Control':'private, no-store'}});
 }catch(error){
  const message=error instanceof Error?error.message:'unknown';
  if(/23505|409|duplicate/i.test(message))return NextResponse.json({error:'You have already applied for this opportunity.'},{status:409});
  console.error('AI job application failed:',message);
  return NextResponse.json({error:'Your application could not be submitted. Please try again.'},{status:503});
 }
}
