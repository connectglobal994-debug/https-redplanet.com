import test from 'node:test';
import assert from 'node:assert/strict';
import { safeInternalRedirect } from '../lib/safeInternalRedirect.ts';

test('safe internal redirect preserves an application destination', () => {
  assert.equal(safeInternalRedirect('/jobs/123e4567-e89b-12d3-a456-426614174000/apply'), '/jobs/123e4567-e89b-12d3-a456-426614174000/apply');
});

test('safe internal redirect preserves query strings for post-login continuation', () => {
  assert.equal(safeInternalRedirect('/career/profile?next=%2Fjobs%2Fabc'), '/career/profile?next=%2Fjobs%2Fabc');
});

test('safe internal redirect rejects protocol-relative and external destinations', () => {
  assert.equal(safeInternalRedirect('//evil.example/login'), null);
  assert.equal(safeInternalRedirect('https://evil.example/login'), null);
});

test('safe internal redirect rejects backslashes, control characters, and oversized values', () => {
  assert.equal(safeInternalRedirect('/\\\\evil.example'), null);
  assert.equal(safeInternalRedirect('/jobs/\nnext'), null);
  assert.equal(safeInternalRedirect('/' + 'a'.repeat(2050)), null);
});
