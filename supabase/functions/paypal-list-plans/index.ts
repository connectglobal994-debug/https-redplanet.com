// Exposes only approved public plan fields from the private PayPal catalog.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: corsHeaders });

type Plan = { amount_minor: number; currency: string; period_days: number };
const APPROVED_PLANS: Record<string, Plan> = {
  basic_monthly: { amount_minor: 999, currency: "USD", period_days: 30 },
  basic_annual: { amount_minor: 9900, currency: "USD", period_days: 365 },
  pro_monthly: { amount_minor: 2000, currency: "USD", period_days: 30 },
  pro_annual: { amount_minor: 19900, currency: "USD", period_days: 365 },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return reply({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const catalogSecret = Deno.env.get("PAYPAL_PLAN_CATALOG");
  if (!url || !anonKey || !catalogSecret || !Deno.env.get("ALLOWED_ORIGIN")) {
    return reply({ error: "Plans are not configured" }, 503);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return reply({ error: "Invalid session" }, 401);

  let catalog: Record<string, Plan>;
  try { catalog = JSON.parse(catalogSecret); }
  catch { return reply({ error: "Plan catalog is invalid" }, 503); }

  const plans = Object.entries(catalog)
    .filter(([code, plan]) => {
      const approved = APPROVED_PLANS[code];
      return Boolean(approved && plan?.amount_minor === approved.amount_minor
        && plan.currency === approved.currency && plan.period_days === approved.period_days);
    })
    .map(([code, plan]) => ({
      code, amount_minor: plan.amount_minor, currency: plan.currency, period_days: plan.period_days,
    }));
  const environment = Deno.env.get("PAYMENTS_ENVIRONMENT") ?? null;
  const allPlansConfigured = Object.keys(APPROVED_PLANS).every((code) => plans.some((plan) => plan.code === code));
  const checkoutEnabled = allPlansConfigured
    && Deno.env.get("PAYMENTS_CHECKOUT_ENABLED") === "true"
    && (environment === "sandbox" || environment === "live")
    && Deno.env.get("PAYPAL_ENV") === environment
    && Boolean(Deno.env.get("PAYPAL_CLIENT_ID") && Deno.env.get("PAYPAL_CLIENT_SECRET")
      && Deno.env.get("PAYPAL_WEBHOOK_ID") && Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
      && Deno.env.get("RP_SITE_URL"));
  return reply({ plans, checkout_enabled: checkoutEnabled, environment });
});
