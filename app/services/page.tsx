'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type Service = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  features: string[];
  pricing_model: string;
  price_minor: number | null;
  currency: string;
  price_note: string;
  delivery_window: string | null;
  public_disclaimer: string | null;
};

type Provider = {
  provider: string;
  display_name: string;
  description: string;
  official_docs_url: string;
  status: string;
  notes: string;
};

const CATEGORY_STYLE: Record<string, string> = {
  'Finance & Accounting': 'from-emerald-950/70 to-black',
  'Technology & Automation': 'from-red-950/80 to-black',
  'Research & Strategy': 'from-violet-950/70 to-black',
  'People & Recruitment': 'from-blue-950/70 to-black',
  'Media & Marketing': 'from-rose-950/70 to-black',
};

export default function BusinessServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [selectedService, setSelectedService] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [message, setMessage] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [desiredStart, setDesiredStart] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const loadCatalogue = useCallback(async () => {
    try {
      const response = await fetch('/api/business/services', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error('The business catalogue is temporarily unavailable.');
      setServices(Array.isArray(data.services) ? data.services : []);
      setProviders(Array.isArray(data.accountingProviders) ? data.accountingProviders : []);
      setLoadStatus('ready');
    } catch {
      setLoadStatus('unavailable');
    }
  }, []);

  useEffect(() => { void loadCatalogue(); }, [loadCatalogue]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setNotice('');
    try {
      const response = await fetch('/api/business/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedService || undefined,
          fullName, email, organization, phone, country, message,
          budgetRange, desiredStart, privacyConsent, website,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Your enquiry could not be sent.');
      setNotice(data.message || 'Your enquiry has been received.');
      setFullName(''); setEmail(''); setOrganization(''); setPhone('');
      setCountry(''); setMessage(''); setBudgetRange(''); setDesiredStart('');
      setPrivacyConsent(false); setWebsite(''); setSelectedService('');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The enquiry service is unavailable.');
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#08090b] text-white">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <Link href="/" className="text-lg font-black tracking-tight"><span className="text-red-500">RED</span> PLANET <span className="text-red-400">BUSINESS</span></Link>
          <nav className="flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            <a href="#services" className="hover:text-white">Services</a>
            <a href="#accounting" className="hover:text-white">Accounting tools</a>
            <a href="#enquiry" className="hover:text-white">Request a proposal</a>
            <a href="/platforms" className="hover:text-white">Integrations</a>
          </nav>
        </header>

        <section className="relative mt-5 overflow-hidden rounded-2xl border border-red-900/40 bg-gradient-to-br from-[#26080e] via-[#100c11] to-black px-6 py-14 sm:px-10 lg:px-14">
          <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-red-700/20 blur-3xl"/>
          <div className="relative max-w-3xl">
            <p className="text-[10px] font-bold uppercase tracking-[.32em] text-red-300">RED PLANET · Commercial Services</p>
            <h1 className="mt-5 text-4xl font-black uppercase leading-[1.02] sm:text-6xl">Build better.<br/><span className="text-red-500">Operate smarter.</span></h1>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-neutral-300">Technology, finance operations, research, recruitment and media services for businesses that need real delivery—not disconnected tools. Every engagement starts with a defined scope, responsible owner and measurable acceptance criteria.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#services" className="rounded-lg bg-red-600 px-5 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-red-500">Explore services →</a>
              <a href="#enquiry" className="rounded-lg border border-white/20 px-5 py-3 text-[10px] font-black uppercase tracking-widest hover:border-red-500">Request a proposal</a>
            </div>
            <p className="mt-5 text-[10px] uppercase tracking-widest text-neutral-500">Discovery · Scope · Delivery · Reporting · Continuous improvement</p>
          </div>
        </section>

        <section id="services" className="mt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-[10px] font-bold uppercase tracking-[.25em] text-red-400">What we do</p><h2 className="mt-2 text-2xl font-black uppercase sm:text-3xl">Services for business</h2></div>
            <p className="max-w-md text-xs leading-5 text-neutral-500">Scope and price are confirmed after discovery. We do not publish made-up starting prices or promise outcomes without an agreed specification.</p>
          </div>
          {loadStatus === 'loading' && <p className="rounded-xl border border-white/10 p-6 text-sm text-neutral-400">Loading the live service catalogue…</p>}
          {loadStatus === 'unavailable' && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6 text-sm text-amber-100">The service catalogue backend is currently unavailable. Please try again later.</p>}
          {loadStatus === 'ready' && services.length === 0 && <p className="rounded-xl border border-white/10 p-6 text-sm text-neutral-400">No published services are available yet.</p>}
          {loadStatus === 'ready' && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {services.map((service) => (
                <article key={service.id} className={'flex flex-col rounded-2xl border border-white/10 bg-gradient-to-br p-5 ' + (CATEGORY_STYLE[service.category] || 'from-neutral-900 to-black')}>
                  <p className="text-[9px] font-bold uppercase tracking-[.24em] text-red-300">{service.category}</p>
                  <h3 className="mt-3 text-lg font-black uppercase">{service.name}</h3>
                  <p className="mt-2 text-xs font-semibold text-neutral-200">{service.tagline}</p>
                  <p className="mt-3 text-xs leading-6 text-neutral-400">{service.description}</p>
                  <ul className="mt-4 flex-1 space-y-2">
                    {service.features.map((feature) => <li key={feature} className="flex gap-2 text-[11px] text-neutral-300"><span className="text-red-400">✓</span><span>{feature}</span></li>)}
                  </ul>
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Commercial model</span><span className="rounded-full border border-white/15 px-2 py-1 text-[9px] uppercase tracking-widest text-red-200">Custom quote</span></div>
                    <p className="mt-2 text-[10px] leading-5 text-neutral-400">{service.price_note}</p>
                    {service.delivery_window && <p className="mt-1 text-[10px] text-neutral-500">Delivery: {service.delivery_window}</p>}
                    {service.public_disclaimer && <p className="mt-3 text-[9px] leading-4 text-neutral-500">{service.public_disclaimer}</p>}
                    <button onClick={() => { setSelectedService(service.id); document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth' }); }} className="mt-4 w-full rounded-lg bg-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-red-700">Discuss this service →</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="accounting" className="mt-14 rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:p-8">
          <div className="max-w-3xl"><p className="text-[10px] font-bold uppercase tracking-[.25em] text-emerald-300">Accounting ecosystem</p><h2 className="mt-2 text-2xl font-black uppercase sm:text-3xl">Connect your accounting tools</h2><p className="mt-3 text-sm leading-6 text-neutral-400">Red Planet is designing a secure integration layer for customer-authorized accounting platforms. Each business chooses the provider and the specific data access it approves.</p></div>
          {loadStatus === 'ready' && (
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {providers.map((provider) => (
                <article key={provider.provider} className="rounded-xl border border-white/10 bg-black/30 p-5">
                  <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{provider.display_name}</h3><span className="rounded-full border border-amber-400/30 px-2 py-1 text-[9px] uppercase tracking-widest text-amber-200">{provider.status.replaceAll('_',' ')}</span></div>
                  <p className="mt-3 text-xs leading-5 text-neutral-400">{provider.description}</p>
                  <p className="mt-3 text-[10px] leading-5 text-neutral-500">{provider.notes}</p>
                  <a href={provider.official_docs_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-[10px] font-bold uppercase tracking-widest text-emerald-300 hover:text-white">Official developer docs ↗</a>
                </article>
              ))}
            </div>
          )}
          <p className="mt-5 text-[10px] leading-5 text-amber-200">These providers are registered in the Red Planet catalogue but are not yet connected. OAuth applications, customer consent, encrypted token storage, webhooks and sandbox testing must be completed before an account can be linked.</p>
        </section>

        <section id="enquiry" className="mt-14 grid gap-8 lg:grid-cols-[.85fr_1.15fr]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.25em] text-red-400">Start a conversation</p>
            <h2 className="mt-2 text-3xl font-black uppercase">Tell us what your business needs.</h2>
            <p className="mt-4 text-sm leading-7 text-neutral-400">The team will review the request, clarify the problem, define deliverables and prepare a transparent proposal. No payment is taken through this enquiry form.</p>
            <div className="mt-6 space-y-3 text-xs text-neutral-400"><p>01 · Discovery and qualification</p><p>02 · Scope and acceptance criteria</p><p>03 · Price and commercial approval</p><p>04 · Delivery, reporting and handover</p></div>
          </div>
          <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Full name<input required minLength={2} maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Business email<input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Organization<input maxLength={180} value={organization} onChange={(e) => setOrganization(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Phone (optional)<input maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Country<input maxLength={80} value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Service<select value={selectedService} onChange={(e) => setSelectedService(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500"><option value="">Not sure yet / multiple</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Indicative budget<input maxLength={100} value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} placeholder="Optional" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Desired start<input maxLength={100} value={desiredStart} onChange={(e) => setDesiredStart(e.target.value)} placeholder="e.g. January 2027" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" /></label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 sm:col-span-2">What do you need help with?<textarea required minLength={20} maxLength={5000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-500" placeholder="Describe the problem, desired outcome and any deadlines." /></label>
              <label className="hidden" aria-hidden="true">Leave this field blank<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
              <label className="flex items-start gap-2 text-[10px] leading-5 text-neutral-400 sm:col-span-2"><input required type="checkbox" checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} className="mt-0.5 accent-red-600" /> I agree that Red Planet may use these details to respond to this business enquiry. I have not included passwords, payment credentials or confidential customer records.</label>
            </div>
            <button disabled={sending || loadStatus !== 'ready'} className="mt-5 w-full rounded-lg bg-red-600 px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-red-500 disabled:opacity-50">{sending ? 'Sending enquiry…' : 'Submit business enquiry →'}</button>
            {notice && <p role="status" className="mt-4 rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-neutral-200">{notice}</p>}
          </form>
        </section>

        <footer className="mt-14 border-t border-white/10 py-6 text-[9px] uppercase tracking-[.18em] text-neutral-500">RED PLANET · Commercial Services · All engagements subject to written scope and approval</footer>
      </div>
    </main>
  );
}
