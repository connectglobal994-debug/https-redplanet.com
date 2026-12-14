import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AI_PLAN_PRICING } from '../lib/aiPlanPricing.ts';

test('approved AI plan prices and terms are consistent', () => {
  assert.deepEqual(AI_PLAN_PRICING.basic.monthly, { amountMinor: 999, label: '$9.99', periodDays: 30 });
  assert.deepEqual(AI_PLAN_PRICING.basic.annual, { amountMinor: 9900, label: '$99', periodDays: 365 });
  assert.deepEqual(AI_PLAN_PRICING.pro.monthly, { amountMinor: 2000, label: '$20', periodDays: 30 });
  assert.deepEqual(AI_PLAN_PRICING.pro.annual, { amountMinor: 19900, label: '$199', periodDays: 365 });
  assert.equal(AI_PLAN_PRICING.free.monthly.amountMinor, 0);
});

test('pricing page exposes monthly and annual choices and identifies Pro as popular', () => {
  const page = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /Monthly plans/);
  assert.match(page, /Yearly plans/);
  assert.match(page, /Most popular/);
  assert.match(page, /AI_PLAN_PRICING\.basic/);
  assert.match(page, /AI_PLAN_PRICING\.pro/);
});

test('AI API applies tier entitlement checks and plan-specific quota gate to all answers', () => {
  const route = readFileSync(new URL('../app/api/chat/route.ts', import.meta.url), 'utf8');
  assert.match(route, /resolveMembershipEntitlement\(userId\)/);
  assert.match(route, /entitlement\.tier === 'free'/);
  assert.match(route, /entitlement\.tier !== 'pro'/);
  const gate = route.indexOf('rpc/rp_ai_consume_quota');
  const offline = route.indexOf('if (requestBody.allowExternalLLM !== true)');
  assert.ok(gate >= 0 && offline > gate, 'quota gate must run before offline and model branches');
});

test('database quota migration applies Free, Basic and Pro limits with service-role-only execution', () => {
  const sql = readFileSync(new URL('../supabase/migrations/202612140001_ai_tiered_usage_quotas.sql', import.meta.url), 'utf8');
  for (const value of ['v_minute_limit integer := 3','v_day_limit integer := 10','v_minute_limit := 10','v_day_limit := 100','v_minute_limit := 20','v_day_limit := 500']) {
    assert.ok(sql.includes(value), 'missing quota rule: ' + value);
  }
  assert.match(sql, /revoke all on function public\.rp_ai_consume_quota\(uuid, integer\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.rp_ai_consume_quota\(uuid, integer\) to service_role/i);
});

test('payment checkout code rejects catalogues that do not match approved plan amounts', () => {
  const paths = [
    '../supabase/functions/flutterwave-create-checkout/index.ts',
    '../supabase/functions/paypal-create-order/index.ts',
  ];
  for (const path of paths) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /basic_monthly/);
    assert.match(source, /basic_annual/);
    assert.match(source, /pro_monthly/);
    assert.match(source, /pro_annual/);
    assert.match(source, /APPROVED_PLANS/);
  }
});
