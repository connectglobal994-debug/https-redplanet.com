import { readFileSync } from 'node:fs';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchN8nAutomation, verifyN8nCallback } from '../lib/n8n.ts';
import { safeAutomationPayload } from '../lib/automationReleasePolicy.ts';

const workflow = JSON.parse(readFileSync(
  new URL('../integrations/n8n/whatsapp-inquiry-triage.json', import.meta.url), 'utf8'
));
const [hook, read, verify, classify, sign, post, confirm] = workflow.nodes;
const secret = randomBytes(32).toString('hex');
const runId = '905b3436-0876-4d0d-b432-c110f5cb5ee5';
const run = (triggerPayload = {source:'red-planet-automations-dashboard'}) => ({
  event:'automation.approved_run', approvalRequired:true,
  workflowId:'960f5a46-a4a4-4bf2-8a75-c98844d45003',runId,
  workflowKey:'whatsapp_inquiry_triage', workflowName:'WhatsApp inquiry triage',
  requestedBy:'10663e33-6bea-49ce-a992-eb5a9bebd5cf',
  callbackPath:'/api/integrations/n8n/callback', sentAt:new Date().toISOString(),
  triggerPayload, actionConfig:{}
});
const incoming = message => ({source:'whatsapp_cloud_api',message});
const digest = (timestamp,raw) => createHmac('sha256',secret).update(timestamp+'.'+raw).digest('hex');
const signedHeaders = (raw,timestamp=String(Date.now())) => ({
  'content-type':'application/json',
  'x-red-planet-signature':'sha256='+digest(timestamp,raw),
  'x-red-planet-timestamp':timestamp
});

// Execute the actual Code node scripts locally and simulate the n8n built-ins.
// No n8n, Meta or Supabase credentials are read and no HTTP requests leave this test.
async function executeCode(node, json, bytes, previous) {
  const AsyncFunction = (async()=>{}).constructor;
  const script = new AsyncFunction('$input','$','require',node.parameters.jsCode);
  const data = {first:()=>({json})};
  const lookup = name => {assert.equal(name,sign.name);return {first:()=>({json:previous})};};
  const moduleFor = name => {assert.equal(name,'crypto');return {timingSafeEqual};};
  const getBinaryDataBuffer = async (idx,key) => {assert.equal(idx,0);assert.equal(key,'data');return bytes;};
  const result = await script.call({helpers:{getBinaryDataBuffer}},data,lookup,moduleFor);
  assert.equal(result.length,1);
  return result[0].json;
}
function hmac(node, input) {
  const p=node.parameters;
  assert.equal(node.typeVersion,2);
  assert.equal(p.type,'SHA256');assert.equal(p.action,'hmac');assert.equal(p.encoding,'hex');
  assert.equal(p.value,"={{ $json.timestamp + '.' + $json.raw }}");
  return {...input,[p.dataPropertyName]:digest(input.timestamp,input.raw)};
}
async function processSignedRun(raw, headers=signedHeaders(raw)) {
  const untrusted=await executeCode(read,{headers},Buffer.from(raw));
  const classified=await executeCode(classify,hmac(verify,untrusted));
  return hmac(sign,classified);
}

test('inactive n8n template only targets the fixed Red Planet callback and includes no credentials',()=>{
  assert.equal(workflow.active,false);assert.equal(workflow.settings.saveDataSuccessExecution,'none');
  assert.equal(workflow.settings.saveDataErrorExecution,'none');
  assert.equal(workflow.nodes.length,7);
  assert.deepEqual(workflow.nodes.map(n=>n.type.split('.').pop()),['webhook','code','crypto','code','crypto','httpRequest','code']);
  for (const [i,n] of workflow.nodes.entries()) {
    assert.equal(n.credentials,undefined);
    if (i+1<workflow.nodes.length)assert.deepEqual(workflow.connections[n.name].main,[[{node:workflow.nodes[i+1].name,type:'main',index:0}]]);
  }
  assert.equal(hook.parameters.httpMethod,'POST');assert.equal(hook.parameters.options.rawBody,true);
  assert.equal(hook.parameters.responseMode,'lastNode');assert.equal(hook.parameters.responseData,'firstEntryJson');
  const http = post.parameters;
  assert.equal(http.url,'https://red-planet-callback.invalid/api/integrations/n8n/callback');
  assert.equal(http.options.redirect.redirect.followRedirects,false);
  assert.equal(http.method,'POST');assert.equal(http.rawContentType,'application/json');
  assert.equal(http.body,'={{ $json.raw }}');
  assert.deepEqual(http.headerParameters.parameters,[
    {name:'X-Red-Planet-Timestamp',value:'={{ $json.timestamp }}'},
    {name:'X-Red-Planet-Signature',value:"={{ 'sha256=' + $json.digest }}"}
  ]);
});

