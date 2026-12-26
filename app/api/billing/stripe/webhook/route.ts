import {NextRequest} from 'next/server';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {stripeJson,getStripeTestConfig,stripeRequest,attemptById} from '@/lib/stripeSandbox';
import {STRIPE_TEST_EVENTS,type StripeTestEvent,verifyStripeTestSignature,isUUID,isId,record,validTestSession,validTestSubscription,validPaidTestInvoice,TEST_AMOUNTS} from '@/lib/stripeSandboxRules';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function boundedBody(req:NextRequest){
  const reader=req.body?.getReader();if(!reader)throw new Error('Missing body');
  const parts:Uint8Array[]=[];let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>1024*1024){await reader.cancel();throw new Error('Body too large');}parts.push(value);}}finally{reader.releaseLock();}
  return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts,n));
}
export async function POST(req:NextRequest){
  const config=getStripeTestConfig();
  if(!config)return stripeJson({error:'Stripe sandbox webhook is disabled'},503);
  let raw:string;
  try{raw=await boundedBody(req);}catch{return stripeJson({error:'Invalid webhook body'},400);}
  if(!verifyStripeTestSignature(raw,req.headers.get('stripe-signature')??'',config.webhook))return stripeJson({error:'Invalid webhook signature'},400);
  let event:Record<string,unknown>;
  try{event=record(JSON.parse(raw));}catch{return stripeJson({error:'Invalid event'},400);}
  if(event.livemode!==false||!isId(event.id,'evt_')||typeof event.type!=='string'||!Number.isSafeInteger(event.created))return stripeJson({error:'Expected signed Stripe test event'},400);
  if(!STRIPE_TEST_EVENTS.includes(event.type as StripeTestEvent))return stripeJson({received:true,ignored:true});
  const kind=event.type as StripeTestEvent,object=record(record(event.data).object);
  try{
    let session:Record<string,unknown>|null=null,subscription:Record<string,unknown>|null=null,invoice:Record<string,unknown>|null=null;
    let sessionId:string|null=null,subscriptionId:string|null=null,invoiceId:string|null=null;
    if(kind.startsWith('checkout.session.')){
      if(!isId(object.id,'cs_test_'))return stripeJson({error:'Invalid test session reference'},400);
      session=await stripeRequest(config.secret,'checkout/sessions/'+encodeURIComponent(object.id));
      sessionId=object.id;
      if(isId(session.subscription,'sub_')){subscriptionId=session.subscription;subscription=await stripeRequest(config.secret,'subscriptions/'+encodeURIComponent(subscriptionId));}
    }else if(kind.startsWith('invoice.')){
      if(!isId(object.id,'in_'))return stripeJson({error:'Invalid invoice reference'},400);
      invoice=await stripeRequest(config.secret,'invoices/'+encodeURIComponent(object.id));invoiceId=object.id;
      if(!isId(invoice.subscription,'sub_'))return stripeJson({received:true,ignored:true});
      subscriptionId=invoice.subscription;subscription=await stripeRequest(config.secret,'subscriptions/'+encodeURIComponent(subscriptionId));
    }else{
      if(!isId(object.id,'sub_'))return stripeJson({error:'Invalid subscription reference'},400);
      subscriptionId=object.id;subscription=await stripeRequest(config.secret,'subscriptions/'+encodeURIComponent(subscriptionId));
    }
    const metadata=record((subscription??session)?.metadata);
    const attemptId=metadata.rp_attempt_id;
    if(!isUUID(attemptId))return stripeJson({received:true,ignored:true});
    const a=await attemptById(attemptId);
    if(!a||!config.allowed.includes(a.user_id)||a.price_id!==config.prices[a.plan_code])return stripeJson({error:'Unmatched test checkout'},409);
    if(session&&(!validTestSession(session,a)||(a.session_id&&a.session_id!==sessionId)))return stripeJson({error:'Session ownership mismatch'},409);
    if(subscription&&(!validTestSubscription(subscription,a)||(a.subscription_id&&a.subscription_id!==subscriptionId)))return stripeJson({error:'Subscription ownership mismatch'},409);
    if(kind==='invoice.paid'&&(!invoice||!subscriptionId||!validPaidTestInvoice(invoice,a.plan_code,subscriptionId)))return stripeJson({error:'Paid invoice did not match approved test pricing'},409);
    if(kind==='checkout.session.completed'&&(!subscriptionId||session?.status!=='complete'))return stripeJson({error:'Test session has not completed'},409);
    if(kind==='checkout.session.expired'&&session?.status!=='expired')return stripeJson({error:'Test session has not expired'},409);
    if(kind==='customer.subscription.deleted'&&subscription?.status!=='canceled')return stripeJson({error:'Subscription is not cancelled'},409);
    const result=await supabaseAdmin('rpc/rp_stripe_record_test_event',{method:'POST',body:JSON.stringify({p_attempt_id:a.id,p_event_id:event.id,p_event_type:kind,p_created:event.created,p_session_id:sessionId,p_subscription_id:subscriptionId,p_invoice_id:invoiceId,p_amount_minor:kind==='invoice.paid'?TEST_AMOUNTS[a.plan_code]:null})});
    return stripeJson({received:true,recorded:result});
  }catch{return stripeJson({error:'Test event could not be reconciled. Retry required.'},503);}
}
