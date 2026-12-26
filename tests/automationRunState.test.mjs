import test from 'node:test';
import assert from 'node:assert/strict';
import { applyN8nCallback, claimApprovedRun, recordDispatchAcknowledgement, recordUnconfirmedDispatch } from '../lib/automationRunState.ts';

const runId = '41a17442-26d5-4f4c-8e58-47f8a9ea57f6';
const now = '2026-12-25T11:00:00.000Z';

function fixture(status = 'awaiting_approval', id = null) {
  let row = { id: runId, status, external_execution_id: id, result: {}, error_summary: null };
  const snapshot = () => ({ ...row });
  async function admin(path, init = {}) {
    // Simulate the atomic database conditional PATCH, rather than external network calls.
    const params = new URLSearchParams(path.split('?')[1]);
    if (params.get('id') !== 'eq.' + row.id) return [];
    if (params.has('status') && params.get('status') !== 'eq.' + row.status) return [];
    if (params.get('external_execution_id') === 'is.null' && row.external_execution_id !== null) return [];
    if (init.method === 'PATCH') {
      assert.equal(init.headers.Prefer, 'return=representation');
      row = { ...row, ...JSON.parse(init.body) };
    }
    return [snapshot()];
  }
  return { admin, snapshot };
}
function callback(status, executionId = 'test-execution', result = {}) {
  return { runId, status, result, errorSummary: null, externalExecutionId: executionId };
}

test('two concurrent approvals claim at most once before dispatch', async () => {
  const state = fixture();
  const claims = await Promise.all([
    claimApprovedRun(state.admin, runId, now),
    claimApprovedRun(state.admin, runId, now),
  ]);
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal(state.snapshot().status, 'queued');
});

test('a signed callback cannot advance an unapproved run', async () => {
  const state = fixture();
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded'), now), 'conflict');
  assert.equal(state.snapshot().status, 'awaiting_approval');
});

test('normal queued to running to succeeded transition preserves execution ID', async () => {
  const state = fixture('queued');
  assert.equal(await applyN8nCallback(state.admin, callback('running'), now), 'updated');
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded', null, { count: 1 }), now), 'updated');
  assert.equal(state.snapshot().status, 'succeeded');
  assert.equal(state.snapshot().external_execution_id, 'test-execution');
  assert.equal(state.snapshot().result.count, 1);
});

test('repeated callback is idempotent and never overwrites terminal results', async () => {
  const state = fixture('queued');
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded', 'test-execution', { count: 1 }), now), 'updated');
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded', 'test-execution', { count: 99 }), now), 'duplicate');
  assert.equal(state.snapshot().result.count, 1);
  assert.equal(await applyN8nCallback(state.admin, callback('running'), now), 'conflict');
  assert.equal(await applyN8nCallback(state.admin, callback('failed'), now), 'conflict');
  assert.equal(state.snapshot().status, 'succeeded');
});

test('callback completing before webhook acknowledgement cannot regress status or ID', async () => {
  const state = fixture('queued');
  await applyN8nCallback(state.admin, callback('succeeded'), now);
  await recordDispatchAcknowledgement(state.admin, runId, 'late-different-id');
  assert.equal(state.snapshot().status, 'succeeded');
  assert.equal(state.snapshot().external_execution_id, 'test-execution');
});

test('ambiguous dispatch remains claimed; a later callback may resolve it', async () => {
  const state = fixture('queued');
  await recordUnconfirmedDispatch(state.admin, runId);
  assert.match(state.snapshot().error_summary, /Delivery not confirmed/);
  assert.equal(await claimApprovedRun(state.admin, runId, now), null);
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded'), now), 'updated');
  assert.equal(state.snapshot().status, 'succeeded');
  assert.equal(state.snapshot().error_summary, null);
});

test('unconfirmed dispatch cannot overwrite a callback that already completed', async () => {
  const state = fixture('queued');
  await applyN8nCallback(state.admin, callback('succeeded'), now);
  assert.equal(await recordUnconfirmedDispatch(state.admin, runId), null);
  assert.equal(state.snapshot().error_summary, null);
});

test('different external execution ID and cancelled runs are rejected', async () => {
  const state = fixture('running', 'known-execution');
  assert.equal(await applyN8nCallback(state.admin, callback('succeeded', 'another-execution'), now), 'conflict');
  assert.equal(state.snapshot().status, 'running');
  const cancelled = fixture('cancelled');
  assert.equal(await applyN8nCallback(cancelled.admin, callback('succeeded'), now), 'conflict');
});
test('concurrent running and terminal callbacks finish without regressing', async () => {
  const state = fixture('queued');
  await Promise.all([
    applyN8nCallback(state.admin, callback('running'), now),
    applyN8nCallback(state.admin, callback('succeeded'), now),
  ]);
  assert.equal(state.snapshot().status, 'succeeded');
});
test('a decline blocks later dispatch and never cancels a previously claimed run',async()=>{
  const {declinePendingRun}=await import('../lib/automationRunState.ts');
  const first=fixture();
  assert.equal((await declinePendingRun(first.admin,runId,now,'reviewer')).status,'cancelled');
  assert.equal(await claimApprovedRun(first.admin,runId,now),null);
  assert.equal(first.snapshot().result.decision,'declined');
  const second=fixture('queued');
  assert.equal(await declinePendingRun(second.admin,runId,now,'reviewer'),null);
  assert.equal(second.snapshot().status,'queued');
});
