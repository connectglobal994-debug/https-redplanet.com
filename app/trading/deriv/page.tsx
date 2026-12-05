import Link from 'next/link';

const card = 'rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-3';
const body = 'text-sm leading-6 text-neutral-400';

export default function DerivTradingPage() {
  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-7">
        <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet / Broker workspace</p>
        <h1 className="text-3xl sm:text-5xl font-black text-white">Deriv <span className="text-marsRed">Trading</span></h1>
        <p className={body}>A separate Deriv trading area for options and Derived Indices. Deriv accounts and contracts are not MT5 accounts or MT5 orders.</p>
      </header>
      <section className="grid gap-4 md:grid-cols-2">
        <article className={card}>
          <h2 className="text-xl font-bold text-white">Start on Deriv</h2>
          <p className={body}>Sign in directly with Deriv to access the account and platform. RED PLANET does not collect your Deriv password or ask you to paste an access token into this page.</p>
          <a href="https://app.deriv.com/" target="_blank" rel="noreferrer" className="inline-flex rounded-lg bg-marsRed px-4 py-3 text-sm font-semibold text-white hover:opacity-90">Open Deriv Trader ↗</a>
        </article>
        <article className={card}>
          <h2 className="text-xl font-bold text-white">How a Deriv trade works</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-300">
            <li>Select an instrument and contract type.</li>
            <li>Choose stake or payout basis, amount and duration/barrier if required.</li>
            <li>Request a price proposal and inspect the payout and maximum risk.</li>
            <li>Confirm the trade in the authenticated Deriv account.</li>
            <li>Monitor the open contract and reconcile its final result.</li>
          </ol>
        </article>
      </section>
      <section className={card}>
        <h2 className="text-xl font-bold text-white">RED PLANET connection status</h2>
        <p className={body}>Direct Deriv API integration is not enabled yet. The current website database only permits MT5 connection requests and demo-only workspaces. This page therefore does not claim a Deriv account is connected and does not create trades.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 p-4"><p className="text-xs text-neutral-500">Public market data</p><p className="mt-2 font-semibold text-amber-200">Adapter pending</p></div>
          <div className="rounded-xl border border-white/10 p-4"><p className="text-xs text-neutral-500">Demo account</p><p className="mt-2 font-semibold text-amber-200">Authorization pending</p></div>
          <div className="rounded-xl border border-white/10 p-4"><p className="text-xs text-neutral-500">Real account execution</p><p className="mt-2 font-semibold text-amber-200">Disabled</p></div>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-xl font-bold text-white">Integration sequence</h2>
        <p className={body}>The backend will use Deriv's REST API for account authorization and one-time WebSocket URL generation, then use an authenticated WebSocket session for symbols, ticks, proposals, contract status and portfolio updates. User tokens will be stored only in a dedicated encrypted server-side vault. Python will own any automated strategy and risk decision; the browser will remain a presentation and confirmation layer.</p>
        <div className="flex flex-wrap gap-3">
          <a href="https://developers.deriv.com/docs/intro/api-overview/" target="_blank" rel="noreferrer" className="text-sm text-neonCyan hover:underline">Deriv API overview ↗</a>
          <a href="https://developers.deriv.com/docs/workflows/" target="_blank" rel="noreferrer" className="text-sm text-neonCyan hover:underline">Official trading workflow ↗</a>
          <a href="https://developers.deriv.com/docs/trading/" target="_blank" rel="noreferrer" className="text-sm text-neonCyan hover:underline">Trading API reference ↗</a>
        </div>
      </section>
      <Link href="/trading" className="text-sm text-neonCyan hover:underline">← Back to Trading Command</Link>
    </main>
  );
}
