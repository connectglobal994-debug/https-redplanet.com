import {NextRequest,NextResponse} from 'next/server';
import {getVerifiedRedPlanetRoles} from '@/lib/roleAuthorization';
import {automationSameOrigin} from '@/lib/automationReleasePolicy';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {declinePendingRun} from '@/lib/automationRunState';

export const runtime='nodejs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request:NextRequest,context:{params:Promise<{runId:string}>}){
  const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
  if(!automationSameOrigin(request))return reply({error:'Cross-origin request rejected.'},403);
  const identity=await getVerifiedRedPlanetRoles(request);
  if(!identity)return reply({error:'Sign in to continue.'},401);
  if(!identity.roles.some(role=>role==='administrator'||role==='platform_owner'))return reply({error:'Administrator access required.'},403);
  const {runId}=await context.params;
  if(!uuid.test(runId))return reply({error:'Invalid run identifier.'},400);
  try{
    const row=await declinePendingRun(supabaseAdmin,runId,new Date().toISOString(),identity.userId);
    return row?reply({ok:true,message:'Request declined. Nothing was dispatched.'}):reply({error:'This request is no longer pending. Refresh the queue.'},409);
  }catch{return reply({error:'Could not confirm the decision. Refresh the queue.'},503);}
}
