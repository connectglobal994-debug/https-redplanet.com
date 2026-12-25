import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublicSupabaseKey } from '../lib/publicSupabaseKey.ts';
const mockJwt = role => ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({role})).toString('base64url'),'mockSignature'].join('.');
test('only publishable and legacy anon keys can enter browser configuration',()=> {
  assert.equal(isPublicSupabaseKey('sb_publishable_fake'),true);
  assert.equal(isPublicSupabaseKey(mockJwt('anon')),true);
  for(const value of ['sb_secret_fake',mockJwt('service_role'),mockJwt('authenticated'),'','not-a-key','sb_publishable_bad space','a.b.c']) assert.equal(isPublicSupabaseKey(value),false);
});
