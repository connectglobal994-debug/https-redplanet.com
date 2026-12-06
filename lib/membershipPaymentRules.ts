export type MembershipStatus = 'pending' | 'active' | 'past_due' | 'cancelled' | 'expired';

export type MembershipCandidate = {
  plan_code: string;
  status: MembershipStatus;
  current_period_end: string | null;
};

/** A Pro entitlement requires an active Pro plan whose paid period is still valid. */
export function isActiveProMembership(row: MembershipCandidate, now = new Date()): boolean {
  if (row.status !== 'active' || !/^pro(?:_|$)/i.test(row.plan_code)) return false;
  if (!row.current_period_end) return false;
  const expiry = Date.parse(row.current_period_end);
  return Number.isFinite(expiry) && expiry > now.getTime();
}

/** Reconcile unique, completed refund amounts against the original minor-unit amount. */
export function reconcileRefundAmounts(originalAmountMinor: number, refundAmountsMinor: number[]) {
  if (!Number.isSafeInteger(originalAmountMinor) || originalAmountMinor <= 0) {
    throw new Error('Original payment amount must be a positive safe integer.');
  }
  let totalRefunded = 0;
  for (const amount of refundAmountsMinor) {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error('Refund amounts must be positive safe integers.');
    }
    totalRefunded += amount;
    if (!Number.isSafeInteger(totalRefunded) || totalRefunded > originalAmountMinor) {
      throw new Error('Cumulative refunds exceed the original payment.');
    }
  }
  return {
    totalRefunded,
    fullyRefunded: totalRefunded === originalAmountMinor,
    paymentStatus: totalRefunded === originalAmountMinor ? 'refunded' as const : 'completed' as const,
    membershipStatus: totalRefunded === originalAmountMinor ? 'cancelled' as const : 'active' as const,
  };
}

/** Refresh only when the access token cannot authenticate and a refresh token exists. */
export function shouldRotateSession(accessTokenValid: boolean, refreshTokenPresent: boolean): boolean {
  return !accessTokenValid && refreshTokenPresent;
}

/** Only a first delivery may start processing; terminal duplicate deliveries are no-ops. */
export function shouldProcessWebhookDelivery(status: string): boolean {
  return !['processed', 'ignored'].includes(status);
}
