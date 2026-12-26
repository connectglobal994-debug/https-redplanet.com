import {NextRequest,NextResponse} from 'next/server';
import {getAuthenticatedUserId} from '@/lib/supabaseUser';
import {workspaceRest,privateHeaders,sameOrigin} from '@/lib/workspaceData';
import {nairobiDate,TASK_STATUSES,taskInput,type OfficeTask,type TaskStatus} from '@/lib/officeWorkspace';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:privateHeaders});
const fields='id,title,description,status,priority,due_at,created_at,updated_at';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function GET(request:NextRequest){
 const id=await getAuthenticatedUserId(request);if(!id||!uuid.test(id))return json({error:'Sign in to open your office.'},401);
 const today=nairobiDate();
 try{
  const [tasks,notes]=await Promise.all([
   workspaceRest<OfficeTask[]>(request,'rp_tasks?assignee_id=eq.'+id+'&select='+fields+'&order=created_at.desc&limit=501'),
   workspaceRest<{body:string}[]>(request,'rp_daily_updates?user_id=eq.'+id+'&update_date=eq.'+today+'&select=body&limit=1')
  ]);
  return json({tasks:tasks.slice(0,500),truncated:tasks.length>500,note:notes[0]?.body||'',today});
 }catch{return json({error:'Office storage unavailable. No unsaved work has been changed.'},503);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return json({error:'Invalid request origin.'},403);
 const id=await getAuthenticatedUserId(request);if(!id||!uuid.test(id))return json({error:'Sign in before saving.'},401);
 let b;try{b=await request.json();}catch{return json({error:'Invalid request.'},400);}
 try{
  if(b?.action==='task'){
   const input=taskInput(b);if(!input)return json({error:'Check task title, details, priority and due date.'},400);
   const rows=await workspaceRest<OfficeTask[]>(request,'rp_tasks?select='+fields,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({...input,assignee_id:id,created_by:id,status:'todo'})});
   if(!rows.length)throw Error('Not saved');return json({task:rows[0]},201);
  }
  if(b?.action==='note'){
   if(typeof b.body!=='string'||!b.body.trim()||b.body.length>1200)return json({error:'Write a daily update of 1–1200 characters.'},400);
   const today=nairobiDate();
   if(b.date!==today)return json({error:'The Nairobi day changed. Refresh before saving.'},409);
   const rows=await workspaceRest<{body:string}[]>(request,'rp_daily_updates?on_conflict=user_id,update_date&select=body',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify({user_id:id,update_date:today,body:b.body.trim(),updated_at:new Date().toISOString()})});
   if(!rows[0])throw Error('Not saved');return json({note:rows[0].body});
  }
  return json({error:'Unknown action.'},400);
 }catch{return json({error:'Could not save to office storage. Please retry.'},503);}
}
export async function PATCH(request:NextRequest){
 if(!sameOrigin(request))return json({error:'Invalid request origin.'},403);
 const id=await getAuthenticatedUserId(request);if(!id||!uuid.test(id))return json({error:'Sign in before updating a task.'},401);
 let b;try{b=await request.json();}catch{return json({error:'Invalid request.'},400);}
 if(typeof b?.id!=='string'||!uuid.test(b.id)||!TASK_STATUSES.includes(b.status as TaskStatus))return json({error:'Invalid task or status.'},400);
 try{
  const rows=await workspaceRest<OfficeTask[]>(request,'rp_tasks?id=eq.'+b.id+'&assignee_id=eq.'+id+'&select='+fields,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:b.status,updated_at:new Date().toISOString()})});
  if(!rows.length)return json({error:'Task not found or not assigned to you.'},404);
  return json({task:rows[0]});
 }catch{return json({error:'Could not update the task. Please retry.'},503);}
}
