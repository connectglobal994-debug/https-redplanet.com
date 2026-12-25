import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBotTelemetry } from '../lib/tradingTelemetryContract.ts';
const id='12345678-1234-4123-8123-123456789012';
const now=Date.parse('2026-12-26T09:00:00.000Z');
const sample={schema_version:'rp-telemetry-v1',workspace_id:id,mode:'dry_run',emitted_at:new Date(now).toISOString(),sequence:10,status:'healthy',broker_connected:false,dry_run:true,order_execution_enabled:false};
test('a fresh, read-only dry-run event is accepted',()=>assert.deepEqual(validateBotTelemetry(sample,id,9,now),sample));
test('backtest and demo observations are allowed without execution',()=>{
  assert.ok(validateBotTelemetry({...sample,mode:'backtest'},id,9,now));
  assert.ok(validateBotTelemetry({...sample,mode:'demo',broker_connected:true,dry_run:false},id,9,now));
});
test('rejects duplicate, out-of-order and fractional sequences',()=>{
  for (const seq of [9,8,-1,10.5,Infinity]) assert.equal(validateBotTelemetry({...sample,sequence:seq},id,9,now),null);
});
test('rejects cross-workspace, unsupported-schema and live data',()=>{
  for(const patch of [{workspace_id:'22345678-1234-4123-8123-123456789012'},{schema_version:'v2'},{mode:'live'},{order_execution_enabled:true}]) assert.equal(validateBotTelemetry({...sample,...patch},id,9,now),null);
});
test('rejects stale or future observations',()=>{
  for(const t of [now-120001,now+30001]) assert.equal(validateBotTelemetry({...sample,emitted_at:new Date(t).toISOString()},id,9,now),null);
});
test('rejects credential fields, extra data and dry-run broker connections',()=>{
  for(const patch of [{password:'synthetic'},{token:'synthetic'},{account_number:'synthetic'},{broker_connected:true},{dry_run:false}]) assert.equal(validateBotTelemetry({...sample,...patch},id,9,now),null);
});
test('rejects malformed and missing data',()=>{
  for(const body of [null,[],{},'x',{...sample,sequence:'10'},{...sample,status:'other'}]) assert.equal(validateBotTelemetry(body,id,9,now),null);
});
