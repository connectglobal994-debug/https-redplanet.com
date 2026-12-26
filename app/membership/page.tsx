'use client';
import {PLAN_LIMITS} from '@/lib/aiModelAccess';

export default function MembershipPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-14 text-white">
      <header className="mx-auto mb-10 max-w-3xl text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">One RED PLANET account</p>
        <h1 className="mt-4 text-4xl font-black uppercase tracking-wide">Membership</h1>
        <p className="mt-4 text-sm leading-6 text-neutral-400">Start free and use the connected RED PLANET ecosystem. Upgrade to Pro when you need higher AI and workspace allowances. Prices are displayed in US dollars.</p>
      </header>

      <section aria-label="AI access levels" className="mb-10 grid gap-5 md:grid-cols-3">
{([{code:'free',name:'Free',detail:'Limited AI access'},{code:'basic',name:'Recommended',detail:'Expanded access (Basic)'},{code:'pro',name:'Pro',detail:'Highest current allowance'}] as const).map(plan=><article key={plan.code} className={`rounded-2xl border p-6 ${plan.code==='basic'?'border-neonCyan/35 bg-neonCyan/[0.045]':'border-white/10 bg-white/[0.025]'}`}><h2 className="text-lg font-bold">{plan.name}</h2><p className="mt-1 text-sm text-neutral-400">{plan.detail}</p><p className="mt-4 text-3xl font-black">{PLAN_LIMITS[plan.code].dayLimit}<span className="ml-1 text-sm font-normal text-neutral-400">requests/day</span></p><p className="mt-2 text-sm text-neutral-300">{PLAN_LIMITS[plan.code].minuteLimit} requests/minute · up to {PLAN_LIMITS[plan.code].outputTokens.toLocaleString()} response tokens</p><p className="mt-3 text-xs text-neutral-400">Live model availability depends on provider configuration and the shared platform limit.</p></article>)}
</section>
<h2 className="mb-4 text-xl font-bold">Membership billing options</h2>
<section className="grid gap-5 md:grid-cols-3">
        <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Free</p>
          <p className="mt-4 text-4xl font-black">$0</p>
          <p className="mt-1 text-xs text-neutral-500">USD · no monthly charge</p>
          <ul className="mt-6 space-y-3 text-sm text-neutral-300">
            <li>• RED PLANET account and member profile</li>
            <li>• Public music discovery and eligible listening</li>
            <li>• Job discovery and eligible applications</li>
            <li>• Community and collaboration discovery</li>
            <li>• Basic AI reference and Academy access within free limits</li>
          </ul>
          <a href="/account" className="mt-8 inline-flex rounded-xl border border-white/15 px-4 py-3 text-sm font-bold hover:bg-white/10">Create a free account</a>
        </article>

        <article className="rounded-2xl border border-neonCyan/35 bg-neonCyan/[0.045] p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-neonCyan">Pro Monthly · proposed</p>
          <p className="mt-4 text-4xl font-black">$9.99</p>
          <p className="mt-1 text-xs text-neutral-500">USD · 30-day access term</p>
          <p className="mt-4 text-xs leading-5 text-neutral-400">The most flexible option: a smaller commitment. Automatic renewal is not active yet; a member will need an explicit renewal checkout until recurring billing is implemented.</p>
          <ul className="mt-5 space-y-3 text-sm text-neutral-300">
            <li>• Higher AI usage allowances</li>
            <li>• More saved conversations and projects</li>
            <li>• Expanded private knowledge and file capacity</li>
            <li>• Additional AI Studio and creator-tool allowances</li>
            <li>• Priority support where available</li>
          </ul>
          <span className="mt-8 inline-flex rounded-xl border border-amber-400/25 px-4 py-3 text-xs font-bold text-amber-200">Checkout not yet enabled</span>
        </article>

        <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Pro Annual · proposed</p>
          <p className="mt-4 text-4xl font-black">$99.00</p>
          <p className="mt-1 text-xs text-neutral-500">USD · 365-day access term · effective $8.25/month</p>
          <p className="mt-4 text-xs leading-5 text-neutral-400">A lower effective monthly price for members who already expect to use RED PLANET throughout the year.</p>
          <ul className="mt-5 space-y-3 text-sm text-neutral-300">
            <li>• Same proposed Pro allowances</li>
            <li>• Lower effective monthly price</li>
            <li>• 365 days of access</li>
            <li>• Cancellation and refund terms to be published before launch</li>
          </ul>
          <span className="mt-8 inline-flex rounded-xl border border-amber-400/25 px-4 py-3 text-xs font-bold text-amber-200">Checkout not yet enabled</span>
        </article>
      </section>

      <section className="mt-8 rounded-2xl border border-white/10 p-5">
        <h2 className="text-lg font-bold">USD pricing and local payment coverage</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-400">USD is the membership catalogue currency. Local payment methods will show the exact amount due before approval. If M-Pesa requires KES, RED PLANET must obtain a current exchange quote, display the KES total and quote expiry, then reconcile the payment back to the USD plan price. No silent conversion or unpublished personal payment number.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/payments.html" className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold hover:bg-white/10">Billing and payment history</a>
          <a href="/account" className="rounded-xl bg-marsRed px-4 py-3 text-sm font-bold hover:bg-marsRed/80">Sign in to RED PLANET</a>
        </div>
      </section>

      <p className="mt-6 text-center text-xs leading-5 text-neutral-500">These are proposed launch prices, not final approved charges. Plan allowances, taxes, renewal terms and payment methods must be confirmed before checkout is enabled.</p>
    </main>
  );
}
