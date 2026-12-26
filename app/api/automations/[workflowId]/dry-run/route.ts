import {NextRequest,NextResponse} from 'next/server';
import {getVerifiedRedPlanetRoles} from '@/lib/roleAuthorization';
import {hasSupabaseAdminConfig,supabaseAdmin} from '@/lib/supabaseAdmin';
import {workflowReadiness,safeAutomationPayload,automationSameOrigin} from '@/lib/automationReleasePolicy';
import {isN8nConfigured} from '@/lib/n8n';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function POST(request:NextRequest,context:{params:Promise<{workflowId:string}>}){
 const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private,no-store'}});
 if(!automationSameOrigin(request))return reply({error:"Cross-origin request rejected."},403);
 const identity=await getVerifiedRedPlanetRoles(request);
 if(!identity)return reply({error:'Sign in to access activation diagnostics.'},401);
 if(!identity.roles.some(r=>r==='administrator'||r==='platform_owner'))return reply({error:'Administrator access required.'},403);
 if(!hasSupabaseAdminConfig())return reply({error:'Database configuration unavailable.'},503);
 const {workflowId}=await context.params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workflowId))return reply({error:'Invalid workflow ID.'},400);
 try {
  const rows=await supabaseAdmin<Array<{workflow_key:string;integration_key:string;action_config:unknown;enabled:boolean;status:string;requires_approval:boolean}>>('rp_automation_workflows?id=eq.'+workflowId+'&select=workflow_key,integration_key,action_config,enabled,status,requires_approval&limit=1');
  const row=rows[0]; if(!row)return reply({error:'Workflow not found.'},404);
  const readiness=workflowReadiness(row.workflow_key,row.integration_key,process.env,isN8nConfigured(),true);
  return reply({simulationOnly:true,dispatched:false,workflow:row.workflow_key,checks:{catalogue:true,approvalRequired:row.requires_approval,safeActionConfiguration:safeAutomationPayload(row.action_config??{}),enabled:row.enabled&&row.status==='enabled',integrationReady:readiness.ready},missing:readiness.missing,message:'Read-only activation preflight. No run, webhook or external side effect was created.'});
 }catch{return reply({error:'Activation diagnostics could not load.'},503);}
}
