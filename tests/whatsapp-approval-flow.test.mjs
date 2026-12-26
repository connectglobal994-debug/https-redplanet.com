import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';

// Run the three real route handlers in one process. Emulate Next's after-response
// queue, Supabase REST, Composio and n8n. No real provider is contacted.
test('signed WhatsApp intake waits for approval, then records one signed result and one aggregate Notion update', async t => {
  const workflow = {id:randomUUID(), workflow_key:'whatsapp_inquiry_triage', integration_key:'whatsapp_cloud_api',
    name:'WhatsApp inquiry triage', enabled:true, status:'enabled', requires_approval:true, action_config:{}};
  const phone = '777700000001', reviewer = randomUUID();
  const page = randomUUID().replaceAll('-',''), block = randomUUID().replaceAll('-','');
  const config = {
    SUPABASE_URL:'https://db.example.test', SUPABASE_SECRET_KEY:'sb_test', SUPABASE_PUBLISHABLE_KEY:'sb_public',
    RP_AUTOMATION_EXECUTION_ENABLED:'true', N8N_APPROVED_WORKFLOW_KEYS:workflow.workflow_key,
    N8N_WEBHOOK_URL:'https://n8n.example.test/triage', N8N_SHARED_SECRET:randomBytes(32).toString('hex'),
    WHATSAPP_PHONE_NUMBER_ID:phone, WHATSAPP_APP_SECRET:randomBytes(32).toString('hex'),
    WHATSAPP_VERIFY_TOKEN:'development-example', WHATSAPP_REVIEWER_USER_ID:reviewer, RP_WHATSAPP_INBOUND_ENABLED:'true',
    COMPOSIO_API_KEY:'test', COMPOSIO_WORKSPACE_USER_ID:'workspace',
    COMPOSIO_WHATSAPP_AUTH_CONFIG_ID:'ac_whatsapp', COMPOSIO_WHATSAPP_CONNECTED_ACCOUNT_ID:'ca_whatsapp',
    COMPOSIO_NOTION_AUTH_CONFIG_ID:'ac_notion', COMPOSIO_NOTION_CONNECTED_ACCOUNT_ID:'ca_notion',
    NOTION_PAGE_ID:page, NOTION_STATUS_BLOCK_ID:block, RP_NOTION_SYNC_ON_COMPLETION:'true', VERCEL_ENV:'preview',
  };
  const saved = {...process.env};
  Object.assign(process.env,config);
  const hooks = registerHooks({resolve(specifier, context, next) {
    if (specifier === 'next/server') return {shortCircuit:true, url:'data:text/javascript,'+encodeURIComponent(
      'export const NextRequest=Request, NextResponse=Response, pending=[], after=fn=>pending.push(fn);')};
    if (specifier.startsWith('@/lib/')) return {shortCircuit:true,url:new URL('../'+specifier.slice(2)+'.ts',import.meta.url).href};
    return next(specifier,context);
  }});
  t.after(()=>{
    hooks.deregister();
    for (const key of Object.keys(config)) if (saved[key]===undefined) delete process.env[key]; else process.env[key]=saved[key];
  });
  const {pending}=await import('next/server');
  const {POST:inbound}=await import('../app/api/integrations/whatsapp/webhook/route.ts');
  const {POST:approve}=await import('../app/api/automations/runs/[runId]/approve/route.ts');
  const {POST:callback}=await import('../app/api/integrations/n8n/callback/route.ts');
  const origin='https://site.example.test';
  const sign=(key,raw)=>'sha256='+createHmac('sha256',key).update(raw).digest('hex');
  let row, dispatchCount=0, verifiedNumber=false;
  const snapshots=[];
  t.mock.method(globalThis,'fetch',async (url,init={})=>{
    const {origin:host,pathname,searchParams:q}=new URL(url);
    const data=init.body?JSON.parse(init.body):null;
    if (host===config.SUPABASE_URL) {
      if (pathname==='/auth/v1/user') return Response.json({id:reviewer});
      if (pathname==='/rest/v1/user_roles') return Response.json([{role:'administrator'}]);
      if (pathname==='/rest/v1/rp_automation_workflows') return Response.json([workflow]);
      assert.equal(pathname,'/rest/v1/rp_automation_runs');
      if (init.method==='POST') {
        assert.equal(q.get('on_conflict'),'id');
        row ??= {...data[0],external_execution_id:null,created_at:new Date().toISOString()};
        return new Response(null,{status:201});
      }
      if (q.has('id')) assert.equal(q.get('id'),'eq.'+row.id);
      if (q.has('status') && q.get('status')!=='eq.'+row.status) return Response.json([]);
      if (q.get('external_execution_id')==='is.null' && row.external_execution_id) return Response.json([]);
      if (init.method==='PATCH') Object.assign(row,data);
      return Response.json([row]);
    }
    if (host==='https://backend.composio.dev') {
      if (pathname.endsWith('/connected_accounts')) {
        const slug=q.get('toolkit_slugs');
        return Response.json({items:[{id:'ca_'+slug,user_id:'workspace',toolkit:{slug},status:'ACTIVE',
          auth_config:{id:'ac_'+slug,auth_scheme:'OAUTH2'}}]});
      }
      if(data.connected_account_id==='ca_whatsapp'){
        assert.equal(data.method,'GET');
        return Response.json({status:200,data:{id:verifiedNumber?phone:'1',quality_rating:'GREEN'}});
      }
      assert.equal(data.connected_account_id,'ca_notion');
      if(data.endpoint.endsWith('/pages/'+page))return Response.json({status:200,data:{object:'page',id:page}});
      assert.equal(data.endpoint,'https://api.notion.com/v1/blocks/'+block);
      const content=data.body?.paragraph.rich_text[0].text.content;
      if(data.method==='PATCH') snapshots.push(content);
      return Response.json({status:200,data:{object:'block',id:block,type:'paragraph',parent:{type:'page_id',page_id:page},
        paragraph:{rich_text:[{type:'text',plain_text:content??'Red Planet workflow status'}]}}});
    }
    assert.equal(url,config.N8N_WEBHOOK_URL);
    assert.equal(row.status,'queued');
    dispatchCount++;
    const headers=new Headers(init.headers);
    const timestamp=headers.get('x-red-planet-timestamp');
    assert.equal(headers.get('x-red-planet-signature'), sign(config.N8N_SHARED_SECRET,timestamp+'.'+init.body));
    assert.deepEqual(data.triggerPayload,{source:'whatsapp_cloud_api',message:'Studio price? [email]'});
    assert.equal(data.runId,row.id);
    assert.doesNotMatch(init.body,/whatsappReceipt|customer@example/);
    const executionId='wa:'+data.runId;
    const result={queue:'sales',requiresHumanReview:true,outboundSent:false,synthetic:false};
    const body=JSON.stringify({runId:data.runId,status:'succeeded',externalExecutionId:executionId,result});
    const send=()=>callback(new Request(origin+data.callbackPath,{method:'POST',body,headers:{
      'x-red-planet-timestamp':timestamp,'x-red-planet-signature':sign(config.N8N_SHARED_SECRET,timestamp+'.'+body),
    }}));
    assert.equal((await (await send()).json()).duplicate,false);
    assert.equal((await (await send()).json()).duplicate,true);
    return Response.json({executionId});
  });

  const body=JSON.stringify({object:'whatsapp_business_account', entry:[{changes:[{field:'messages',value:{
    messaging_product:'whatsapp',metadata:{phone_number_id:phone}, messages:[{type:'text',id:'wamid.test',
      timestamp:String(Math.floor(Date.now()/1000)),text:{body:'Studio price? customer@example.test'}}],
  }}]}]});
  const receive=()=>inbound(new Request(origin+'/api/integrations/whatsapp/webhook',{method:'POST',body,
    headers:{'x-hub-signature-256':sign(config.WHATSAPP_APP_SECRET,body)}}));
  assert.equal((await receive()).status,200);
  assert.equal(row.status,'awaiting_approval');
  const review=()=>approve(new Request(origin+'/api/automations/runs/'+row.id+'/approve',{method:'POST',
    headers:{origin,authorization:'Bearer synthetic'}}),{params:Promise.resolve({runId:row.id})});
  assert.equal((await review()).status,409,'wrong WhatsApp number must prevent dispatch');
  assert.equal(dispatchCount,0);
  assert.equal(row.status,'awaiting_approval');
  verifiedNumber=true;
  assert.equal((await review()).status,200);
  assert.equal(row.status,'succeeded');
  assert.equal(row.result.queue,'sales');
  assert.equal(row.result.outboundSent,false);
  assert.equal((await receive()).status,200);
  assert.equal((await review()).status,409);
  assert.equal(dispatchCount,1);
  assert.equal(pending.length,1);
  await pending[0]();
  assert.equal(snapshots.length,1);
  assert.match(snapshots[0],/1 succeeded/);
  assert.doesNotMatch(snapshots[0],/Studio price|customer|whatsappReceipt|[a-f0-9]{8}-[a-f0-9]{4}/);
});
