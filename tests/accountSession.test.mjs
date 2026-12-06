import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { GET, POST } from '../app/api/account/session/route.ts';

const originalFetch = globalThis.fetch;
const originalEnv = {
  url: process.env.SUPABASE_URL,
  key: process.env.SUPABASE_ANON_KEY,
  nodeEnv: process.env.NODE_ENV,
};

function configureAuth() {
  process.env.SUPABASE_URL = 'https://auth-test.invalid';
  process.env.SUPABASE_ANON_KEY = 'test-public-key';
  process.env.NODE_ENV = 'production';
}

function restore() {
  globalThis.fetch = originalFetch;
  if (originalEnv.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = originalEnv.url;
  if (originalEnv.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = originalEnv.key;
  if (originalEnv.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = originalEnv.nodeEnv;
}

test('password sign-in stores HttpOnly access and long-lived refresh cookies', async () => {
  configureAuth();
  globalThis.fetch = async () => Response.json({
    access_token: 'access-one', refresh_token: 'refresh-one', expires_in: 3600,
    user: { id: 'user-123' },
  });
  try {
    const request = new NextRequest('https://redplanet.test/api/account/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.test', password: 'test-password-123' }),
    });
    const response = await POST(request);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control') || '', /private, no-store/);
    assert.match(response.headers.get('vary') || '', /cookie/i);
    const cookies = response.headers.getSetCookie().join(';');
    assert.match(cookies, /rp_access_token=access-one/);
    assert.match(cookies, /rp_refresh_token=refresh-one/);
    assert.match(cookies, /HttpOnly/i);
    assert.match(cookies, /Max-Age=31536000/i);
    assert.match(cookies, /Secure/i);
  } finally { restore(); }
});

test('expired access token rotates both cookies using the refresh token', async () => {
  configureAuth();
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push(String(url));
    if (String(url).endsWith('/auth/v1/user')) return Response.json({ message: 'expired' }, { status: 401 });
    if (String(url).includes('grant_type=refresh_token')) {
      const body = JSON.parse(init.body);
      assert.equal(body.refresh_token, 'refresh-old');
      return Response.json({
        access_token: 'access-two', refresh_token: 'refresh-two', expires_in: 1800,
        user: { id: 'user-123', email: 'member@example.test' },
      });
    }
    throw new Error('Unexpected auth request: ' + url);
  };
  try {
    const request = new NextRequest('https://redplanet.test/api/account/session', {
      headers: { cookie: 'rp_access_token=access-old; rp_refresh_token=refresh-old' },
    });
    const response = await GET(request);
    assert.match(response.headers.get('cache-control') || '', /private, no-store/);
    assert.match(response.headers.get('vary') || '', /cookie/i);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      authenticated: true, user: { id: 'user-123', email: 'member@example.test' },
    });
    const cookies = response.headers.getSetCookie().join(';');
    assert.match(cookies, /rp_access_token=access-two/);
    assert.match(cookies, /rp_refresh_token=refresh-two/);
    assert.equal(calls.length, 2);
  } finally { restore(); }
});

test('invalid access token without a refresh token clears the session cookies', async () => {
  configureAuth();
  globalThis.fetch = async () => Response.json({ message: 'expired' }, { status: 401 });
  try {
    const request = new NextRequest('https://redplanet.test/api/account/session', {
      headers: { cookie: 'rp_access_token=access-expired' },
    });
    const response = await GET(request);
    assert.match(response.headers.get('cache-control') || '', /private, no-store/);
    assert.match(response.headers.get('vary') || '', /cookie/i);
    assert.deepEqual(await response.json(), { authenticated: false });
    const cookies = response.headers.getSetCookie().join(';');
    assert.match(cookies, /rp_access_token=/);
    assert.match(cookies, /rp_refresh_token=/);
    assert.match(cookies, /Max-Age=0/i);
  } finally { restore(); }
});
