import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const configuredOrigins = Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("ALLOWED_ORIGIN") ?? "";
const allowedOrigins = new Set([
  "https://redplanet.com",
  "https://www.redplanet.com",
  ...configuredOrigins.split(",").map((value) => value.trim()).filter(Boolean),
]);

function headersFor(request: Request) {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  const origin = request.headers.get("Origin") ?? "";
  if (origin && allowedOrigins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function reply(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: headersFor(request) });
}

function minorToMajor(minor: number, currency: string) {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
  const value = BigInt(minor);
  const scale = 10n ** BigInt(digits);
  const whole = value / scale;
  return digits === 0 ? whole.toString() : whole.toString() + "." + (value % scale).toString().padStart(digits, "0");
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: headersFor(request) });
  if (request.method !== "POST") return reply(request, { error: "Method not allowed" }, 405);

  const environment = Deno.env.get("PAYMENTS_ENVIRONMENT");
  if (Deno.env.get("PAYMENTS_CHECKOUT_ENABLED") !== "true" || !(environment === "sandbox" || environment === "live")) {
    return reply(request, { error: "Music checkout is not enabled. Red Planet must approve the submission prices and configure the payment provider first.", code: "MUSIC_CHECKOUT_DISABLED" }, 503);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const apiKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const flutterwaveSecret = Deno.env.get("FLW_SECRET_KEY");
  const siteUrl = Deno.env.get("RP_SITE_URL");
  if (!url || !apiKey || !serviceRoleKey || !flutterwaveSecret || !siteUrl) {
    return reply(request, { error: "Music checkout provider credentials are incomplete.", code: "MUSIC_CHECKOUT_NOT_CONFIGURED" }, 503);
  }

  const authorization = request.headers.get("Authorization") ?? "";
  if (!/^Bearer\s+\S+/i.test(authorization)) return reply(request, { error: "Sign in is required." }, 401);
  const userClient = createClient(url, apiKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return reply(request, { error: "Your RED PLANET session is invalid. Sign in again." }, 401);
  if (!authData.user.email) return reply(request, { error: "Add a verified email address before checkout." }, 400);

  let payload: { projectId?: unknown };
  try { payload = await request.json(); } catch { return reply(request, { error: "A valid JSON body is required." }, 400); }
  const projectId = typeof payload.projectId === "string" ? payload.projectId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    return reply(request, { error: "A valid Music release project is required." }, 400);
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: project, error: projectError } = await admin.from("rp_music_projects")
    .select("id,title,project_type,music_account_id,status")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError || !project) return reply(request, { error: "Music release project not found." }, 404);

  const { data: account, error: accountError } = await admin.from("rp_music_accounts")
    .select("user_id,account_status")
    .eq("id", project.music_account_id)
    .maybeSingle();
  if (accountError || !account || account.user_id !== authData.user.id) {
    return reply(request, { error: "You do not own this Music release project." }, 403);
  }
  if (account.account_status !== "active" || !["draft", "needs_changes"].includes(project.status)) {
    return reply(request, { error: "This project is not available for submission checkout." }, 409);
  }

  const productKey = project.project_type === "single" ? "single_submission"
    : project.project_type === "ep" ? "ep_submission"
    : project.project_type === "album" ? "album_submission" : null;
  if (!productKey) return reply(request, { error: "This release type is not supported for paid submission." }, 400);

  const { data: product, error: productError } = await admin.from("rp_music_submission_products")
    .select("product_key,name,description,currency,price_minor,active")
    .eq("product_key", productKey)
    .maybeSingle();
  if (productError || !product || product.active !== true || !Number.isSafeInteger(Number(product.price_minor)) || Number(product.price_minor) <= 0) {
    return reply(request, { error: "The approved Red Planet submission price is not available yet. Your private release remains saved.", code: "MUSIC_PRICE_PENDING" }, 409);
  }

  const { data: paidOrder, error: paidOrderError } = await admin.from("rp_music_checkout_orders")
    .select("id,status,verified_at,amount_minor,currency")
    .eq("user_id", authData.user.id)
    .eq("project_id", project.id)
    .eq("product_key", productKey)
    .eq("status", "completed")
    .not("verified_at", "is", null)
    .eq("amount_minor", product.price_minor)
    .eq("currency", String(product.currency).trim().toUpperCase())
    .limit(1)
    .maybeSingle();
  if (paidOrderError) return reply(request, { error: "Could not verify your existing Music payment." }, 503);
  if (paidOrder) return reply(request, { alreadyPaid: true, orderId: paidOrder.id });

  const orderId = crypto.randomUUID();
  const amountMinor = Number(product.price_minor);
  const currency = String(product.currency).trim().toUpperCase();
  let amount: string;
  try { amount = minorToMajor(amountMinor, currency); }
  catch { return reply(request, { error: "The Music submission currency is not supported." }, 503); }

  const { error: orderError } = await admin.from("rp_music_checkout_orders").insert({
    id: orderId,
    user_id: authData.user.id,
    project_id: project.id,
    product_key: productKey,
    amount_minor: amountMinor,
    currency,
    provider: "flutterwave",
    provider_order_id: orderId,
    status: "pending",
  });
  if (orderError) {
    console.error("Music checkout order insert failed", orderError.code ?? "database_error");
    return reply(request, { error: "Could not create the Music checkout order." }, 500);
  }

  let checkoutResponse: Response;
  try {
    checkoutResponse = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + flutterwaveSecret,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        tx_ref: orderId,
        amount,
        currency,
        redirect_url: siteUrl.replace(/\/$/, "") + "/music/studio?music_payment=return&order_id=" + encodeURIComponent(orderId),
        customer: {
          email: authData.user.email,
          name: authData.user.user_metadata?.full_name || authData.user.user_metadata?.name || authData.user.email,
        },
        customizations: {
          title: "Red Planet Music Submission",
          description: product.name + " — " + project.title,
        },
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    await admin.from("rp_music_checkout_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", orderId);
    return reply(request, { error: "Could not reach the payment provider." }, 502);
  }

  const providerResult = await checkoutResponse.json().catch(() => ({}));
  const checkoutUrl = providerResult?.data?.link;
  if (!checkoutResponse.ok || providerResult?.status !== "success"
      || typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://checkout.flutterwave.com/")) {
    await admin.from("rp_music_checkout_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", orderId);
    return reply(request, { error: "Flutterwave could not create a secure Music checkout link." }, 502);
  }

  return reply(request, {
    orderId,
    checkoutUrl,
    product: { productKey, name: product.name, amountMinor, currency },
  });
});
