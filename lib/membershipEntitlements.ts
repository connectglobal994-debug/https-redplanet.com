import { supabaseAdmin } from '@/lib/supabaseAdmin';


export type MembershipTier = 'free' | 'basic' | 'pro';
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
      + '&plan_code=in.(basic_monthly,basic_annual,pro_monthly,pro_annual)'
      + '&current_period_start=lte.' + encodeURIComponent(now.toISOString())
      + '&current_period_end=gt.' + encodeURIComponent(now.toISOString())
      + '&order=current_period_end.desc'
      + '&limit=20',
  );
  const eligible=rows.filter(row=>row.status==='active'&&row.current_period_start!==null&&row.current_period_end!==null&&Date.parse(row.current_period_start)<=now.getTime()&&Date.parse(row.current_period_end)>now.getTime());
  const membership=eligible.find(row=>['pro_monthly','pro_annual'].includes(row.plan_code))??eligible.find(row=>['basic_monthly','basic_annual'].includes(row.plan_code))??null;
  const tier:MembershipTier=membership?.plan_code.startsWith('pro_')?'pro':membership?'basic':'free';
  return {tier,isPro:tier==='pro',membership,source:membership?'verified_membership':'default_free'};
}
