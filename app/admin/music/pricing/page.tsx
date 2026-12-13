'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Product = {
  product_key: string;
  name: string;
  description: string;
  currency: string;
  price_minor: number | null;
  active: boolean;
  approval_note: string;
  updated_at: string;
};

type Draft = { priceKes: string; active: boolean; approvalNote: string };

const input = 'mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-neonCyan';

function minorToKes(value: number | null) {
  return value == null ? '' : (value / 100).toFixed(2).replace(/\.00$/, '');
}

function kesToMinor(value: string): number | null {
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  const [whole, fraction = ''] = cleaned.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : Number.NaN;
}

export default function MusicPricingAdminPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('Loading Music submission products…');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const response = await fetch('/api/admin/music/pricing', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Music pricing access is unavailable.');
      const rows = Array.isArray(data.products) ? data.products as Product[] : [];
      setProducts(rows);
      setDrafts(Object.fromEntries(rows.map((product) => [product.product_key, {
        priceKes: minorToKes(product.price_minor),
        active: product.active,
        approvalNote: product.approval_note || '',
      }])));
      setMessage(rows.length ? 'Registered Music submission products are loaded.' : 'No Music submission products are registered.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load Music pricing.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function change(key: string, field: keyof Draft, value: string | boolean) {
    setDrafts((current) => {
      const previous = current[key];
      if (!previous) return current;

      let updated: Draft;
      if (field === 'priceKes') {
        updated = { ...previous, priceKes: String(value) };
      } else if (field === 'active') {
        updated = { ...previous, active: value === true };
      } else {
        updated = { ...previous, approvalNote: String(value) };
      }
      return { ...current, [key]: updated };
    });
  }

  async function save(product: Product) {
    const draft = drafts[product.product_key];
    if (!draft) return;
    const priceMinor = kesToMinor(draft.priceKes);
    if (Number.isNaN(priceMinor)) {
      setError('Enter a valid KES amount with no more than two decimal places.');
      return;
    }
    setBusy(product.product_key); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/music/pricing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productKey: product.product_key,
          priceMinor,
          currency: 'KES',
          active: draft.active,
          approvalNote: draft.approvalNote,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Price could not be saved.');
      setMessage(data.message || 'Price saved.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Price could not be saved.');
    } finally { setBusy(null); }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-5xl">
        <Link href="/music/studio" className="text-xs text-neonCyan hover:underline">← Music Studio</Link>
        <p className="mt-6 text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music · Finance administration</p>
        <h1 className="mt-3 text-4xl font-semibold">Submission pricing.</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-400">Music submission, video review and distribution products are separate from AI subscriptions. Enter management-approved KES pricing and keep products inactive until the price, taxes, refunds and delivery terms are approved.</p>
        <div className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm leading-6 text-amber-100">
          Saving an active price does not switch payment checkout on by itself. Provider credentials, sandbox/live selection, webhook verification and release-gate tests must also pass.
        </div>
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-400/25 bg-red-400/5 p-4 text-sm text-red-100">{error}</p>}
        <p role="status" className="mt-5 text-sm text-neutral-400">{message}</p>
        <div className="mt-6 space-y-4">
          {products.map((product) => {
            const draft = drafts[product.product_key];
            return (
              <article key={product.product_key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="text-lg font-semibold">{product.name}</h2><p className="mt-1 text-xs text-neutral-400">{product.description}</p><p className="mt-2 text-[10px] uppercase tracking-widest text-neutral-500">{product.product_key}</p></div>
                  <span className={'rounded-full border px-3 py-1 text-[10px] uppercase tracking-wider ' + (product.active ? 'border-emerald-300/30 text-emerald-200' : 'border-white/15 text-neutral-400')}>{product.active ? 'Active price' : 'Inactive'}</span>
                </div>
                {draft && <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label className="text-xs text-neutral-400">Approved price (KES)
                    <input type="number" min="1" step="0.01" value={draft.priceKes} onChange={(event) => change(product.product_key, 'priceKes', event.target.value)} placeholder="Enter approved price" className={input}/>
                  </label>
                  <label className="text-xs text-neutral-400">Price activation
                    <select value={draft.active ? 'active' : 'inactive'} onChange={(event) => change(product.product_key, 'active', event.target.value === 'active')} className={input}>
                      <option value="inactive">Keep inactive</option><option value="active">Activate approved price</option>
                    </select>
                  </label>
                  <label className="md:col-span-2 text-xs text-neutral-400">Management approval / terms note
                    <textarea value={draft.approvalNote} onChange={(event) => change(product.product_key, 'approvalNote', event.target.value)} rows={3} maxLength={1000} placeholder="Record who approved the price, approval reference, tax/refund and delivery terms." className={input}/>
                  </label>
                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-neutral-500">Stored in minor KES units. A 20-character approval note is required to activate.</p>
                    <button disabled={busy === product.product_key} onClick={() => void save(product)} className="rounded-xl bg-marsRed px-5 py-3 text-xs font-semibold disabled:opacity-50">{busy === product.product_key ? 'Saving…' : 'Save product price'}</button>
                  </div>
                </div>}
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
