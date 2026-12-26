import {NextRequest,NextResponse} from 'next/server';
import {getVerifiedRedPlanetRoles} from '@/lib/roleAuthorization';
import {workspaceRest,privateHeaders,sameOrigin} from '@/lib/workspaceData';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:privateHeaders});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const select='id,owner_id,title,target_value,current_value,unit,review_period';
const admin=(roles:string[])=>roles.includes('administrator');
const valid=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12;
export async function GET(request:NextRequest){
 const actor=await getVerifiedRedPlanetRoles(request);if(!actor)return json({error:'Sign in to view KPIs.'},401);
 const canManage=admin(actor.roles);
 try{
 const kpis=await workspaceRest(request,'rp_kpis?'+(canManage?'':'owner_id=eq.'+encodeURIComponent(actor.userId)+'&')+'select='+select+'&order=created_at.desc&limit=100');
 const members=canManage?await workspaceRest(request,'profiles?select=id,display_name&order=display_name&limit=200'):[];
 return json({kpis,members,canManage});
 }catch{return json({error:'KPI storage unavailable. No figures are assumed.'},503);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return json({error:'Invalid request origin.'},403);
 const actor=await getVerifiedRedPlanetRoles(request);if(!actor||!admin(actor.roles))return json({error:'Administrator role required.'},403);
 let b;try{b=await request.json();}catch{return json({error:'Invalid request.'},400);}
 if(!b||typeof b.ownerId!=='string'||!uuid.test(b.ownerId)||typeof b.title!=='string'||!b.title.trim()||b.title.length>140||!valid(b.target)||b.target<=0||!valid(b.current)||typeof b.unit!=='string'||b.unit.length>40||!['weekly','monthly','quarterly'].includes(b.period))return json({error:'Check the goal, member, target, current value, unit and period.'},400);
 try{
 const rows=await workspaceRest<unknown[]>(request,'rp_kpis?select='+select,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({owner_id:b.ownerId,title:b.title.trim(),target_value:b.target,current_value:b.current,unit:b.unit.trim(),review_period:b.period})});
 if(!rows.length)throw Error('No saved KPI');return json({kpi:rows[0]},201);
 }catch{return json({error:'KPI could not be assigned.'},503);}
}
export async function PATCH(request:NextRequest){
 if(!sameOrigin(request))return json({error:'Invalid request origin.'},403);
 const actor=await getVerifiedRedPlanetRoles(request);if(!actor||!admin(actor.roles))return json({error:'Administrator role required.'},403);
 let b;try{b=await request.json();}catch{return json({error:'Invalid request.'},400);}
 if(!b||typeof b.id!=='string'||!uuid.test(b.id)||!valid(b.current))return json({error:'Check the goal and actual value.'},400);
 try{
 const rows=await workspaceRest<unknown[]>(request,'rp_kpis?id=eq.'+b.id+'&select='+select,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({current_value:b.current})});
 if(!rows.length)return json({error:'Goal not found or not permitted.'},404);return json({kpi:rows[0]});
 }catch{return json({error:'KPI could not be updated.'},503);}
}
