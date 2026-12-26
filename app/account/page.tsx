'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { RESEND_COOLDOWN_KEY, retryDeadline, restoredRetryDeadline, emailErrorKind } from '@/lib/accountEmailRetry';

type Identity = {
  authenticated: boolean;
  user: { id?: string; email?: string | null } | null;
  roles: string[];
  isAdministrator: boolean;
};

type AccountProfile = {
  display_name: string | null;
  country_code: string | null;
};

type BrowserAuth = {
  getSession: () => Promise<Identity>;
  signIn: (email: string, password: string) => Promise<Identity>;
  signUp: (email: string, password: string, fullName: string) => Promise<Identity & { confirmationRequired?: boolean; message?: string }>;
  resendConfirmation: (email: string) => Promise<{ ok: boolean }>;
  signOut: () => Promise<{ ok: boolean }>;
};

type AccountWindow = Window & {
  rpAccountAuth?: BrowserAuth;
  rpAccountAuthError?: string;
};

const EMPTY_IDENTITY: Identity = {
  authenticated: false,
  user: null,
  roles: [],
  isAdministrator: false,
};

function roleLabel(roles: string[]) {
  if (roles.some((role) => ['administrator', 'platform_owner'].includes(role))) return 'Administrator';
  if (roles.includes('editor')) return 'Editor';
  if (roles.includes('moderator')) return 'Moderator';
  if (roles.includes('member')) return 'Member';
  return roles[0]?.replace(/_/g, ' ') || 'Member';
}

function workspaceHref(identity: Identity) {
  if (identity.isAdministrator) return '/control-center';
  if (identity.roles.some((role) => ['editor', 'moderator'].includes(role))) {
    return '/team-portal.html';
  }
  return '/workspace';
}

