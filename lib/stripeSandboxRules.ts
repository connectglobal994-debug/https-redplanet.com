import { createHmac, timingSafeEqual } from 'node:crypto';
export const STRIPE_TEST_API_VERSION='2024-06-20';
export const TEST_DB_HOST='jizyoxviuaegmihezaih.supabase.co';
export type StripeTestPlan='basic_monthly'|'pro_monthly';
export const TEST_AMOUNTS={basic_monthly:2000,pro_monthly:4200} as const;
export const STRIPE_TEST_EVENTS=['checkout.session.completed','checkout.session.expired','invoice.paid','invoice.payment_failed','customer.subscription.deleted'] as const;
export type StripeTestEvent=typeof STRIPE_TEST_EVENTS[number];
export const isUUID=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const isId=(value:unknown,prefix:string):value is string=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]{5,180}$/.test(value);
export function record(value:unknown):Record<string,unknown>{
  return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
}
export function testPlan(value:unknown):StripeTestPlan|null{return value==='basic_monthly'||value==='pro_monthly'?value:null;}
export function sandboxConfig(env:Record<string,string|undefined>){
  if(env.RP_STRIPE_TEST_ENABLED!=='true'||env.VERCEL_ENV!=='preview')return null;
  const secret=env.STRIPE_TEST_SECRET_KEY??'',webhook=env.STRIPE_TEST_WEBHOOK_SECRET??'';
  if(!/^(sk|rk)_test_[A-Za-z0-9_]{12,}$/.test(secret)||!/^whsec_[A-Za-z0-9_]{12,}$/.test(webhook))return null;
  const basic=env.STRIPE_TEST_PRICE_RECOMMENDED,pro=env.STRIPE_TEST_PRICE_PRO;
  if(!isId(basic,'price_')||!isId(pro,'price_')||basic===pro)return null;
  const allowed=(env.RP_STRIPE_TEST_USER_IDS??'').split(',').map(s=>s.trim()).filter(isUUID);
  if(!allowed.length)return null;
  try{
    const db=new URL(env.SUPABASE_URL??''),site=new URL(env.RP_STRIPE_TEST_SITE_URL??'');
    if(db.protocol!=='https:'||db.host!==TEST_DB_HOST||db.pathname!=='/'||db.username||db.password||db.search||db.hash)return null;
    if(site.protocol!=='https:'||!site.hostname.endsWith('.vercel.app')||site.port||site.pathname!=='/'||site.username||site.password||site.search||site.hash)return null;
    return {secret,webhook,siteOrigin:site.origin,allowed,prices:{basic_monthly:basic,pro_monthly:pro}};
  }catch{return null;}
}
export function approvedStripePrice(value:unknown,plan:StripeTestPlan,priceId:string){
  const p=record(value),r=record(p.recurring);
  return p.id===priceId&&p.livemode===false&&p.active===true&&p.type==='recurring'&&p.currency==='usd'&&p.unit_amount===TEST_AMOUNTS[plan]&&r.interval==='month'&&r.interval_count===1&&r.usage_type==='licensed'&&p.billing_scheme==='per_unit'&&!p.custom_unit_amount;
}
export function stripeCheckoutUrl(value:unknown):value is string{
  if(typeof value!=='string')return false;
  try{const url=new URL(value);return url.origin==='https://checkout.stripe.com'&&!url.username&&!url.password&&url.pathname.startsWith('/c/pay/cs_test_');}catch{return false;}
}
export function verifyStripeTestSignature(raw:string,header:string,secret:string,nowSeconds=Math.floor(Date.now()/1000)){
  if(!header||header.length>4096)return false;
  const pieces=header.split(',').map(x=>x.trim());
  const timestamps=pieces.filter(x=>x.startsWith('t=')).map(x=>x.slice(2));
  if(timestamps.length!==1||!/^\d{1,12}$/.test(timestamps[0]??''))return false;
  const t=Number(timestamps[0]);if(!Number.isSafeInteger(t)||Math.abs(nowSeconds-t)>300)return false;
  const expected=createHmac('sha256',secret).update(t+'.'+raw,'utf8').digest();
  return pieces.filter(x=>x.startsWith('v1=')).some(x=>{const h=x.slice(3);return /^[0-9a-f]{64}$/i.test(h)&&timingSafeEqual(expected,Buffer.from(h,'hex'));});
}
export function validTestSession(value:unknown,attempt:{id:string;user_id:string;plan_code:StripeTestPlan;price_id:string}){
  const o=record(value),m=record(o.metadata);
  return o.livemode===false&&o.mode==='subscription'&&isId(o.id,'cs_test_')&&o.client_reference_id===attempt.id&&m.rp_attempt_id===attempt.id&&m.rp_user_id===attempt.user_id&&m.rp_plan===attempt.plan_code&&m.rp_price===attempt.price_id;
}
export function validTestSubscription(value:unknown,attempt:{id:string;user_id:string;plan_code:StripeTestPlan;price_id:string}){
  const o=record(value),m=record(o.metadata),items=record(o.items),data=items.data;
  if(o.livemode!==false||!isId(o.id,'sub_')||m.rp_attempt_id!==attempt.id||m.rp_user_id!==attempt.user_id||m.rp_plan!==attempt.plan_code||m.rp_price!==attempt.price_id||!Array.isArray(data)||data.length!==1||items.has_more!==false)return false;
  const item=record(data[0]);return item.quantity===1&&approvedStripePrice(item.price,attempt.plan_code,attempt.price_id);
}
export function validPaidTestInvoice(value:unknown,plan:StripeTestPlan,subscription:string){
  const o=record(value),lines=record(o.lines),data=lines.data,amount=TEST_AMOUNTS[plan];
  if(o.livemode!==false||!isId(o.id,'in_')||o.subscription!==subscription||o.currency!=='usd'||o.status!=='paid'||o.paid!==true||o.amount_paid!==amount||o.amount_due!==amount||o.total!==amount||!Array.isArray(data)||data.length!==1||lines.has_more!==false)return false;
  const line=record(data[0]);return line.type==='subscription'&&line.proration===false&&line.quantity===1&&line.amount===amount&&line.currency==='usd'&&record(line.price).unit_amount===amount;
}
