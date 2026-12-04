/* Browser configuration contains only the public runtime-config endpoint.
   Supabase keys are injected by the server from environment variables; never commit credentials here. */
window.RP_SUPABASE_CONFIG = Object.freeze({
  endpoint: "/api/runtime-config"
});
