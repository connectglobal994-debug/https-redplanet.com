import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const authClient = readFileSync(new URL('../public/account-auth.js', import.meta.url), 'utf8');

test('only an explicit user sign-out deletes the HttpOnly server session', () => {
  const signOutStart = authClient.indexOf('async function signOut()');
  const listenerStart = authClient.indexOf('client.auth.onAuthStateChange(');
  assert.ok(signOutStart >= 0, 'explicit signOut handler exists');
  assert.ok(listenerStart > signOutStart, 'auth state listener follows signOut handler');

  const explicitSignOut = authClient.slice(signOutStart, listenerStart);
  const authStateListener = authClient.slice(listenerStart, authClient.indexOf('window.rpAccountAuth ='));

  assert.match(explicitSignOut, /method: "DELETE"/);
  assert.doesNotMatch(authStateListener, /SIGNED_OUT[\s\S]*method: "DELETE"/);
});

test('failed or missing browser storage falls back to the independent server session', () => {
  assert.match(authClient, /persistSession:\s*true/);
  assert.match(authClient, /async function restoreServerSession\(\)/);
  assert.match(authClient, /return await restoreServerSession\(\)/);
  assert.match(authClient, /browser session sync failed; trying server session/i);
});
