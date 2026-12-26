import {NextRequest,NextResponse} from 'next/server';
import {getAuthenticatedUserId} from '@/lib/supabaseUser';
import {workspaceRest,privateHeaders,sameOrigin} from '@/lib/workspaceData';
import {passedCourse} from '@/lib/academyCurriculum';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:privateHeaders});
export async function GET(request:NextRequest){
 const id=await getAuthenticatedUserId(request);if(!id)return json({error:'Sign in to view your learning progress.'},401);
 try{
  const [progress,materials]=await Promise.all([
    workspaceRest(request,'rp_training_progress?user_id=eq.'+encodeURIComponent(id)+'&select=course_code,status,completed_at'),
    workspaceRest(request,'rp_training_materials?published=eq.true&select=id,title,course_code,body&order=created_at.desc&limit=50'),
  ]);return json({progress,materials});
 }catch{return json({error:'Learning storage unavailable. Try again later.'},503);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return json({error:'Invalid request origin.'},403);
 const id=await getAuthenticatedUserId(request);if(!id)return json({error:'Sign in before saving progress.'},401);
 let body;try{body=await request.json();}catch{return json({error:'Invalid request.'},400);}
 if(!body||!passedCourse(body.code,body.answer))return json({error:'Review the lesson and try again.'},422);
 try{
  const rows=await workspaceRest<unknown[]>(request,'rp_training_progress?on_conflict=user_id,course_code',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify({user_id:id,course_code:body.code,status:'completed',completed_at:new Date().toISOString()})});
  if(!rows.length)throw Error('No saved progress');return json({ok:true});
 }catch{return json({error:'Progress could not be saved. Please retry.'},503);}
}
