'use client';

import { FormEvent, useState } from 'react';

type ServiceOption = { id: string; name: string };

export default function BusinessInquiryForm({ services }: { services: ServiceOption[] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{kind:'success'|'error';text:string;reference?:string}|null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      fullName: String(data.get('fullName') || ''),
      email: String(data.get('email') || ''),
      organization: String(data.get('organization') || ''),
      phone: String(data.get('phone') || ''),
      country: String(data.get('country') || ''),
      serviceId: String(data.get('serviceId') || ''),
      budgetRange: String(data.get('budgetRange') || ''),
      desiredStart: String(data.get('desiredStart') || ''),
      message: String(data.get('message') || ''),
      consent: data.get('consent') === 'on',
      website: String(data.get('website') || ''),
    };
    try {
      const response = await fetch('/api/business/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'We could not submit your enquiry.');
      form.reset();
      setMessage({kind:'success',text:result.message || 'Your enquiry has been received.',reference:result.reference});
    } catch (error) {
      setMessage({kind:'error',text:error instanceof Error ? error.message : 'The enquiry could not be submitted.'});
    } finally {
      setBusy(false);
    }
  }

  const field = 'mt-2 w-full rounded-xl border border-white/15 bg-[#100d12] px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-neonCyan';
  const label = 'block text-xs font-bold uppercase tracking-wider text-neutral-300';

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>Full name *<input className={field} name="fullName" required minLength={2} maxLength={120} autoComplete="name" placeholder="Your name" /></label>
        <label className={label}>Work email *<input className={field} name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@company.com" /></label>
        <label className={label}>Organization<input className={field} name="organization" maxLength={180} autoComplete="organization" placeholder="Company or organization" /></label>
        <label className={label}>Phone<input className={field} name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder="Optional" /></label>
        <label className={label}>Country<input className={field} name="country" maxLength={80} autoComplete="country-name" placeholder="Country" /></label>
        <label className={label}>Service of interest
          <select className={field} name="serviceId" defaultValue="">
            <option value="">General business enquiry</option>
            {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
          </select>
        </label>
        <label className={label}>Indicative budget<input className={field} name="budgetRange" maxLength={100} placeholder="Optional · e.g. KES 50,000–100,000" /></label>
        <label className={label}>Desired start<input className={field} name="desiredStart" maxLength={100} placeholder="e.g. January 2027 / flexible" /></label>
      </div>
      <label className={label}>Tell us about your requirements *
        <textarea className={field + ' min-h-36 resize-y'} name="message" required minLength={20} maxLength={5000} placeholder="What are you trying to achieve? What support do you need?" />
      </label>
      <div className="hidden" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex items-start gap-3 text-xs leading-5 text-neutral-400">
        <input className="mt-1 h-4 w-4 accent-[#ed1c35]" type="checkbox" name="consent" required />
        <span>I agree that Red Planet may use the information I provide to review and respond to this business enquiry. *</span>
      </label>
      {message && <div role="status" aria-live="polite" className={message.kind === 'success' ? 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200' : 'rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200'}>
        <p>{message.text}</p>{message.reference && <p className="mt-1 break-all text-xs opacity-75">Reference: {message.reference}</p>}
      </div>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-marsRed px-5 py-4 text-sm font-black uppercase tracking-wider text-white transition hover:bg-marsRed/80 disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? 'Sending enquiry…' : 'Send business enquiry'}
      </button>
      <p className="text-[11px] leading-5 text-neutral-600">Required fields are marked *. Do not submit passwords, bank details or payment card information.</p>
    </form>
  );
}
