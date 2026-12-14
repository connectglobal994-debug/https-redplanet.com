'use client';

import { AI_PLAN_PRICING } from '@/lib/aiPlanPricing';

const plans = [
  {
    name: 'Free', monthly: '$0', annual: '$0', popular: false,
    description: 'Start using RED PLANET AI with a small daily allowance.',
    features: ['Limited AI answers: 10 per day', 'Offline knowledge and reference answers', 'Basic conversation history', 'No payment details required'],
    limits: '3 requests per minute',
  },
  {
    name: 'Basic', monthly: AI_PLAN_PRICING.basic.monthly.label, annual: AI_PLAN_PRICING.basic.annual.label, popular: false,
    description: 'For regular learning, work and everyday AI assistance.',
    features: ['Up to 100 AI answers per day', 'Core AI model access', 'Offline knowledge and reference access', 'Saved conversations and projects', 'Expanded context and file allowance', 'Supported integrations as they become available'],
    limits: '10 requests per minute',
  },
  {
    name: 'Pro', monthly: AI_PLAN_PRICING.pro.monthly.label, annual: AI_PLAN_PRICING.pro.annual.label, popular: true,
    description: 'The full RED PLANET AI experience for intensive work.',
    features: ['Up to 500 AI answers per day', 'Higher AI usage and context limits', 'Web research and source citations', 'Expanded project and file allowances', 'Access to supported advanced tools and integrations', 'Priority access to new AI capabilities'],
    limits: '20 requests per minute',
  },
];

function PlanCard({ plan, billing }: { plan: typeof plans[number]; billing: 'monthly' | 'annual' }) {
  const price = billing === 'monthly' ? plan.monthly : plan.annual;
  const annualMonthly = plan.name === 'Basic' ? '$8.25/month effective' : '$16.58/month effective';
  const planCode = plan.name.toLowerCase() + '_' + billing;
  return (
    <article className={`relative flex flex-col rounded-2xl border p-6 ${plan.popular ? 'border-neonCyan/70 bg-neonCyan/[0.07] shadow-[0_0_35px_rgba(34,211,238,0.10)]' : 'border-white/10 bg-white/[0.025]'}`}>
      {plan.popular && <span className="absolute right-5 top-5 rounded-full bg-neonCyan px-3 py-1 text-[10px] font-black uppercase tracking-wider text-black">Most popular</span>}
      <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">{plan.name}</p>
      <p className="mt-5 text-4xl font-black">{price}<span className="ml-1 text-sm font-medium text-neutral-500">{plan.name === 'Free' ? '' : billing === 'monthly' ? '/ month' : '/ year'}</span></p>
      {billing === 'annual' && plan.name !== 'Free' && <p className="mt-1 text-xs text-neonCyan">{annualMonthly} · save two months</p>}
      <p className="mt-4 min-h-12 text-sm leading-6 text-neutral-400">{plan.description}</p>
      <ul className="mt-6 flex-1 space-y-3 text-sm text-neutral-300">
        {plan.features.map((feature) => <li key={feature}>✓ {feature}</li>)}
      </ul>
      <p className="mt-6 text-xs text-neutral-500">{plan.limits}</p>
      <a href={plan.name === 'Free' ? '/account' : '/payments.html'} className={`mt-6 inline-flex justify-center rounded-xl px-4 py-3 text-sm font-bold ${plan.popular ? 'bg-marsRed text-white hover:bg-marsRed/80' : 'border border-white/15 hover:bg-white/10'}`}>
        {plan.name === 'Free' ? 'Start for free' : 'Choose ' + plan.name}
      </a>
      {plan.name !== 'Free' && <p className="mt-3 text-center text-[11px] leading-5 text-neutral-500">Secure checkout · access term shown before payment</p>}
    </article>
  );
}

export default function MembershipPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-14 text-white">
      <header className="mx-auto mb-12 max-w-3xl text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">RED PLANET AI</p>
        <h1 className="mt-4 text-4xl font-black uppercase tracking-wide md:text-5xl">Choose your intelligence</h1>
        <p className="mt-4 text-sm leading-6 text-neutral-400">Start free. Upgrade when you need more AI capacity, deeper research and advanced workspace tools. All prices are in USD.</p>
      </header>

      <section aria-labelledby="monthly-plans">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><h2 id="monthly-plans" className="text-2xl font-black">Monthly plans</h2><p className="mt-1 text-sm text-neutral-500">Flexible billing, paid monthly.</p></div>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((plan) => <PlanCard key={plan.name} plan={plan} billing="monthly" />)}
        </div>
      </section>

      <section aria-labelledby="annual-plans" className="mt-14">
        <div className="mb-5"><h2 id="annual-plans" className="text-2xl font-black">Yearly plans</h2><p className="mt-1 text-sm text-neutral-500">Pay once for the year and save the equivalent of two months compared with monthly billing.</p></div>
        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((plan) => <PlanCard key={plan.name} plan={plan} billing="annual" />)}
        </div>
      </section>

      <section className="mt-12 rounded-2xl border border-white/10 p-5">
        <h2 className="text-lg font-bold">What happens when a plan ends?</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-400">Paid AI access is granted only after the payment provider verifies the transaction. If a paid term expires or a payment is not verified, the account returns to Free limits. Automatic renewal will be advertised only after recurring billing is implemented and tested. The secure billing page shows only plans whose server-side provider catalogue matches these approved prices.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/payments.html" className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold hover:bg-white/10">Billing and payment history</a>
          <a href="/account" className="rounded-xl bg-marsRed px-4 py-3 text-sm font-bold hover:bg-marsRed/80">Sign in to RED PLANET</a>
        </div>
      </section>
    </main>
  );
}
