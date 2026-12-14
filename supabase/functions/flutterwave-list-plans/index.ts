// Exposes only the approved public plan fields from a server-side catalog.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":Deno.env.get("ALLOWED_ORIGIN")??"","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"GET, OPTIONS"};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
type Plan={amount_minor:number;currency:string;period_days:number};
const APPROVED_PLANS: Record<string, Plan> = {
  basic_monthly: { amount_minor: 999, currency: "USD", period_days: 30 },
  basic_annual: { amount_minor: 9900, currency: "USD", period_days: 365 },
  pro_monthly: { amount_minor: 2000, currency: "USD", period_days: 30 },
  pro_annual: { amount_minor: 19900, currency: "USD", period_days: 365 },
};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return reply({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),catalogSecret=Deno.env.get("FLW_PLAN_CATALOG");
 if(!url||!anon||!catalogSecret||!Deno.env.get("ALLOWED_ORIGIN"))return reply({error:"Plans are not configured"},503);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"Sign in required"},401);
 const client=createClient(url,anon,{global:{headers:{Authorization:auth}}});
 const {data:{user},error}=await client.auth.getUser();if(error||!user)return reply({error:"Invalid session"},401);
 let catalog:Record<string,Plan>;try{catalog=JSON.parse(catalogSecret);}catch{return reply({error:"Plan catalog is invalid"},503);}
 const plans=Object.entries(catalog).filter(([code,p])=>{const a=APPROVED_PLANS[code];return Boolean(a&&p?.amount_minor===a.amount_minor&&p.currency===a.currency&&p.period_days===a.period_days);}).map(([code,p])=>({code,amount_minor:p.amount_minor,currency:p.currency,period_days:p.period_days}));
 const environment=Deno.env.get("PAYMENTS_ENVIRONMENT")??null;
 const allPlansConfigured=Object.keys(APPROVED_PLANS).every(code=>plans.some(plan=>plan.code===code));
 const checkoutEnabled=allPlansConfigured&&Deno.env.get("PAYMENTS_CHECKOUT_ENABLED")==="true"&&(environment==="sandbox"||environment==="live")&&Boolean(Deno.env.get("FLW_SECRET_KEY")&&Deno.env.get("FLW_WEBHOOK_SECRET_HASH")&&Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")&&Deno.env.get("RP_SITE_URL"));
 return reply({plans,checkout_enabled:checkoutEnabled,environment});
});
