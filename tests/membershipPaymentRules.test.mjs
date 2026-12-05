import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isActiveProMembership,
  reconcileRefundAmounts,
  shouldRotateSession,
  shouldProcessWebhookDelivery,
} from '../lib/membershipPaymentRules.ts';

const now = new Date('2026-12-05T12:00:00.000Z');

test('active Pro membership grants entitlement before expiry', () => {
  assert.equal(isActiveProMembership({plan_code:'pro_monthly',status:'active',current_period_end:'2026-12-06T12:00:00.000Z'},now), true);
});
test('expired, pending, cancelled, past-due and non-Pro memberships do not grant Pro', () => {
  for (const row of [
    {plan_code:'pro_monthly',status:'active',current_period_end:'2026-12-04T12:00:00.000Z'},
    {plan_code:'pro_monthly',status:'pending',current_period_end:'2026-12-06T12:00:00.000Z'},
    {plan_code:'pro_monthly',status:'cancelled',current_period_end:'2026-12-06T12:00:00.000Z'},
    {plan_code:'pro_monthly',status:'past_due',current_period_end:'2026-12-06T12:00:00.000Z'},
    {plan_code:'free',status:'active',current_period_end:'2026-12-06T12:00:00.000Z'},
    {plan_code:'pro_monthly',status:'active',current_period_end:null},
  ]) assert.equal(isActiveProMembership(row,now), false);
});
test('partial refunds preserve membership; cumulative full refund cancels it', () => {
  assert.deepEqual(reconcileRefundAmounts(1000,[250,250]), {
    totalRefunded:500,fullyRefunded:false,paymentStatus:'completed',membershipStatus:'active',
  });
  assert.deepEqual(reconcileRefundAmounts(1000,[250,750]), {
    totalRefunded:1000,fullyRefunded:true,paymentStatus:'refunded',membershipStatus:'cancelled',
  });
});
test('refunds beyond the original payment are rejected', () => {
  assert.throws(()=>reconcileRefundAmounts(1000,[600,401]),/exceed/);
  assert.throws(()=>reconcileRefundAmounts(1000,[0]),/positive/);
});
test('duplicate terminal webhook deliveries are not processed twice', () => {
  assert.equal(shouldProcessWebhookDelivery('processed'),false);
  assert.equal(shouldProcessWebhookDelivery('ignored'),false);
  assert.equal(shouldProcessWebhookDelivery('received'),true);
  assert.equal(shouldProcessWebhookDelivery('failed'),true);
});
test('session refresh rotates only after access authentication fails with a refresh token', () => {
  assert.equal(shouldRotateSession(true,true),false);
  assert.equal(shouldRotateSession(false,true),true);
  assert.equal(shouldRotateSession(false,false),false);
});
