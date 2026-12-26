import {NextResponse} from 'next/server';
import {supabaseAdmin,hasSupabaseAdminConfig} from '@/lib/supabaseAdmin';
import {sandboxConfig,STRIPE_TEST_API_VERSION,type StripeTestPlan,record} from '@/lib/stripeSandboxRules';
export type TestAttempt={id:string;user_id:string;plan_code:StripeTestPlan;price_id:string;session_id:string|null;subscription_id:string|null;created_at:string;status:string};
export const stripeJson=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Authorization'}});
export const getStripeTestConfig=()=>hasSupabaseAdminConfig()?sandboxConfig(process.env):null;
export async function stripeRequest(secret:string,path:string,params?:URLSearchParams,idempotencyKey?:string):Promise<Record<string,unknown>>{
  const headers:Record<string,string>={Authorization:'Bearer '+secret,'Stripe-Version':STRIPE_TEST_API_VERSION};
  if(params)headers['Content-Type']='application/x-www-form-urlencoded';
  if(idempotencyKey)headers['Idempotency-Key']=idempotencyKey;
  const r=await fetch('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers,body:params,cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('Stripe test request failed');
  const data=record(await r.json());
  if(data.livemode!==false)throw new Error('Stripe test object required');
  return data;
}
const fields='id,user_id,plan_code,price_id,session_id,subscription_id,created_at,status';
export async function attemptByUser(user:string){const rows=await supabaseAdmin<TestAttempt[]>('rp_stripe_test_checkouts?select='+fields+'&user_id=eq.'+encodeURIComponent(user)+'&limit=1');return rows[0]??null;}
export async function attemptById(id:string){const rows=await supabaseAdmin<TestAttempt[]>('rp_stripe_test_checkouts?select='+fields+'&id=eq.'+encodeURIComponent(id)+'&limit=1');return rows[0]??null;}
export async function reserveAttempt(user:string,plan:StripeTestPlan,price:string){
  await supabaseAdmin('rp_stripe_test_checkouts?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({user_id:user,plan_code:plan,price_id:price})});
  return attemptByUser(user);
}
export async function linkSession(id:string,sessionId:string){
  const rows=await supabaseAdmin<TestAttempt[]>('rp_stripe_test_checkouts?id=eq.'+encodeURIComponent(id)+'&or=(session_id.is.null,session_id.eq.'+encodeURIComponent(sessionId)+')',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({session_id:sessionId})});
  if(rows.length!==1)throw new Error('Could not link Stripe test checkout');
}
