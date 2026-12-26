import {NextRequest,NextResponse} from 'next/server';
import {getVerifiedRedPlanetRoles} from '@/lib/roleAuthorization';
import {hasSupabaseAdminConfig,supabaseAdmin} from '@/lib/supabaseAdmin';
import {automationSameOrigin,workflowReadiness} from '@/lib/automationReleasePolicy';
import {isN8nConfigured} from '@/lib/n8n';
import {whatsAppInboundConfigured} from '@/lib/whatsappInbound';
import {readWorkflowSummary} from '@/lib/workflowSummary';
import {
  COMPOSIO_TOOLKITS,createComposioLink,getComposioStatus,isComposioToolkit,
  syncNotionSnapshot,verifyComposioNotionPage,verifyComposioWhatsAppNumber,
} from '@/lib/composioConnection';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization'}});
async function restrict(request:NextRequest){
  const user=await getVerifiedRedPlanetRoles(request);
  if(!user)return reply({error:'Sign in to review connections.'},401);
  if(!user.roles.some(r=>r==='administrator'||r==='platform_owner'))return reply({error:'Administrator access required.'},403);
  return null;
}

export async function GET(request:NextRequest){
  const denied=await restrict(request);
  if(denied)return denied;
  const transport=isN8nConfigured(), storage=hasSupabaseAdminConfig();
  const [connections,summary]=await Promise.all([
    Promise.all(COMPOSIO_TOOLKITS.map(getComposioStatus)),
    storage?readWorkflowSummary(supabaseAdmin,process.env.VERCEL_ENV).catch(()=>null):null,
  ]);
  const page=process.env.NOTION_PAGE_ID?.replaceAll('-','')??'';
  const whatsapp=workflowReadiness('whatsapp_inquiry_triage','whatsapp_cloud_api',process.env,transport,storage);
  return reply({connections,summary,transport,inboundConfigured:whatsAppInboundConfigured(),
    automaticSync:process.env.RP_NOTION_SYNC_ON_COMPLETION==='true',
    notionUrl:/^[a-f0-9]{32}$/i.test(page)?'https://app.notion.com/p/'+page:null,
    whatsappMissing:whatsapp.missing});
}

export async function POST(request:NextRequest){
  if(!automationSameOrigin(request))return reply({error:'Cross-origin request rejected.'},403);
  const denied=await restrict(request);
  if(denied)return denied;
  if(!request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON required.'},415);
  const input=await request.json().catch(()=>null);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!['action','toolkit'].includes(key))
    ||!isComposioToolkit(input.toolkit))return reply({error:'Invalid connection request.'},400);
  try{
    if(input.action==='connect')return reply(await createComposioLink(input.toolkit));
    if(input.action==='verify' && input.toolkit!=='gmail'){
      const {verified}=input.toolkit==='notion'?await verifyComposioNotionPage():await verifyComposioWhatsAppNumber();
      return verified?reply({verified:true}):reply({error:'Access to the configured destination could not be verified.'},409);
    }
    if(input.action==='sync'&&input.toolkit==='notion'){
      if(!hasSupabaseAdminConfig())return reply({error:'Database configuration is incomplete.'},503);
      const {snapshot}=await readWorkflowSummary(supabaseAdmin,process.env.VERCEL_ENV);
      const {synced}=await syncNotionSnapshot(snapshot);
      return synced?reply({synced:true,snapshot}):reply({error:'Check the designated Notion page, its permissions and its reserved status paragraph.'},409);
    }
    return reply({error:'Unsupported action.'},400);
  }catch{
    return reply({error:'Could not confirm this operation. Check the connection and destination before trying again.'},502);
  }
}
