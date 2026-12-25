import test from 'node:test';
import assert from 'node:assert/strict';
// The module captures configuration at import time; use test-only dummy values.
process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_unit_test';
const { supabaseAdmin } = await import('../lib/supabaseAdmin.ts');

test('supabaseAdmin accepts an empty HTTP 201 response for return=minimal', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 201 });
  try {
    const result = await supabaseAdmin('rp_jobs', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify([{ title: 'QA fixture' }]),
    });
    assert.equal(result, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin accepts an empty HTTP 204 response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 204 });
  try {
    const result = await supabaseAdmin('rp_jobs?id=eq.fixture', { method: 'PATCH' });
    assert.equal(result, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin returns parsed JSON when PostgREST returns a representation', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json([{ id: 'fixture-id' }], { status: 201 });
  try {
    const result = await supabaseAdmin('rp_job_ingestion_runs', { method: 'POST' });
    assert.deepEqual(result, [{ id: 'fixture-id' }]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin reports malformed non-empty JSON distinctly', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{', { status: 200 });
  try {
    await assert.rejects(
      () => supabaseAdmin('rp_jobs', { method: 'GET' }),
      /Supabase returned invalid JSON \(200\)/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin preserves useful details from non-2xx responses', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('permission denied', { status: 403 });
  try {
    await assert.rejects(
      () => supabaseAdmin('rp_jobs', { method: 'POST' }),
      /Supabase request failed \(403\): permission denied/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('supabaseAdmin accepts a whitespace-only successful response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('  \n\t', { status: 201 });
  try {
    assert.equal(await supabaseAdmin('rp_jobs', { method: 'POST' }), undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin preserves request headers and does not expose an opaque key as a bearer token', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://unit-test.supabase.co/rest/v1/rp_jobs');
    assert.equal(init.method, 'POST');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.headers.get('prefer'), 'return=minimal');
    assert.equal(init.headers.get('apikey'), 'sb_secret_unit_test');
    assert.equal(init.headers.get('authorization'), null);
    assert.equal(init.body, '{}');
    return new Response(null, { status: 201 });
  };
  try {
    assert.equal(await supabaseAdmin('rp_jobs', {
      method: 'POST', headers: { Prefer: 'return=minimal' }, body: '{}'
    }), undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supabaseAdmin does not include malformed successful response content in errors', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('private-test-marker', { status: 200 });
  try {
    await assert.rejects(
      () => supabaseAdmin('rp_jobs'),
      (error) => error.message === 'Supabase returned invalid JSON (200)',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
