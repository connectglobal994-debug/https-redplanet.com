import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = 'https://redplanet-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_only';

const { supabaseAdmin } = await import('../lib/supabaseAdmin.ts');

async function withFetch(stub, run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test('Supabase admin accepts an empty successful 201 write response', async () => {
  await withFetch(async () => new Response(null, { status: 201 }), async () => {
    const result = await supabaseAdmin('rp_job_ingestion_runs', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ provider: 'Jobicy' }),
    });
    assert.equal(result, undefined);
  });
});

test('Supabase admin parses a successful JSON representation response', async () => {
  await withFetch(async () => new Response('[{"id":"run-123"}]', {
    status: 201,
    headers: { 'content-type': 'application/json' },
  }), async () => {
    const result = await supabaseAdmin('rp_job_ingestion_runs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ provider: 'Jobicy' }),
    });
    assert.deepEqual(result, [{ id: 'run-123' }]);
  });
});

test('Supabase admin reports invalid non-empty JSON with a controlled error', async () => {
  await withFetch(async () => new Response('{not-json', { status: 200 }), async () => {
    await assert.rejects(
      () => supabaseAdmin('rp_job_ingestion_runs'),
      /Supabase request returned an invalid JSON response/,
    );
  });
});

test('Supabase admin preserves HTTP status and bounded response detail on failure', async () => {
  await withFetch(async () => new Response('database unavailable', { status: 503 }), async () => {
    await assert.rejects(
      () => supabaseAdmin('rp_job_ingestion_runs'),
      /Supabase request failed \(503\): database unavailable/,
    );
  });
});
