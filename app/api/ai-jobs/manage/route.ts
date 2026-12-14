import { NextRequest,NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig,supabaseAdmin } from '@/lib/supabaseAdmin';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
 const userId=await getAuthenticatedUserId(request);
 if(!userId)return NextResponse.json({error:'Sign in to manage your employer opportunities.'},{status:401});
 if(!hasSupabaseAdminConfig())return NextResponse.json({error:'Employer workspace is not configured.'},{status:503});
 try{
  const jobs=await supabaseAdmin<Array<Record<string,unknown>>>('ai_jobs?poster_user_id=eq.'+userId+'&select=id,title,organization_name,status,work_type,engagement,compensation_type,compensation_currency,compensation_min,compensation_max,created_at,application_deadline&order=created_at.desc&limit=100');
  const ids=jobs.map(j=>String(j.id)).filter(Boolean);
  let applications:Array<Record<string,unknown>>=[];
  if(ids.length){
   applications=await supabaseAdmin<Array<Record<string,unknown>>>('ai_job_applications?job_id=in.('+ids.join(',')+')&select=id,job_id,applicant_user_id,cover_note,status,submitted_at&order=submitted_at.desc&limit=250');
  }
  const counts=new Map<string,number>();
  for(const application of applications){const id=String(application.job_id);counts.set(id,(counts.get(id)||0)+1);}
  return NextResponse.json({jobs:jobs.map(job=>({...job,application_count:counts.get(String(job.id))||0})),applications},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){
  console.error('Employer workspace read failed:',error instanceof Error?error.message:'unknown');
  return NextResponse.json({error:'Could not load employer opportunities.'},{status:503});
 }
}
