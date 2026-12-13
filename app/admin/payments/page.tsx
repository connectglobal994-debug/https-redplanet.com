'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Provider = { catalogAvailable: boolean; checkoutEnabled: boolean; planCount: number; currencies: string[]; environment: string | null };
type Status = { ok: boolean; checkoutMasterSwitch: boolean; providers: { flutterwave: Provider; paypal: Provider }; paymentMethods: { mpesa: { status: string; note: string }; localCards: { status: string } } };

const SETUP = [
 { name: 'Flutterwave', purpose: 'Local cards and supported mobile-money channels through hosted checkout', secrets: ['FLW_SECRET_KEY', 'FLW_WEBHOOK_SECRET_HASH', 'FLW_PLAN_CATALOG'], shared: ['PAYMENTS_CHECKOUT_ENABLED', 'PAYMENTS_ENVIRONMENT', 'ALLOWED_ORIGIN', 'RP_SITE_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] },
 { name: 'M-Pesa', purpose: 'Local KES collection with a server-verified reference and USD-to-KES quote', secrets: ['Merchant credentials for the approved M-Pesa integration'], shared: ['KES quote source, quote expiry and reconciliation rules'] },
 { name: 'PayPal', purpose: 'Optional international fallback; not part of initial local payment coverage', secrets: ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_WEBHOOK_ID', 'PAYPAL_PLAN_CATALOG', 'PAYPAL_ENV'], shared: ['PAYMENTS_CHECKOUT_ENABLED', 'PAYMENTS_ENVIRONMENT', 'ALLOWED_ORIGIN', 'RP_SITE_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] }
];

function State({ ready, children }: { ready: boolean; children: React.ReactNode }) {
 return <span className={'rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ' + (ready ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-200')}>{children}</span>;
}

export default function AdminPaymentsPage() {
 const [status, setStatus] = useState<Status | null>(null);
 const [error, setError] = useState('');
 const [loading, setLoading] = useState(true);
 async function refresh() {
  setLoading(true); setError('');
  try {
   await fetch('/api/account/session', { cache: 'no-store', credentials: 'same-origin' });
   const response = await fetch('/api/admin/payments/status', { cache: 'no-store', credentials: 'same-origin' });
   const data = await response.json();
   if (!response.ok) throw new Error(data.error || 'Payment configuration could not be loaded.');
   setStatus(data as Status);
  } catch (cause) { setError(cause instanceof Error ? cause.message : 'Payment configuration could not be loaded.'); }
  finally { setLoading(false); }
 }
 useEffect(() => { void refresh(); }, []);
 return (
  <main className="mx-auto w-full max-w-6xl px-5 py-12 text-white">
   <header className="mb-8"><p className="text-xs uppercase tracking-[0.24em] text-neonCyan">Administrator · Finance</p><h1 className="mt-3 text-3xl font-black uppercase tracking-wide">Payment configuration</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">RED PLANET uses USD as its membership catalogue currency. Provider credentials are intentionally not entered here or stored in the browser. Add them later through Supabase Edge Function Secrets after merchant onboarding and sandbox approval.</p><Link href="/admin/music/pricing" className="mt-5 inline-flex rounded-xl border border-neonCyan/30 px-4 py-3 text-xs font-semibold text-neonCyan hover:bg-neonCyan/5">Manage separate Music submission prices</Link></header>
   <section className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-neutral-400">Checkout control</p><p className="mt-1 text-lg font-bold">Customer checkout remains disabled until sandbox tests pass.</p></div><State ready={false}>Locked by default</State></div>
    <p className="mt-3 text-xs leading-5 text-neutral-500">The server-side PAYMENTS_CHECKOUT_ENABLED switch is required in addition to provider credentials. A configured plan catalogue alone does not authorize a charge.</p>
    <button onClick={() => void refresh()} disabled={loading} className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white/10 disabled:opacity-50">{loading ? 'Checking…' : 'Refresh provider status'}</button>
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    {status && <div className="mt-4 grid gap-3 sm:grid-cols-2">
     <div className="rounded-xl border border-white/10 p-4"><div className="flex items-center justify-between gap-2"><strong>Flutterwave</strong><State ready={status.providers.flutterwave.checkoutEnabled}>{status.providers.flutterwave.checkoutEnabled ? 'Checkout enabled' : 'Not enabled'}</State></div><p className="mt-2 text-xs text-neutral-400">Catalogue: {status.providers.flutterwave.catalogAvailable ? status.providers.flutterwave.planCount + ' plan(s)' : 'not available'}</p><p className="text-xs text-neutral-400">Currencies: {status.providers.flutterwave.currencies.join(', ') || 'none reported'}</p></div>
     <div className="rounded-xl border border-white/10 p-4"><div className="flex items-center justify-between gap-2"><strong>PayPal</strong><State ready={status.providers.paypal.checkoutEnabled}>{status.providers.paypal.checkoutEnabled ? 'Checkout enabled' : 'Not enabled'}</State></div><p className="mt-2 text-xs text-neutral-400">Catalogue: {status.providers.paypal.catalogAvailable ? status.providers.paypal.planCount + ' plan(s)' : 'not available'}</p><p className="text-xs text-neutral-400">Currencies: {status.providers.paypal.currencies.join(', ') || 'none reported'}</p></div>
    </div>}
   </section>
   <section className="grid gap-4 md:grid-cols-2">{SETUP.map((provider) => <article key={provider.name} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5"><h2 className="text-lg font-bold">{provider.name}</h2><p className="mt-2 text-sm text-neutral-400">{provider.purpose}</p><p className="mt-5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Provider secrets — add manually later</p><ul className="mt-2 space-y-2">{provider.secrets.map((secret) => <li key={secret} className="rounded-lg bg-black/20 px-3 py-2 font-mono text-xs text-neutral-300">{secret}</li>)}</ul><p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Shared configuration</p><ul className="mt-2 space-y-2">{provider.shared.map((secret) => <li key={secret} className="rounded-lg bg-black/20 px-3 py-2 font-mono text-xs text-neutral-400">{secret}</li>)}</ul></article>)}</section>
   <section className="mt-6 rounded-2xl border border-white/10 p-5"><h2 className="text-lg font-bold">Local payment readiness</h2><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-black/20 p-4"><div className="flex items-center justify-between"><strong>M-Pesa / mobile money</strong><State ready={false}>Pending</State></div><p className="mt-2 text-xs leading-5 text-neutral-400">Requires a confirmed merchant method, KES amount quote from the USD plan price, quote expiry, payment-reference verification and reconciliation. Do not publish a personal payment number as a checkout method.</p></div><div className="rounded-xl bg-black/20 p-4"><div className="flex items-center justify-between"><strong>Local debit / credit cards</strong><State ready={status?.providers.flutterwave.checkoutEnabled === true}>{status?.providers.flutterwave.checkoutEnabled ? 'Provider reports enabled' : 'Pending'}</State></div><p className="mt-2 text-xs leading-5 text-neutral-400">Hosted checkout only. Merchant country, card acceptance, USD charging and settlement must be confirmed with the provider.</p></div></div></section>
   <p className="mt-6 text-xs leading-5 text-neutral-500">Never paste API secrets into chat, a form, GitHub, or client-side environment variables. Configure secrets in Supabase Edge Function Secrets. Do not switch checkout on until sandbox success, failure, cancellation, duplicate webhook and refund tests are signed off.</p>
  </main>
 );
}
