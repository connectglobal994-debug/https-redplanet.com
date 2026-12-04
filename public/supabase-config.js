/* Public browser configuration bootstrap.
   The public Supabase URL and publishable key are fetched from the server at runtime.
   Never place a service-role key or provider secret in this file. */
window.RP_SUPABASE_CONFIG = Object.freeze({});
window.RP_SUPABASE_CONFIG_READY = fetch("/api/runtime-config", { cache: "no-store" })
  .then(async (response) => {
    const config = await response.json();
    if (!response.ok) throw new Error("Supabase public runtime configuration is unavailable.");
    if (
      typeof config.url !== "string" ||
      !config.url.startsWith("https://") ||
      typeof config.anonKey !== "string" ||
      !config.anonKey.startsWith("sb_publishable_")
    ) {
      throw new Error("Supabase public runtime configuration is invalid.");
    }
    window.RP_SUPABASE_CONFIG = Object.freeze({
      url: config.url,
      anonKey: config.anonKey
    });
    return window.RP_SUPABASE_CONFIG;
  });
