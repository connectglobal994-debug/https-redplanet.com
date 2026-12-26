import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {REHEARSALS,rehearsalDefaults,rehearseWorkflow} from '../lib/automationRehearsal.ts';
import {automationSameOrigin,safeAutomationRunRequest} from '../lib/automationReleasePolicy.ts';
import {dispatchN8nAutomation,isN8nConfigured,verifyN8nCallback} from '../lib/n8n.ts';
test('all nine local workflow previews and planned email draft are usable without side effects',()=>{
  assert.equal(REHEARSALS.filter(x=>!x.planned).length,9);
  assert.equal(REHEARSALS.filter(x=>x.planned).length,1);
  for(const x of REHEARSALS){
    const r=rehearseWorkflow(x.key,rehearsalDefaults(x.key));
    assert.ok(r.output.length>10);assert.equal(r.dispatched,false);assert.equal(r.persisted,false);
  }
});
test('rehearsal validates values, handles edge cases and rejects unknown fields',()=>{
  assert.match(rehearseWorkflow('performance_signals',{previous:'0',current:'10'}).output,/Not defined/);
  assert.match(rehearseWorkflow('performance_signals',{previous:'100',current:'125'}).output,/25.00%/);
  assert.match(rehearseWorkflow('trading_risk_monitor',{heartbeat:'61',threshold:'60'}).output,/STALE/);
  assert.match(rehearseWorkflow('whatsapp_inquiry_triage',{message:'urgent refund'}).output,/Human escalation/);
  assert.throws(()=>rehearseWorkflow('platform_health_monitor',{service:'demo',status:'999'}));
  assert.throws(()=>rehearseWorkflow('performance_signals',{previous:'NaN',current:'10'}));
  assert.throws(()=>rehearseWorkflow('email_draft_review',{subject:'a',message:'sk-test-secretabcdefghijk'}));
  assert.throws(()=>rehearseWorkflow('daily_news_digest',{headline:'a',notes:'b',extra:'c'}));
  assert.throws(()=>rehearseWorkflow('unknown',{}));
});
test('only same-origin mutations and fixed dashboard envelope are accepted',()=>{
  const url='https://portal.example/api/automations';
  for(const origin of ['https://other.example','null',undefined]){
    assert.equal(automationSameOrigin({url,headers:new Headers(origin?{origin}:{})}),false);
  }
  assert.equal(automationSameOrigin({url,headers:new Headers({origin:'https://portal.example','sec-fetch-site':'same-origin'})}),true);
  assert.equal(automationSameOrigin({url,headers:new Headers({origin:'https://portal.example','sec-fetch-site':'cross-site'})}),false);
  assert.equal(safeAutomationRunRequest({source:'red-planet-automations-dashboard'}),true);
  for(const payload of [{},{source:'other'},{source:'red-planet-automations-dashboard',recipient:'not-approved'},{source:'red-planet-automations-dashboard',amount:100}])assert.equal(safeAutomationRunRequest(payload),false);
});
test('n8n signatures: valid body, tampering, expiry, configuration, and mocked transport',async()=>{
  const oldUrl=process.env.N8N_WEBHOOK_URL,oldSecret=process.env.N8N_SHARED_SECRET,oldFetch=globalThis.fetch;
  const secret='test-only-long-signature-key-123456789';
  try{
    process.env.N8N_SHARED_SECRET=secret;
    for(const url of ['http://example.test/webhook','https://user:pass@example.test','https://example.test/#fragment']){
      process.env.N8N_WEBHOOK_URL=url;assert.equal(isN8nConfigured(),false);
    }
    process.env.N8N_WEBHOOK_URL='https://example.test/webhook';
    process.env.N8N_SHARED_SECRET='short';assert.equal(isN8nConfigured(),false);
    process.env.N8N_SHARED_SECRET=secret;assert.equal(isN8nConfigured(),true);
    const body='{"status":"completed"}',now=String(Date.now()),expired=String(Date.now()-360000);
    const sign=(timestamp,raw)=>'sha256='+createHmac('sha256',secret).update(timestamp+'.'+raw).digest('hex');
    assert.equal(verifyN8nCallback(body,now,sign(now,body)),true);
    assert.equal(verifyN8nCallback(body+' ',now,sign(now,body)),false);
    assert.equal(verifyN8nCallback(body,expired,sign(expired,body)),false);
    globalThis.fetch=async(url,opts)=>{
      assert.equal(url,'https://example.test/webhook');assert.equal(opts.redirect,'error');
      assert.equal(verifyN8nCallback(opts.body,opts.headers['X-Red-Planet-Timestamp'],opts.headers['X-Red-Planet-Signature']),true);
      return new Response(JSON.stringify({executionId:'synthetic-run'}),{status:202});
    };
    const response=await dispatchN8nAutomation({event:'automation.approved_run',runId:'example',workflowId:'example',workflowKey:'daily_news_digest',workflowName:'Demo',requestedBy:'example',triggerPayload:{source:'red-planet-automations-dashboard'},actionConfig:{},approvalRequired:true,callbackPath:'/api/integrations/n8n/callback',sentAt:new Date().toISOString()});
    assert.equal(response.executionId,'synthetic-run');
  }finally{
    if(oldUrl===undefined)delete process.env.N8N_WEBHOOK_URL;else process.env.N8N_WEBHOOK_URL=oldUrl;
    if(oldSecret===undefined)delete process.env.N8N_SHARED_SECRET;else process.env.N8N_SHARED_SECRET=oldSecret;
    globalThis.fetch=oldFetch;
  }
});
