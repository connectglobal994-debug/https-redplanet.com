import { supabaseAdmin } from '@/lib/supabaseAdmin';

export type MembershipTier = 'free' | 'basic' | 'pro';
type MembershipRow = {
  id: string; plan_code: string;
  status: 'pending' | 'active' | 'past_due' | 'cancelled' | 'expired';
  provider: string; current_period_start: string | null; current_period_end: string | null;
};
export type MembershipEntitlement = {
  tier: MembershipTier;
  isBasic: boolean;
  isPro: boolean;
  membership: MembershipRow | null;
  source: 'verified_membership' | 'default_free';
};

/** Resolve AI plan access only from a provider-verified active membership and unexpired paid term. */
export async function resolveMembershipEntitlement(userId: string): Promise<MembershipEntitlement> {
  if (!userId) throw new Error('A verified user ID is required to resolve membership.');
  const now = new Date();
  const rows = await supabaseAdmin<MembershipRow[]>(
    'memberships?select=id,plan_code,status,provider,current_period_start,current_period_end'
      + '&user_id=eq.' + encodeURIComponent(userId)
      + '&status=eq.active'
      + '&plan_code=in.(basic_monthly,basic_annual,pro_monthly,pro_annual)'
      + '&current_period_end=gt.' + encodeURIComponent(now.toISOString())
      + '&order=current_period_end.desc'
      + '&limit=20',
  );
  const valid = rows.filter((row) => row.status === 'active'
    && Boolean(row.current_period_end)
    && Date.parse(row.current_period_end as string) > now.getTime());
  const membership = valid.find((row) => row.plan_code.startsWith('pro_'))
    ?? valid.find((row) => row.plan_code.startsWith('basic_'))
    ?? null;
  const tier: MembershipTier = membership?.plan_code.startsWith('pro_')
    ? 'pro'
    : membership?.plan_code.startsWith('basic_') ? 'basic' : 'free';
  return {
    tier,
    isBasic: tier === 'basic',
    isPro: tier === 'pro',
    membership,
    source: membership ? 'verified_membership' : 'default_free',
  };
}