export default function AccountPage() {
  const [adminEntry, setAdminEntry] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileStatus, setProfileStatus] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendUntil, setResendUntil] = useState(0);
  const [now, setNow] = useState(0);
  const resendSeconds = Math.max(0, Math.ceil((resendUntil - now) / 1000));

  useEffect(() => {
    if (!resendUntil) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= resendUntil) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendUntil]);

  useEffect(() => {
    const time = Date.now();
    setNow(time);
    try { setResendUntil(restoredRetryDeadline(window.sessionStorage.getItem(RESEND_COOLDOWN_KEY), time)); } catch { /* storage unavailable */ }
  }, []);
  const startResendCooldown = (retryAfter?: unknown) => {
    const time = Date.now();
    const deadline=retryDeadline(time,retryAfter);
    setNow(time);
    setResendUntil(deadline);
    try { window.sessionStorage.setItem(RESEND_COOLDOWN_KEY,String(deadline)); } catch { /* optional browser storage */ }
  };
  const [authReady, setAuthReady] = useState(false);
  const [identity, setIdentity] = useState<Identity>(EMPTY_IDENTITY);

  const loadProfile = useCallback(async () => {
    try {
      const response = await fetch('/api/account/profile', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not load your profile.');
      const profile = data.profile as AccountProfile | undefined;
      setProfileName(profile?.display_name || '');
      setCountryCode(profile?.country_code || '');
      setProfileError('');
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Could not load your profile.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const accountWindow = window as AccountWindow;
    const url = new URL(window.location.href);
    const requestedAdmin = url.searchParams.get('admin') === '1';
    setAdminEntry(requestedAdmin);
    const linkError = url.searchParams.get('error_code') || new URLSearchParams(url.hash.slice(1)).get('error_code');
    if (linkError === 'otp_expired' || linkError === 'access_denied') {
      setError('This confirmation link is expired or unavailable. Enter your email and request a new link below.');
    }

    const loadSession = async () => {
      if (!active) return;
      const auth = accountWindow.rpAccountAuth;
      if (!auth) {
        setError(accountWindow.rpAccountAuthError || 'The account service could not be loaded. Refresh the page and try again.');
        setAuthReady(true);
        return;
      }
      try {
        const result = await auth.getSession();
        if (!active) return;
        const nextIdentity = {
          authenticated: result.authenticated === true,
          user: result.user || null,
          roles: result.roles || [],
          isAdministrator: result.isAdministrator === true,
        };
        setIdentity(nextIdentity);
        if (requestedAdmin && nextIdentity.authenticated && nextIdentity.isAdministrator) {
          window.location.replace('/control-center');
          return;
        }
        if (nextIdentity.authenticated) await loadProfile();
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not verify your account session.');
      } finally {
        if (active) setAuthReady(true);
      }
    };

    const onReady = () => { void loadSession(); };
    if (accountWindow.rpAccountAuth) {
      void loadSession();
    } else {
      window.addEventListener('rp-account-auth-ready', onReady);
      let script = document.getElementById('rp-account-auth-client') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = 'rp-account-auth-client';
        script.type = 'module';
        script.src = '/account-auth.js';
        script.onerror = () => {
          if (!active) return;
          setError('Could not load the secure account client.');
          setAuthReady(true);
        };
        document.head.appendChild(script);
      }
    }

    return () => {
      active = false;
      window.removeEventListener('rp-account-auth-ready', onReady);
    };
  }, [loadProfile]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || resendBusy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const submittedEmail = String(data.get('email') || '').trim().toLowerCase();
    const submittedPassword = String(data.get('password') || '');
    const submittedName = String(data.get('fullName') || '').trim();
    if (!submittedEmail || !submittedPassword) {
      setError('Enter your email and password.');
      return;
    }
    if (mode === 'signup' && submittedName.length < 2) {
      setError('Enter your full name before creating an account.');
      return;
    }

    const auth = (window as AccountWindow).rpAccountAuth;
    if (!auth) {
      setError('The secure account service is not ready. Refresh the page and try again.');
      return;
    }

    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (mode === 'signin') {
        const result = await auth.signIn(submittedEmail, submittedPassword);
        const nextIdentity = {
          authenticated: result.authenticated === true,
          user: result.user || null,
          roles: result.roles || [],
          isAdministrator: result.isAdministrator === true,
        };
        if (!nextIdentity.authenticated) throw new Error('Sign-in could not be verified. Please try again.');
        setIdentity(nextIdentity);
        form.reset();
        setShowPassword(false);
        if (nextIdentity.isAdministrator) {
          window.location.replace('/control-center');
          return;
        }
        await loadProfile();
        setStatus('Signed in successfully.');
      } else {
        const result = await auth.signUp(submittedEmail, submittedPassword, submittedName);
        if (result.confirmationRequired) {
          form.reset();
          setShowPassword(false);
          setMode('signin');
          startResendCooldown();
          setStatus(result.message || 'Check your email to confirm your account before signing in.');
        } else {
          const nextIdentity = {
            authenticated: result.authenticated === true,
            user: result.user || null,
            roles: result.roles || [],
            isAdministrator: result.isAdministrator === true,
          };
          if (!nextIdentity.authenticated) throw new Error('Your account session could not be verified. Sign in again.');
          setIdentity(nextIdentity);
          form.reset();
          setShowPassword(false);
          await loadProfile();
          setStatus('Your account is ready and signed in.');
        }
      }
    } catch (cause) {
      const kind = emailErrorKind(cause);
      if (kind === 'unconfirmed') {
        setError('Your email is not confirmed. Request a new confirmation link below, then sign in again.');
      } else if (kind === 'rate-limit') {
        startResendCooldown((cause as {retryAfter?: unknown}|null)?.retryAfter);
        setError('The email provider is rate-limiting requests. Wait for the countdown; if the provider has an hourly limit, it may require a longer wait.');
      } else if (kind === 'delivery') {
        setError('The email provider rejected delivery. The service administrator must check sender and SMTP settings.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Account request failed. Check your details and try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (busy || resendBusy || resendSeconds > 0) return;
    const target = email.trim().toLowerCase();
    if (target.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setStatus('');
      setError('Enter your email address above to request a confirmation link.');
      return;
    }
    const auth = (window as AccountWindow).rpAccountAuth;
    if (!auth?.resendConfirmation) {
      setError('The secure account service is not ready. Refresh the page and try again.');
      return;
    }
    setResendBusy(true);
    setError('');
    setStatus('');
    try {
      await auth.resendConfirmation(target);
      startResendCooldown();
      setStatus('If this address has an unconfirmed account, a new confirmation email has been requested. Check your inbox and spam folder; use the latest link.');
    } catch (cause) {
      const kind=emailErrorKind(cause);
      if (kind === 'rate-limit') {
        startResendCooldown((cause as {retryAfter?: unknown}|null)?.retryAfter);
        setError('The email provider is limiting requests. Wait for the countdown; an hourly provider limit may require a longer wait.');
      } else if (kind === 'delivery') {
        setError('The email provider rejected delivery. Sender or SMTP configuration needs attention.');
      } else {
        setError('A confirmation email could not be requested. Check the address and try again later.');
      }
    } finally {
      setResendBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileBusy) return;
    setProfileBusy(true);
    setProfileError('');
    setProfileStatus('');
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ displayName: profileName, countryCode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save your profile.');
      setProfileName(data.profile?.display_name || profileName.trim());
      setCountryCode(data.profile?.country_code || countryCode.trim().toUpperCase());
      setProfileStatus('Profile saved.');
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function logout() {
    const auth = (window as AccountWindow).rpAccountAuth;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (auth) await auth.signOut();
      else {
        const response = await fetch('/api/account/session', { method: 'DELETE', credentials: 'same-origin' });
        if (!response.ok) throw new Error('Could not clear the website session. Try again.');
      }
      setIdentity(EMPTY_IDENTITY);
      setProfileName('');
      setCountryCode('');
      setProfileStatus('');
      setStatus('You have signed out of Red Planet on this browser.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign out completely. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-4 py-10 text-white sm:px-6 sm:py-16">
      <section className="mx-auto max-w-lg rounded-2xl border border-white/15 border-t-marsRed/70 bg-[#111116] p-6 shadow-2xl sm:p-9">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">{adminEntry ? "Red Planet Administration" : "Red Planet Account"}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          {!authReady ? 'Checking your account' : identity.authenticated ? 'Account connected' : adminEntry ? 'Administrator sign in' : mode === 'signin' ? 'Welcome back' : 'Create your account'}
        </h1>

        {!authReady ? (
          <p className="mt-6 text-sm text-neutral-400">Restoring your saved sign-in session…</p>
        ) : identity.authenticated ? (
          <div className="mt-6 space-y-4">
            {adminEntry && !identity.isAdministrator && <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm text-amber-200">This account does not have administrator permissions. Sign out and use your authorized administrator account, or ask the platform owner to review your role.</div>}
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
              <p className="text-sm font-semibold text-emerald-300">You are signed in</p>
              <p className="mt-1 break-all text-xs text-neutral-300">{identity.user?.email || 'Red Planet account'}</p>
              <p className="mt-2 text-[11px] uppercase tracking-wider text-neonCyan">{roleLabel(identity.roles)}</p>
              <p className="mt-2 text-[11px] text-neutral-500">Your login is remembered by this browser until you sign out, your session expires or your access is revoked. Other website addresses (for example localhost and a Vercel preview URL) keep separate browser sessions.</p>
            </div>

            <form onSubmit={saveProfile} className="space-y-3 rounded-xl border border-white/10 p-4">
              <h2 className="text-sm font-semibold">Your profile</h2>
              <label className="block text-xs text-neutral-400">Display name
                <input value={profileName} onChange={(event) => setProfileName(event.target.value)} minLength={2} maxLength={100} required className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
              </label>
              <label className="block text-xs text-neutral-400">Country code (optional)
                <input value={countryCode} onChange={(event) => setCountryCode(event.target.value)} maxLength={2} placeholder="KE" className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
              </label>
              {profileError && <p role="alert" className="text-xs text-red-300">{profileError}</p>}
              {profileStatus && <p role="status" className="text-xs text-emerald-300">{profileStatus}</p>}
              <button type="submit" disabled={profileBusy} className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-50">
                {profileBusy ? 'Saving…' : 'Save profile'}
              </button>
            </form>

            <a href="/membership" className="block rounded-xl border border-white/15 px-5 py-3 text-center text-sm font-semibold">Membership & billing</a>
            <a href={workspaceHref(identity)} className="block rounded-xl bg-marsRed px-5 py-3 text-center text-sm font-semibold">
              {identity.isAdministrator ? 'Open Control Center' : 'Open my workspace'}
            </a>
            <a href="/join-team" className="block rounded-xl border border-white/15 px-5 py-3 text-center text-sm font-semibold hover:border-neonCyan">Team applications &amp; agreements</a>
            {identity.roles.some((role) => ['administrator', 'platform_owner', 'editor', 'moderator'].includes(role)) && (
              <a href="/admin-music.html" className="block rounded-xl border border-white/15 px-5 py-3 text-center text-sm font-semibold hover:border-neonCyan">
                Open Music review desk
              </a>
            )}
            <button type="button" disabled={busy} onClick={() => void logout()} className="w-full rounded-xl border border-white/15 px-5 py-3 text-sm disabled:opacity-50">
              {busy ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {adminEntry && <p className="text-sm text-neutral-400">Use your authorized administrator account. The server verifies your role before opening the Control Center.</p>}
            {mode === 'signup' && (
              <label className="block text-xs text-neutral-400">Full name
                <input name="fullName" autoComplete="name" required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
              </label>
            )}
            <label className="block text-xs text-neutral-400">Email
              <input name="email" autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
            </label>
            <div>
              <label htmlFor="rp-account-password" className="block text-xs text-neutral-400">Password</label>
              <div className="mt-2 flex items-center rounded-lg border border-white/15 bg-black/30 focus-within:border-neonCyan">
                <input id="rp-account-password" name="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required type={showPassword ? 'text' : 'password'} minLength={mode === 'signup' ? 8 : undefined} maxLength={128} className="min-w-0 flex-1 rounded-lg bg-transparent px-3 py-3 text-sm text-white outline-none" />
                <button type="button" aria-controls="rp-account-password" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="shrink-0 px-3 py-3 text-xs text-neutral-200 focus-visible:outline focus-visible:outline-neonCyan">{showPassword ? 'Hide' : 'Show'}</button>
              </div>
              {mode === 'signup' && <p className="mt-1.5 text-xs text-neutral-400">Use at least eight characters and a unique password.</p>}
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300">{error}</p>}
            {status && <p role="status" className="rounded-lg border border-neonCyan/20 bg-neonCyan/5 p-3 text-xs text-neonCyan">{status}</p>}
            <button disabled={busy || resendBusy} className="w-full rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <p className="text-xs text-neutral-300">Didn’t receive your verification email?</p>
              <button type="button" disabled={busy || resendBusy || resendSeconds > 0} onClick={() => void resendConfirmation()} className="mt-2 w-full rounded-lg border border-neonCyan/40 px-3 py-2.5 text-sm font-semibold text-neonCyan hover:bg-neonCyan/5 disabled:opacity-40">
                {resendBusy ? 'Requesting email…' : resendSeconds > 0 ? 'Resend available in ' + resendSeconds + 's' : 'Resend confirmation email'}
              </button>
              <p className="mt-2 text-[11px] leading-5 text-neutral-400">Already confirmed? Sign in with your password. Verification links are only needed for unconfirmed accounts.</p>
            </div>
            {adminEntry ? <a href="/account" className="block text-center text-sm text-neonCyan">Return to member sign-in</a> : <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setStatus(''); setError(''); }} className="w-full text-sm text-neonCyan">
              {mode === 'signin' ? 'New to Red Planet? Create an account' : 'Already registered? Sign in'}
            </button>}
            <p className="text-[11px] leading-5 text-neutral-500">Use your own verified account. Administrator and editor permissions are assigned separately by an authorized platform owner; creating an account does not grant staff access.</p>
          </form>
        )}
        {error && identity.authenticated && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
        {status && identity.authenticated && <p role="status" className="mt-3 text-xs text-neutral-400">{status}</p>}
      </section>
    </main>
  );
}
