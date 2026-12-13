import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseTradingConnectionRequest,
} from '../lib/tradingRules.ts';

const connectionRoute = readFileSync(
  new URL('../app/api/trading/connection-requests/route.ts', import.meta.url),
  'utf8',
);
const workspaceRoute = readFileSync(
  new URL('../app/api/trading/workspace/route.ts', import.meta.url),
  'utf8',
);
const tradingClient = readFileSync(
  new URL('../components/trading/TradingWorkspaceClient.tsx', import.meta.url),
  'utf8',
);

test('connection request parser accepts only non-sensitive demo broker details', () => {
  assert.deepEqual(parseTradingConnectionRequest({
    brokerName: 'Example Broker',
    brokerServer: 'Example-Demo-01',
    notes: 'Requesting demo access',
  }), {
    ok: true,
    value: {
      brokerName: 'Example Broker',
      brokerServer: 'Example-Demo-01',
      notes: 'Requesting demo access',
      requestedEnvironment: 'demo',
    },
  });
});

test('connection request parser rejects credentials and caller-controlled identity or status fields', () => {
  for (const field of [
    'password',
    'investorPassword',
    'apiKey',
    'token',
    'user_id',
    'status',
    'requestedEnvironment',
    'provider',
    'staff_notes',
  ]) {
    const result = parseTradingConnectionRequest({
      brokerName: 'Example Broker',
      [field]: 'must-not-be-accepted',
    });
    assert.equal(result.ok, false, field + ' must not be accepted');
  }
});

test('connection request parser enforces broker and notes limits', () => {
  assert.equal(parseTradingConnectionRequest({ brokerName: 'A' }).ok, false);
  assert.equal(parseTradingConnectionRequest({ brokerName: 'x'.repeat(121) }).ok, false);
  assert.equal(parseTradingConnectionRequest({ brokerName: 'Broker', brokerServer: 'x'.repeat(161) }).ok, false);
  assert.equal(parseTradingConnectionRequest({ brokerName: 'Broker', notes: 'x'.repeat(1001) }).ok, false);
  assert.equal(parseTradingConnectionRequest(null).ok, false);
  assert.equal(parseTradingConnectionRequest([]).ok, false);
});

test('connection request API authenticates, derives user identity server-side and limits reads to that owner', () => {
  assert.match(connectionRoute, /getAuthenticatedUserId\(request\)/);
  assert.match(connectionRoute, /hasSameOrigin\(request\)/);
  assert.match(connectionRoute, /new URL\(origin\)\.origin === new URL\(request\.url\)\.origin/);
  assert.match(connectionRoute, /user_id:\s*'eq\.'\s*\+\s*userId/);
  assert.match(connectionRoute, /user_id:\s*userId/);
  assert.match(connectionRoute, /status:\s*'pending'/);
  assert.match(connectionRoute, /requested_environment:\s*'demo'/);
  assert.match(connectionRoute, /limit:\s*'3'/);
  assert.match(connectionRoute, /Cache-Control.*private, no-store/);
  assert.doesNotMatch(connectionRoute, /body\.password|body\.token|body\.apiKey/);
});

test('workspace API continues to force demo environment and disable bot execution', () => {
  assert.match(workspaceRoute, /environment:\s*'demo'/);
  assert.match(workspaceRoute, /bot_enabled:\s*false/);
  assert.match(workspaceRoute, /executionAvailable:\s*false/);
  assert.match(workspaceRoute, /user_id:\s*`eq\.\$\{userId\}`/);
});

test('trading client never asks for MT5 credentials and clearly labels the bridge as unverified', () => {
  assert.match(tradingClient, /Never enter an MT5 password/);
  assert.match(tradingClient, /does not connect MT5 or enable trading/);
  assert.match(tradingClient, /not proof of a working MT5 session/);
  assert.doesNotMatch(tradingClient, /name=["'](?:password|investorPassword|apiKey|token)["']/i);
});
