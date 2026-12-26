import StripeTestButton from '@/components/billing/StripeTestButton';
import {PLAN_LIMITS} from '@/lib/aiModelAccess';
import {MEMBERSHIP_PLANS} from '@/supabase/functions/_shared/membership-catalog';

export default function MembershipPage() {
  return <main className="mx-auto max-w-6xl px-5 py-14 text-white">
    <header className="mx-auto mb-12 max-w-3xl text-center">
      <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Your RED PLANET membership</h1>
      <p className="mt-4 text-neutral-400">One account for AI, creative tools, media, learning and collaboration.</p>
    </header>
    <section aria-label="Membership plans" className="grid gap-5 md:grid-cols-3">
      {MEMBERSHIP_PLANS.map(p=><article key={p.code} className={'flex flex-col rounded-2xl border p-7 '+(p.tier==='basic'?'border-neonCyan/50 bg-neonCyan/[0.045]':'border-white/10 bg-white/[0.025]')}>
        <h2 className="text-xl font-bold">{p.label}</h2>
        <p className="mt-5 text-5xl font-black">${p.amount_minor/100}<span className="ml-2 text-sm font-normal text-neutral-400">USD / month</span></p>
        <p className="mt-4 text-sm text-neutral-300">{p.note}</p>
        <ul className="my-6 flex-1 space-y-3 text-sm text-neutral-300">
          <li>{PLAN_LIMITS[p.tier].dayLimit} AI requests per day</li>
          <li>{PLAN_LIMITS[p.tier].minuteLimit} requests per minute</li>
          <li>Up to {PLAN_LIMITS[p.tier].outputTokens.toLocaleString()} response tokens</li>
          <li>Private saved chats and eligible creator tools</li>
        </ul>
        {p.tier==='free'?<a href="/account" className="rounded-xl bg-marsRed px-4 py-3 text-center font-bold">Get started</a>:<div className="space-y-3"><StripeTestButton plan={p.code}/><a href={'mailto:redplanetcodes@gmail.com?subject='+encodeURIComponent('Red Planet '+p.label+' membership enquiry')+'&body='+encodeURIComponent('Hello Red Planet, I would like to enquire about the '+p.label+' membership at $'+p.amount_minor/100+' per month.')} className="block rounded-xl border border-neonCyan/40 px-4 py-3 text-center text-sm font-semibold text-neonCyan hover:bg-neonCyan/10">Enquire about {p.label}</a></div>}
      </article>)}
    </section>
    <section className="mt-8 rounded-2xl border border-white/10 p-6 text-sm leading-6 text-neutral-300">
      <h2 className="text-lg font-bold text-white">Availability and billing</h2><p className="mt-2">Create a free account now, or enquire about a paid membership. Enquiries open your email composer; they do not create a subscription or charge you.</p>
      <p className="mt-2">Stripe is the selected provider for new monthly subscriptions. Sandbox checkout is restricted to approved test accounts; no live payment or membership activation occurs. Commercial billing, automatic renewal and settlement require release approval. Live AI availability depends on provider and platform usage limits.</p>
      <a href="/payments.html" className="mt-4 inline-block text-neonCyan underline">Payment history</a>
    </section>
  </main>;
}
