import { supabaseAdmin } from '@/lib/supabaseAdmin';

export type MembershipTier = 'free' | 'pro';

type MembershipRow = {
  id: string;
  plan_code: string;
  status: 'pending' | 'active' | 'past_due' | 'cancelled' | 'expired';
  provider: string;
  current_period_start: string | null;
  current_period_end: string | null;
};

export type MembershipEntitlement = {
  tier: MembershipTier;
  isPro: boolean;
  membership: MembershipRow | null;
  source: 'verified_membership' | 'default_free';
};

/**
 * Resolve membership exclusively from server-side verified membership records.
 * Never accept a plan, role, expiry, or entitlement from client input.
 * A paid membership is active only while its recorded period has not expired.
 */
export async function resolveMembershipEntitlement(userId: string): Promise<MembershipEntitlement> {
  if (!userId) throw new Error('A verified user ID is required to resolve membership.');

  const now = new Date().toISOString();
  const rows = await supabaseAdmin<MembershipRow[]>(
    'memberships?select=id,plan_code,status,provider,current_period_start,current_period_end'
      + '&user_id=eq.' + encodeURIComponent(userId)
      + '&status=eq.active'
      + '&plan_code=ilike.pro*'
      + '&current_period_end=gt.' + encodeURIComponent(now)
      + '&order=current_period_end.desc'
      + '&limit=1',
  );
  const membership = rows[0] ?? null;
  const isPro = Boolean(membership && /^pro(?:_|$)/i.test(membership.plan_code));

  return {
    tier: isPro ? 'pro' : 'free',
    isPro,
    membership: isPro ? membership : null,
    source: isPro ? 'verified_membership' : 'default_free',
  };
}
