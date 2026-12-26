import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readWorkflowSummary} from '../lib/workflowSummary.ts';

test('report uses only trusted counts, labels tests and omits pending receipts and input from Notion',async()=>{
  const row={workflow_id:'wa',created_at:'2026-12-26T00:00:00Z',trigger_payload:{message:'private input'}};
  const data=await readWorkflowSummary(async path=>path.startsWith('rp_automation_workflows')?
    [{id:'wa',workflow_key:'whatsapp_inquiry_triage',status:'enabled',enabled:true},{id:'other',enabled:false,status:'draft'}]:
    [{...row,id:'alpha',status:'awaiting_approval',result:{whatsappReceipt:'private receipt'}},
    {...row,id:'beta',status:'succeeded',result:{queue:'support',synthetic:true,outboundSent:false,requiresHumanReview:true}},
    {...row,id:'gamma',status:'succeeded',result:{queue:'private field',synthetic:false,outboundSent:false,requiresHumanReview:true}}],
    'preview');
  assert.match(data.snapshot,/Preview/);assert.match(data.snapshot,/1 of 2 workflows enabled/);
  assert.match(data.snapshot,/1 awaiting approval/);assert.match(data.snapshot,/2 succeeded/);
  assert.doesNotMatch(data.snapshot,/alpha|beta|gamma|support|private/);
  assert.doesNotMatch(JSON.stringify(data),/private|whatsappReceipt|trigger_payload/);
  assert.deepEqual(data.recent.map(r=>r.triage),[null,{queue:'support',synthetic:true},null]);
  await assert.rejects(readWorkflowSummary(async()=>[],'production'));
});

test('desk limits connections and snapshot operations to authenticated administrators and known actions',async t=>{
  const old={...process.env};
  Object.assign(process.env,{SUPABASE_URL:'https://test.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture-public',SUPABASE_SECRET_KEY:'fixture-admin',VERCEL_ENV:'preview'});
  delete process.env.COMPOSIO_API_KEY;
  const hooks=registerHooks({resolve(specifier,ctx,next){
    if(specifier==='next/server')return {shortCircuit:true,url:'data:text/javascript,export const NextRequest=Request, NextResponse=Response'};
    if(specifier.startsWith('@/lib/'))return {shortCircuit:true,url:new URL('../'+specifier.slice(2)+'.ts',import.meta.url).href};
    return next(specifier,ctx);
  }});
  t.after(()=>{hooks.deregister();for(const name of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY','COMPOSIO_API_KEY','VERCEL_ENV'])if(old[name]===undefined)delete process.env[name];else process.env[name]=old[name];});
  const {GET,POST}=await import('../app/api/integrations/desk/route.ts');
  let role='member';
  const origin='https://portal.example.test';
  const request=(body,source=origin)=>new Request(origin+'/api/integrations/desk',{method:body?'POST':'GET',headers:{origin:source,authorization:'Bearer example','content-type':'application/json'},body:body?JSON.stringify(body):undefined});
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(new URL(url).origin,'https://test.invalid');
    if(url.includes('/auth/v1/user'))return Response.json({id:'11111111-1111-4111-8111-111111111111'});
    if(url.includes('user_roles?'))return Response.json([{role}]);
    if(url.includes('rp_automation_workflows?'))return Response.json([{id:'w',status:'paused',enabled:false}]);
    return Response.json([]);
  });
  const connect={action:'connect',toolkit:'notion'};
  assert.equal((await GET(request())).status,403);
  assert.equal((await POST(request(connect))).status,403);
  role='administrator';
  assert.equal((await POST(request(connect,'https://other.invalid'))).status,403);
  assert.equal((await POST(request({...connect,endpoint:'https://untrusted.invalid'}))).status,400);
  assert.equal((await POST(request({...connect,toolkit:'unrecognized'}))).status,400);
  assert.equal((await POST(request({action:'sync',toolkit:'gmail'}))).status,400);
  const response=await GET(request());assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const data=await response.json();
  assert.equal(data.connections.length,3);assert.ok(data.connections.every(c=>!c.connected));
  assert.match(data.summary.snapshot,/No runs recorded/);
  assert.doesNotMatch(JSON.stringify(data),/fixture-admin|fixture-public/);
});
