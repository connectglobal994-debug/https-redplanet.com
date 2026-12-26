// New membership checkout is Stripe-only. This legacy provider no longer creates payments.
const headers={"Access-Control-Allow-Origin":Deno.env.get("ALLOWED_ORIGIN")??"","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
Deno.serve(req=>req.method==="OPTIONS"?new Response("ok",{headers}):Response.json({error:"New membership checkout uses Stripe. Existing payment confirmations are unaffected.",provider:"stripe"},{status:req.method==="POST"?410:405,headers}));
