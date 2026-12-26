import {NextRequest} from 'next/server';
import {getAuthenticatedUserId} from '@/lib/supabaseUser';
import {stripeJson,getStripeTestConfig,stripeRequest,reserveAttempt,linkSession} from '@/lib/stripeSandbox';
import {approvedStripePrice,testPlan,validTestSession,stripeCheckoutUrl,isId} from '@/lib/stripeSandboxRules';
import {PAID_PLANS} from '@/supabase/functions/_shared/membership-catalog';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
  const config=getStripeTestConfig();
  if(!config)return stripeJson({error:'Stripe sandbox is not enabled'},503);
  if(req.headers.get('origin')!==config.siteOrigin||req.headers.get('sec-fetch-site')==='cross-site')return stripeJson({error:'Unapproved checkout origin'},403);
  const user=await getAuthenticatedUserId(req);
  if(!user)return stripeJson({error:'Sign in before checkout'},401);
  if(!config.allowed.includes(user))return stripeJson({error:'Only approved test accounts can use sandbox checkout'},403);
  let plan;try{const raw=await req.text();if(raw.length>1024)return stripeJson({error:'Invalid request'},400);plan=testPlan(JSON.parse(raw)?.plan);}catch{return stripeJson({error:'Invalid request'},400);}
  if(!plan)return stripeJson({error:'Select a paid membership plan'},400);
  const catalog=PAID_PLANS.find(p=>p.code===plan);
  if(!catalog)return stripeJson({error:'Unknown plan'},400);
  const priceId=config.prices[plan];
  try{
    const price=await stripeRequest(config.secret,'prices/'+encodeURIComponent(priceId));
    if(!approvedStripePrice(price,plan,priceId)||price.unit_amount!==catalog.amount_minor)return stripeJson({error:'The Stripe test price does not match the approved USD membership catalog'},503);
    const a=await reserveAttempt(user,plan,priceId);
    if(!a||a.user_id!==user||a.plan_code!==plan||a.price_id!==priceId)return stripeJson({error:'A different test checkout already exists. Use the existing test account checkout.'},409);
    let session;
    if(a.session_id){
      if(!isId(a.session_id,'cs_test_'))return stripeJson({error:'Invalid test checkout reference'},409);
      session=await stripeRequest(config.secret,'checkout/sessions/'+encodeURIComponent(a.session_id));
    }else{
      if(a.status!=='reserved'||Date.now()-Date.parse(a.created_at)>20*60*60*1000)return stripeJson({error:'Existing test checkout must be reviewed before retrying'},409);
      const p=new URLSearchParams({mode:'subscription','line_items[0][price]':priceId,'line_items[0][quantity]':'1','payment_method_types[0]':'card',client_reference_id:a.id,success_url:config.siteOrigin+'/membership?stripe=returned',cancel_url:config.siteOrigin+'/membership?stripe=cancelled',allow_promotion_codes:'false'});
      for(const [key,val] of Object.entries({rp_attempt_id:a.id,rp_user_id:user,rp_plan:plan,rp_price:priceId})){p.set('metadata['+key+']',val);p.set('subscription_data[metadata]['+key+']',val);}
      session=await stripeRequest(config.secret,'checkout/sessions',p,'rp_test_checkout_'+a.id);
      if(!validTestSession(session,a)||!isId(session.id,'cs_test_'))throw new Error('Unverified test session');
      await linkSession(a.id,session.id);
    }
    if(!validTestSession(session,a)||session.status!=='open'||!stripeCheckoutUrl(session.url))return stripeJson({error:'The test checkout is no longer open. Check its recorded status.'},409);
    return stripeJson({url:session.url,testMode:true});
  }catch{return stripeJson({error:'Stripe sandbox checkout could not be prepared. No live charge was requested.'},502);}
}
