'use client';

export default function MembershipPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-14 text-white">
      <header className="mx-auto mb-10 max-w-3xl text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">One RED PLANET account</p>
        <h1 className="mt-4 text-4xl font-black uppercase tracking-wide">Membership</h1>
        <p className="mt-4 text-sm leading-6 text-neutral-400">Start free in the RED PLANET ecosystem. Ecosystem membership, AI Chat and AI Music are separately entitled products: paying for one AI product does not unlock the other. Prices are displayed in US dollars.</p>
      </header>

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
            <li>• Expanded RED PLANET ecosystem workspace allowances</li>
            <li>• More saved ecosystem projects</li>
            <li>• Additional collaboration and member tools</li>
            <li>• Priority support where available</li>
            <li>• Does not include separate AI Chat or AI Music subscriptions</li>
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

      <section className="mt-8 space-y-5">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.22em] text-neonCyan">Separate AI products</p>
          <h2 className="mt-2 text-2xl font-black uppercase">Choose what you use</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-neutral-400">AI Chat and AI Music have separate product subscriptions, usage entitlements, payment records and cancellation states. Purchasing either one will not activate the other.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl border border-neonCyan/30 bg-neonCyan/[0.035] p-6">
            <p className="text-xs uppercase tracking-wider text-neonCyan">AI Chat</p>
            <h3 className="mt-2 text-2xl font-bold">Red Planet Intelligence</h3>
            <p className="mt-2 text-sm leading-6 text-neutral-400">Conversational AI, research, files, personal memory, saved charts and connected tools. Model usage is metered separately from music generation.</p>
            <p className="mt-4 text-xs text-amber-200">Proposed AI Chat pricing is shown in the AI workspace. Checkout is not enabled.</p>
            <a href="/ai#ai-pricing" className="mt-5 inline-flex rounded-xl border border-white/15 px-4 py-3 text-sm font-bold">View AI Chat plans</a>
          </article>
          <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
            <p className="text-xs uppercase tracking-wider text-neutral-400">AI Music</p>
            <h3 className="mt-2 text-2xl font-bold">Red Planet Music Studio</h3>
            <p className="mt-2 text-sm leading-6 text-neutral-400">Music generation, creator projects, exports and usage credits. It has its own plan, usage ledger and payment lifecycle, independent of AI Chat.</p>
            <p className="mt-4 text-xs text-amber-200">AI Music pricing and credit bundles require approval before checkout.</p>
            <a href="/music" className="mt-5 inline-flex rounded-xl border border-white/15 px-4 py-3 text-sm font-bold">Explore Music Studio</a>
          </article>
        </div>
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
