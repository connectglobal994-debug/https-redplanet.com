import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { receiveWhatsApp, verifiedWhatsAppRun, whatsAppChallenge, whatsAppInboundConfigured } from '../lib/whatsappInbound.ts';
import { safeAutomationPayload, safeAutomationRunRequest } from '../lib/automationReleasePolicy.ts';

const url = 'https://example.test/api/integrations/whatsapp/webhook';
const workflowId = randomUUID();
const env = {
  WHATSAPP_PHONE_NUMBER_ID: '777700000001',
  WHATSAPP_REVIEWER_USER_ID: randomUUID(),
  WHATSAPP_APP_SECRET: randomBytes(32).toString('hex'),
  WHATSAPP_VERIFY_TOKEN: 'sample-test-token',
  RP_WHATSAPP_INBOUND_ENABLED: 'true',
};
const text = (body = 'Hello, how much is a studio session?', offset = 0) => ({
  type: 'text', text: {body}, id: 'wamid.' + randomUUID(), from: '000000111222',
  timestamp: String(Math.floor(Date.now() / 1000) + offset),
});
const change = (messages, phone = env.WHATSAPP_PHONE_NUMBER_ID) => ({
  field: 'messages', value: { messaging_product: 'whatsapp', metadata: {phone_number_id:phone},
    contacts: [{profile:{name:'Customer name'}}], messages },
});
const payload = (...changes) => ({object:'whatsapp_business_account',entry:[{id:'123',changes}]});
const sign = body => 'sha256=' + createHmac('sha256', env.WHATSAPP_APP_SECRET).update(body).digest('hex');
const request = (data, signature) => {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  return new Request(url, {method:'POST', body, headers:{'X-Hub-Signature-256':signature ?? sign(body)}});
};

function database(role = 'administrator', active = true) {
  const store = new Map();
  const paths = [];
  const admin = async (path, options) => {
    paths.push(path);
    if (path.startsWith('user_roles?')) return [{role}];
    if (path.startsWith('rp_automation_workflows?')) return active ? [{id:workflowId}] : [];
    if (path==='rp_automation_runs?on_conflict=id') {
      assert.equal(options.method,'POST');
      assert.equal(options.headers.Prefer,'resolution=ignore-duplicates,return=minimal');
      const rows = JSON.parse(options.body);
      for (const row of rows) if (!store.has(row.id)) store.set(row.id,row);
      return;
    }
    const id = new URL('https://test.invalid/' + path).searchParams.get('id')?.slice(3);
    const row = store.get(id);
    if (path.includes('status=eq.awaiting_approval')) return row?.status==='awaiting_approval' ? [{result:row.result}] : [];
    throw Error('Unexpected request');
  };
  return {admin, store, paths};
}

test('Meta verification requires matching token and echoes only the numeric challenge', async () => {
  const target = url+'?hub.mode=subscribe&hub.challenge=123456&hub.verify_token='+env.WHATSAPP_VERIFY_TOKEN;
  const result = whatsAppChallenge(target,env);
  assert.equal(result.status,200);
  assert.equal(await result.text(),'123456');
  assert.equal(whatsAppChallenge(target,{}).status,503);
  assert.equal(whatsAppChallenge(target,{...env, WHATSAPP_APP_SECRET:env.WHATSAPP_VERIFY_TOKEN}).status,503);
  for (const invalid of [target+'wrong',target.replace('subscribe','unsubscribe'),target.replace('123456','html')]) {
    assert.equal(whatsAppChallenge(invalid,env).status,403);
  }
});

test('no writes occur while paused or when authentication, pairing or body limits fail', async () => {
  const data = payload(change([text()]));
  const db = database();
  assert.equal(whatsAppInboundConfigured(env),true);
  for (const patch of [{RP_WHATSAPP_INBOUND_ENABLED:'false'}, {WHATSAPP_REVIEWER_USER_ID:'invalid'}, {WHATSAPP_PHONE_NUMBER_ID:'bad'}, {WHATSAPP_APP_SECRET:''}]) {
    assert.equal((await receiveWhatsApp(request(data),db.admin,true,{...env,...patch})).status,503);
  }
  assert.equal((await receiveWhatsApp(request(data),db.admin,false,env)).status,503);
  assert.equal((await receiveWhatsApp(request(data,''),db.admin,true,env)).status,401);
  assert.equal((await receiveWhatsApp(request(JSON.stringify(data)+' ',sign(JSON.stringify(data))),db.admin,true,env)).status,401);
  assert.equal((await receiveWhatsApp(request('{'),db.admin,true,env)).status,400);
  assert.equal((await receiveWhatsApp(request('x'.repeat(3*1024*1024+1)),db.admin,true,env)).status,413);
  assert.equal(db.paths.length,0);
});

