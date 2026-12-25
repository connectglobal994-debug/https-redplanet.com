import test from 'node:test';
import assert from 'node:assert/strict';
import { workflowReadiness, safeAutomationPayload, automationReleaseEnabled } from '../lib/automationReleasePolicy.ts';
const env = { RP_AUTOMATION_EXECUTION_ENABLED: 'true', N8N_APPROVED_WORKFLOW_KEYS: 'daily_news_digest', OPENAI_API_KEY: 'test-placeholder' };
test('release switch defaults to paused and accepts only explicit true', () => {
  for (const value of [undefined, '', 'false','TRUE','1']) assert.equal(automationReleaseEnabled({ RP_AUTOMATION_EXECUTION_ENABLED: value }), false);
  assert.equal(automationReleaseEnabled(env), true);
});
test('transport success alone cannot release a workflow', () => {
  assert.equal(workflowReadiness('daily_news_digest','n8n',{},true,true).ready,false);
});
test('individual reviewed workflow may pass presence checks but not mismatched integrations', () => {
  assert.equal(workflowReadiness('daily_news_digest','n8n',env,true,true).ready,true);
  assert.equal(workflowReadiness('daily_news_digest','meta_graph_api',env,true,true).ready,false);
  assert.equal(workflowReadiness('unknown','n8n',{...env,N8N_APPROVED_WORKFLOW_KEYS:'unknown'},true,true).ready,false);
});
test('invalid transport or missing privileged storage blocks even present environment values', () => {
  assert.equal(workflowReadiness('daily_news_digest','n8n',env,false,true).ready,false);
  assert.equal(workflowReadiness('daily_news_digest','n8n',env,true,false).ready,false);
});
test('Instagram cannot pass without its provider credentials and explicit key approval', () => {
  assert.equal(workflowReadiness('instagram_approved_publish','meta_graph_api',{...env, N8N_APPROVED_WORKFLOW_KEYS:'instagram_approved_publish'},true,true).ready,false);
});
test('trading monitor refuses any mode other than explicit read-only demo', () => {
  const c = {...env,N8N_APPROVED_WORKFLOW_KEYS:'trading_risk_monitor',RP_TRADING_API_URL:'https://example.invalid',RP_TRADING_API_SECRET:'test'};
  assert.equal(workflowReadiness('trading_risk_monitor','red_planet_trading_api',c,true,true).ready,false);
  assert.equal(workflowReadiness('trading_risk_monitor','red_planet_trading_api',{...c,RP_TRADING_MONITOR_MODE:'demo_read_only'},true,true).ready,true);
});
test('reject credential fields, deep inputs, oversized inputs and malformed bodies', () => {
  for (const value of [null, [], {nested:{api_key:'test'}}, {password:'test'}, {large:'x'.repeat(16001)}, {nested:{refreshToken:'test'}}, {key:'sb_secret_abcdefghijklmno'}]) assert.equal(safeAutomationPayload(value),false);
  assert.equal(safeAutomationPayload({source:'dashboard',draft:{title:'Test'}}),true);
});
