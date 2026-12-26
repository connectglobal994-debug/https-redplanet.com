// Owner-approved USD monthly offers. Historical purchases are not repriced.
export const MEMBERSHIP_PLANS = [
  {tier:'free',code:'free',label:'Free',amount_minor:0,currency:'USD',period_days:30,note:'Limited access to get started.'},
  {tier:'basic',code:'basic_monthly',label:'Recommended',amount_minor:2000,currency:'USD',period_days:30,note:'Expanded AI access.'},
  {tier:'pro',code:'pro_monthly',label:'Pro',amount_minor:4200,currency:'USD',period_days:30,note:'Highest current AI allowance.'},
] as const;
export const PAID_PLANS = MEMBERSHIP_PLANS.filter(p=>p.tier!=='free');
export function approvedPaidPlan(code:string, catalog:unknown) {
  const plan=PAID_PLANS.find(p=>p.code===code);
  if(!plan||!catalog||typeof catalog!=='object'||Array.isArray(catalog)||!Object.hasOwn(catalog,code))return null;
  const raw=(catalog as Record<string,unknown>)[code];
  if(!raw||typeof raw!=='object')return null;
  const r=raw as Record<string,unknown>;
  return r.amount_minor===plan.amount_minor&&r.currency===plan.currency&&r.period_days===plan.period_days?plan:null;
}
export function catalogReady(catalog:unknown) {
  return PAID_PLANS.every(p=>approvedPaidPlan(p.code,catalog)!==null);
}