test('dashboard and incoming messages round-trip through portal signatures and n8n code without sending', async t=>{
  const oldUrl=process.env.N8N_WEBHOOK_URL,oldSecret=process.env.N8N_SHARED_SECRET;
  t.after(()=>{
    if(oldUrl===undefined)delete process.env.N8N_WEBHOOK_URL;else process.env.N8N_WEBHOOK_URL=oldUrl;
    if(oldSecret===undefined)delete process.env.N8N_SHARED_SECRET;else process.env.N8N_SHARED_SECRET=oldSecret;
  });
  process.env.N8N_WEBHOOK_URL='https://n8n.example.test/webhook/'+hook.parameters.path;
  process.env.N8N_SHARED_SECRET=secret;
  let outcome;
  t.mock.method(globalThis,'fetch',async (url,request)=>{
    assert.equal(url,process.env.N8N_WEBHOOK_URL);
    const signed=await processSignedRun(request.body,Object.fromEntries(new Headers(request.headers)));
    assert.equal(verifyN8nCallback(signed.raw,signed.timestamp,'sha256='+signed.digest),true);
    const body=JSON.parse(signed.raw);
    assert.equal(body.runId,runId);assert.equal(body.status,'succeeded');
    assert.equal(safeAutomationPayload(body.result),true);
    outcome=body.result;
    const ack=await executeCode(confirm,{ok:true,runId,status:'succeeded'},undefined,signed);
    return Response.json(ack);
  });
  for (const [message,queue] of [[undefined,'sales'],['Tatizo la malipo','support'],['Bei ya studio ni gani?','sales'],['Refund and pricing','human_escalation'],['Hello 👋','general']]) {
    const ack=await dispatchN8nAutomation(run(message===undefined?undefined:incoming(message)));
    assert.equal(ack.executionId,'wa:'+runId);
    assert.deepEqual(outcome,{queue,requiresHumanReview:true,outboundSent:false,synthetic:message===undefined});
  }
});
test('rejects malformed, tampered, stale, unapproved, misrouted and over-permissive requests',async()=>{
  const valid = JSON.stringify(run());
  await assert.rejects(processSignedRun(valid+' ',signedHeaders(valid)));
  await assert.rejects(processSignedRun(valid,signedHeaders(valid,String(Date.now()-360000))));
  await assert.rejects(processSignedRun(valid,signedHeaders(valid,String(Date.now()+360000))));
  await assert.rejects(processSignedRun(valid,{}));
  await assert.rejects(processSignedRun('x'.repeat(96001)));
  for(const override of [
    {approvalRequired:false},{workflowKey:'instagram_approved_publish'},{event:'webhook'},
    {sentAt:'invalid'},{runId:'not-a-uuid'},{callbackPath:'https://other.example.test'},
    {triggerPayload:{source:'wrong'}},{triggerPayload:{source:'red-planet-automations-dashboard',message:'extra'}},
    {triggerPayload:incoming(' ')},{triggerPayload:incoming('x'.repeat(2001))},
    {triggerPayload:{...incoming('hello'),recipient:'sample'}},
  ]) await assert.rejects(processSignedRun(JSON.stringify({...run(),...override})));
  const signed=await processSignedRun(valid);
  await assert.rejects(executeCode(confirm,{ok:true,status:'succeeded',runId:'different'},undefined,signed));
  await assert.rejects(executeCode(confirm,{ok:false,status:'succeeded',runId},undefined,signed));
});