test('a signed batch ignores other phone numbers, statuses, media and out-of-window events',async () => {
  const db = database();
  const data = payload(change([text()],'12345'),change([{type:'image'},text('future',400),text('stale',-8*86400)]),
    {field:'messages',value:{statuses:[{status:'delivered'}]}});
  assert.equal((await receiveWhatsApp(request(data),db.admin,true,env)).status,200);
  assert.equal(db.paths.length,0);
});

test('signed retries create only pending approval runs with minimal contact information and no external action',async () => {
  const db = database();
  const sample = text('Price? hello@example.test +254 700 000 000 https://example.test');
  const data = payload(change([sample,sample]),change([text('OTP: 123456'),text('a'.repeat(1998)+'🚀'.repeat(100))]));
  for (let i=0;i<2;i++) assert.equal((await receiveWhatsApp(request(data),db.admin,true,env)).status,200);
  assert.equal(db.store.size,3);
  assert.ok(db.paths.some(path=>path.includes('requires_approval=eq.true&status=eq.enabled&enabled=eq.true')));
  assert.ok(db.paths.some(path=>path.includes('user_id=eq.'+env.WHATSAPP_REVIEWER_USER_ID)));
  for(const run of db.store.values()){
    assert.equal(run.requested_by,env.WHATSAPP_REVIEWER_USER_ID);
    assert.equal(run.workflow_id,workflowId);
    assert.equal(run.status,'awaiting_approval');
    assert.equal(run.trigger_payload.source,'whatsapp_cloud_api');
    assert.ok(run.trigger_payload.message.length<=2000);
    assert.ok(run.trigger_payload.message.isWellFormed());
    assert.equal(safeAutomationPayload(run.trigger_payload),true);
    assert.equal(safeAutomationRunRequest(run.trigger_payload),false);
    for(const value of [sample.from,sample.id,'Customer name','OTP: 123456','hello@example.test','254 700','https://example.test',env.WHATSAPP_APP_SECRET])
      assert.equal(JSON.stringify(run).includes(value),false);
    assert.equal(await verifiedWhatsAppRun(db.admin,run,env),true);
  }
});

test('owner binding, payload, workflow and signed receipt must all match at approval', async () => {
  const db=database('platform_owner');
  await receiveWhatsApp(request(payload(change([text()]))),db.admin,true,env);
  const [run] = db.store.values();
  assert.equal(await verifiedWhatsAppRun(db.admin,run,env),true);
  for (const mutation of [{id:randomUUID()},{requested_by:randomUUID()},{workflow_id:randomUUID()},
    {trigger_payload:{...run.trigger_payload,message:'forged'}},{trigger_payload:{...run.trigger_payload,to:'123'}}])
    assert.equal(await verifiedWhatsAppRun(db.admin,{...run,...mutation},env),false);
  assert.equal(await verifiedWhatsAppRun(db.admin,run,{...env,WHATSAPP_APP_SECRET:'rotated'}),false);
  const revoked = database('member');
  revoked.store.set(run.id,run);
  assert.equal(await verifiedWhatsAppRun(revoked.admin,run,env),false);
  run.result.whatsappReceipt='fake';
  assert.equal(await verifiedWhatsAppRun(db.admin,run,env),false);
});

test('missing approved workflow, invalid reviewer or backend failure produce a retry response without leakage',async()=>{
  const data=payload(change([text()]));
  for (const db of [database('member'),database('administrator',false)]) {
    assert.equal((await receiveWhatsApp(request(data),db.admin,true,env)).status,503);
    assert.equal(db.store.size,0);
  }
  const error = await receiveWhatsApp(request(data),async()=>{throw Error('private details');},true,env);
  assert.equal(error.status,503);
  assert.equal(await error.text(),'');
});
