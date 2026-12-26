// Legacy catalog intentionally disabled; historical payments remain available.
const headers={"Access-Control-Allow-Origin":Deno.env.get("ALLOWED_ORIGIN")??"","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Cache-Control":"no-store"};
Deno.serve(req=>req.method==="OPTIONS"?new Response("ok",{headers}):Response.json({plans:[],checkout_enabled:false,provider:"stripe"},{status:req.method==="GET"?200:405,headers}));
