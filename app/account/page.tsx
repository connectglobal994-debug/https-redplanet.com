'use client';

import { FormEvent, useEffect, useState } from 'react';

type Identity = {
  authenticated: boolean;
  user: { id?: string; email?: string | null } | null;
  roles: string[];
  isAdministrator: boolean;
};

type BrowserAuth = {
  getSession: () => Promise<Identity>;
  signIn: (email: string, password: string) => Promise<Identity>;
  signUp: (email: string, password: string, fullName: string) => Promise<Identity & { confirmationRequired?: boolean; message?: string }>;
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
  if (identity.roles.some((role) => ['administrator', 'platform_owner', 'editor', 'moderator'].includes(role))) {
    return '/team-portal.html';
  }
  return '/workspace.html';
}

export default function AccountPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [identity, setIdentity] = useState<Identity>(EMPTY_IDENTITY);

  useEffect(() => {
    let active = true;
    const accountWindow = window as AccountWindow;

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
        setIdentity({
          authenticated: result.authenticated === true,
          user: result.user || null,
          roles: result.roles || [],
          isAdministrator: result.isAdministrator === true,
        });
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
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const submittedEmail = String(data.get('email') || '').trim().toLowerCase();
    const submittedPassword = String(data.get('password') || '');
    const submittedName = String(data.get('fullName') || '').trim();
    if (!submittedEmail || !submittedPassword) {
      setError('Enter your email and password.');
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
        setIdentity({
          authenticated: result.authenticated === true,
          user: result.user || null,
          roles: result.roles || [],
          isAdministrator: result.isAdministrator === true,
        });
        setStatus('Signed in. Your secure browser and website sessions are active.');
      } else {
        const result = await auth.signUp(submittedEmail, submittedPassword, submittedName);
        if (result.confirmationRequired) {
          setStatus(result.message || 'Check your email to confirm your account before signing in.');
        } else {
          setIdentity({
            authenticated: result.authenticated === true,
            user: result.user || null,
            roles: result.roles || [],
            isAdministrator: result.isAdministrator === true,
          });
          setStatus('Your account is ready and signed in.');
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Account request failed. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    const auth = (window as AccountWindow).rpAccountAuth;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (auth) await auth.signOut();
      else await fetch('/api/account/session', { method: 'DELETE', credentials: 'same-origin' });
      setIdentity(EMPTY_IDENTITY);
      setStatus('You have signed out of Red Planet on this browser.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign out completely. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-16 text-white">
      <section className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Account</p>
        <h1 className="mt-3 text-3xl font-semibold">
          {!authReady ? 'Checking your account' : identity.authenticated ? 'Account connected' : mode === 'signin' ? 'Welcome back' : 'Create your account'}
        </h1>

        {!authReady ? (
          <p className="mt-6 text-sm text-neutral-400">Restoring your saved sign-in session…</p>
        ) : identity.authenticated ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
              <p className="text-sm font-semibold text-emerald-300">You are signed in</p>
              <p className="mt-1 break-all text-xs text-neutral-300">{identity.user?.email || 'Red Planet account'}</p>
              <p className="mt-2 text-[11px] uppercase tracking-wider text-neonCyan">{roleLabel(identity.roles)}</p>
              <p className="mt-2 text-[11px] text-neutral-500">Your login is remembered by this browser until you sign out, your session expires or your access is revoked.</p>
            </div>
            <a href={workspaceHref(identity)} className="block rounded-xl bg-marsRed px-5 py-3 text-center text-sm font-semibold">
              {identity.isAdministrator ? 'Open team workspace' : 'Open my workspace'}
            </a>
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
            {mode === 'signup' && (
              <label className="block text-xs text-neutral-400">Full name
                <input name="fullName" autoComplete="name" required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
              </label>
            )}
            <label className="block text-xs text-neutral-400">Email
              <input name="email" autoComplete="email" required type="email" defaultValue={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
            </label>
            <label className="block text-xs text-neutral-400">Password
              <input name="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required type="password" minLength={8} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" />
            </label>
            {error && <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300">{error}</p>}
            {status && <p role="status" className="rounded-lg border border-neonCyan/20 bg-neonCyan/5 p-3 text-xs text-neonCyan">{status}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
            <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setStatus(''); setError(''); }} className="w-full text-sm text-neonCyan">
              {mode === 'signin' ? 'New to Red Planet? Create an account' : 'Already registered? Sign in'}
            </button>
            <p className="text-[11px] leading-5 text-neutral-500">Use your own verified account. Administrator and editor permissions are assigned separately by an authorized platform owner; creating an account does not grant staff access.</p>
          </form>
        )}
        {error && identity.authenticated && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
        {status && identity.authenticated && <p role="status" className="mt-3 text-xs text-neutral-400">{status}</p>}
      </section>
    </main>
  );
}
