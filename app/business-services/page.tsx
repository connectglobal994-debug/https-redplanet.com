import { supabasePublic, hasSupabasePublicConfig } from '@/lib/supabaseAdmin';
import BusinessInquiryForm from './BusinessInquiryForm';

export const dynamic = 'force-dynamic';

type Service = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  features: string[];
  price_note: string;
  delivery_window: string | null;
  public_disclaimer: string | null;
};

async function loadServices(): Promise<Service[]> {
  if (!hasSupabasePublicConfig()) return [];
  try {
    return await supabasePublic<Service[]>(
      'rp_business_services?status=eq.published&select=id,name,tagline,description,category,features,price_note,delivery_window,public_disclaimer&order=sort_order.asc,name.asc',
    );
  } catch (error) {
    console.error('Published business services could not be loaded:', error instanceof Error ? error.message : 'unknown error');
    return [];
  }
}

export default async function BusinessServicesPage() {
  const services = await loadServices();
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-5 py-12 sm:px-8">
      <header className="max-w-4xl">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.24em] text-marsRed">Red Planet · Business</p>
        <h1 className="mt-3 text-4xl font-black uppercase sm:text-6xl">Build something that works.</h1>
        <p className="mt-5 text-sm leading-7 text-neutral-300 sm:text-base">
          Tell our team what your organization needs. We review each request, clarify the scope and confirm availability, delivery and pricing before any work begins.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Published services">
        {services.length ? services.map((service) => (
          <article key={service.id} className="rounded-2xl border border-white/10 bg-white/[0.035] p-6">
            <p className="font-mono text-xs uppercase tracking-widest text-neonCyan">{service.category}</p>
            <h2 className="mt-3 text-xl font-black uppercase">{service.name}</h2>
            {service.tagline && <p className="mt-2 text-sm font-semibold text-neutral-300">{service.tagline}</p>}
            <p className="mt-3 text-sm leading-6 text-neutral-400">{service.description}</p>
            {service.features?.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-neutral-400">{service.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
            <p className="mt-5 text-xs leading-5 text-neutral-500">{service.price_note}</p>
            {service.delivery_window && <p className="mt-1 text-xs text-neutral-500">Indicative delivery: {service.delivery_window}</p>}
            {service.public_disclaimer && <p className="mt-2 text-xs leading-5 text-amber-200/80">{service.public_disclaimer}</p>}
          </article>
        )) : (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-6 md:col-span-2 lg:col-span-3">
            <h2 className="text-lg font-bold">Service catalogue being prepared</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">Our published service catalogue is not populated yet. You can still send a general business enquiry. The team will confirm which services are available before making a proposal.</p>
          </div>
        )}
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-neonCyan">Start a conversation</p>
          <h2 className="text-3xl font-black uppercase">Tell us about your project.</h2>
          <p className="text-sm leading-7 text-neutral-400">Share enough detail for the team to understand your request. Do not include passwords, payment card details or other sensitive credentials.</p>
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 text-xs leading-6 text-neutral-500">
            Submitting this form creates a private enquiry record for the Red Planet team. It does not create a contract, confirm pricing or authorize payment.
          </div>
        </div>
        <BusinessInquiryForm services={services.map(({id,name}) => ({id,name}))} />
      </section>
    </main>
  );
}
