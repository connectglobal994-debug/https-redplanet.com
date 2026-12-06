import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { isActiveProMembership } from '@/lib/membershipPaymentRules';

export type MembershipTier = 'free' | 'pro';
type MembershipRow = {
  id: string; plan_code: string;
  status: 'pending' | 'active' | 'past_due' | 'cancelled' | 'expired';
  provider: string; current_period_start: string | null; current_period_end: string | null;
};
export type MembershipEntitlement = {
  tier: MembershipTier; isPro: boolean; membership: MembershipRow | null;
  source: 'verified_membership' | 'default_free';
};

/** Resolve entitlement only from server-verified membership rows and their paid expiry. */
export async function resolveMembershipEntitlement(userId: string): Promise<MembershipEntitlement> {
  if (!userId) throw new Error('A verified user ID is required to resolve membership.');
  const now = new Date();
  const rows = await supabaseAdmin<MembershipRow[]>(
    'memberships?select=id,plan_code,status,provider,current_period_start,current_period_end'
      + '&user_id=eq.' + encodeURIComponent(userId)
      + '&status=eq.active'
      + '&plan_code=ilike.pro*'
      + '&current_period_end=gt.' + encodeURIComponent(now.toISOString())
      + '&order=current_period_end.desc'
      + '&limit=20',
  );
  const membership = rows.find((row) => isActiveProMembership(row, now)) ?? null;
  const isPro = membership !== null;
  return { tier: isPro ? 'pro' : 'free', isPro, membership, source: isPro ? 'verified_membership' : 'default_free' };
}
