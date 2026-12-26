import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { POST } from '../app/api/account/signup/route.ts';

test('signup confirmation points to the canonical domain and does not trust request body or host', async () => {
  const originalFetch = globalThis.fetch;
  const keys = ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','NODE_ENV','VERCEL_ENV','NEXT_PUBLIC_SITE_URL'];
  const env = Object.fromEntries(keys.map(k => [k,process.env[k]]));
  Object.assign(process.env,{SUPABASE_URL:'https://zvrlblrjrjklypxwjkyf.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-public',NODE_ENV:'production',VERCEL_ENV:'production',NEXT_PUBLIC_SITE_URL:'https://old-domain.invalid'});
  try {
    globalThis.fetch = async (url, init) => {
      const endpoint = new URL(url);
      assert.equal(endpoint.searchParams.get('redirect_to'),'https://www.xxxredplanet.com/account');
      assert.equal(endpoint.origin,'https://zvrlblrjrjklypxwjkyf.supabase.co');
      assert.equal(JSON.parse(init.body).data.full_name,'Test Member');
      return Response.json({id:'test-id'});
    };
    const response = await POST(new NextRequest('https://www.xxxredplanet.com/api/account/signup',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'test@example.test',password:'not-a-real-password',fullName:'Test Member',redirectTo:'https://untrusted.invalid'}),
    }));
    assert.equal(response.status,200);
    assert.equal((await response.json()).confirmationRequired,true);
    assert.match(response.headers.get('cache-control') || '',/no-store/);
    assert.equal(response.headers.getSetCookie().length,0);
  } finally {
    globalThis.fetch = originalFetch;
    for (const k of keys) { if(env[k]===undefined) delete process.env[k]; else process.env[k]=env[k]; }
  }
});
