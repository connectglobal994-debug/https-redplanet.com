import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const readyEvent = "rp-account-auth-ready";

async function start() {
  const configResponse = await fetch("/api/runtime-config", { cache: "no-store" });
  const config = await configResponse.json();
  if (!configResponse.ok || !config.url || !config.anonKey) {
    throw new Error(config.error || "Red Planet account configuration is unavailable.");
  }

  const client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  async function syncServerSession(session) {
    if (!session?.access_token || !session?.refresh_token) {
      throw new Error("Your sign-in session is incomplete. Please sign in again.");
    }
    const response = await fetch("/api/account/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresIn: session.expires_in,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "The secure website session could not be established.");
    }
    return result;
  }

  async function getIdentity() {
    const response = await fetch("/api/account/identity", {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) {
        return { authenticated: false, user: null, roles: [], isAdministrator: false };
      }
      throw new Error(data.error || "Could not verify your account role.");
    }
    return data;
  }

  async function restoreServerSession() {
    // The HttpOnly refresh cookie is independent of browser localStorage.
    // Let the server rotate it when a browser SDK session is missing or stale.
    const serverResponse = await fetch("/api/account/session", {
      cache: "no-store",
      credentials: "same-origin",
    });
    const serverData = await serverResponse.json().catch(() => ({}));
    if (!serverResponse.ok) {
      throw new Error(serverData.error || "Could not restore your saved website session.");
    }
    if (!serverData.authenticated) {
      return { authenticated: false, user: null, roles: [], isAdministrator: false };
    }
    const identity = await getIdentity();
    return {
      authenticated: identity.authenticated === true,
      user: identity.user || null,
      roles: identity.roles || [],
      isAdministrator: identity.isAdministrator === true,
    };
  }

  async function getSession() {
    let browserSession = null;
    let browserSessionError = null;

    try {
      const { data, error } = await client.auth.getSession();
      if (error) browserSessionError = error;
      else browserSession = data.session;
    } catch (error) {
      browserSessionError = error;
    }

    if (browserSession) {
      try {
        await syncServerSession(browserSession);
        const identity = await getIdentity();
        if (identity.authenticated === true) {
          return {
            authenticated: true,
            user: identity.user || null,
            roles: identity.roles || [],
            isAdministrator: identity.isAdministrator === true,
          };
        }
      } catch (error) {
        // A stale browser token must not prevent restoration from the
        // independent HttpOnly refresh cookie.
        console.warn("Red Planet browser session sync failed; trying server session:", error);
      }
    }

    try {
      return await restoreServerSession();
    } catch (serverError) {
      if (browserSessionError) {
        console.warn("Red Planet browser session could not be read:", browserSessionError);
      }
      throw serverError;
    }
  }

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await syncServerSession(data.session);
    const identity = await getIdentity();
    return {
      authenticated: identity.authenticated === true,
      user: identity.user || data.user || null,
      roles: identity.roles || [],
      isAdministrator: identity.isAdministrator === true,
    };
  }

  async function signUp(email, password, fullName) {
    const params = new URLSearchParams(window.location.search);
    const rawNext = params.get("next");
    let emailRedirectTo = window.location.origin + "/account";
    if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\\\")) {
      try {
        const destination = new URL(rawNext, window.location.origin);
        if (destination.origin === window.location.origin) {
          const safePath = destination.pathname + destination.search + destination.hash;
          emailRedirectTo += "?next=" + encodeURIComponent(safePath);
        }
      } catch {
        // Ignore invalid return paths; the default account confirmation route is safe.
      }
    }
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo, data: { full_name: fullName } },
    });
    if (error) throw error;
    if (!data.session) {
      return {
        confirmationRequired: true,
        message: "Check your email to confirm your Red Planet account, then sign in.",
      };
    }
    await syncServerSession(data.session);
    const identity = await getIdentity();
    return {
      confirmationRequired: false,
      authenticated: identity.authenticated === true,
      user: identity.user || data.user || null,
      roles: identity.roles || [],
      isAdministrator: identity.isAdministrator === true,
    };
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
    const response = await fetch("/api/account/session", {
      method: "DELETE",
      credentials: "same-origin",
    });
    if (!response.ok) {
      throw new Error("The browser session ended, but the website session could not be cleared.");
    }
    return { ok: true };
  }

  // Keep the server-side session synchronized when Supabase rotates the browser
  // access token. The refresh token remains in Supabase's persistent auth store.
  client.auth.onAuthStateChange((event, session) => {
    if (session && ["SIGNED_IN", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
      queueMicrotask(() => {
        void syncServerSession(session).catch((error) => {
          console.error("Red Planet server session refresh failed:", error);
        });
      });
    }
    // Do not clear the HttpOnly server session on an SDK SIGNED_OUT event.
    // SDK recovery may emit SIGNED_OUT when localStorage is stale or unavailable.
    // Only the explicit signOut() action above is allowed to delete server cookies.
  });

  window.rpAccountAuth = { getSession, signIn, signUp, signOut, getIdentity };
  window.dispatchEvent(new Event(readyEvent));
}

start().catch((error) => {
  window.rpAccountAuthError = error instanceof Error ? error.message : "Account connection failed.";
  window.dispatchEvent(new Event(readyEvent));
});
