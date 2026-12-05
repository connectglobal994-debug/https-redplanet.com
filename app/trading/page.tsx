import Link from 'next/link';

export const dynamic = 'force-dynamic';

function missionControlUrl() {
  const raw = process.env.RED_PLANET_MISSION_CONTROL_URL;
  if (!raw) return null;
  try { const url = new URL(raw); return url.protocol === 'https:' ? url.toString() : null; }
  catch { return null; }
}

const card = 'rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-3';
const muted = 'text-sm leading-6 text-neutral-400';

export default function TradingPage() {
  const missionUrl = missionControlUrl();
  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-7">
        <p className="text-xs tracking-[0.3em] uppercase text-neonCyan">Red Planet Markets / Trading Operations</p>
        <h1 className="text-3xl sm:text-5xl font-black text-white">Trading <span className="text-marsRed">Command</span></h1>
        <p className="max-w-3xl text-sm leading-6 text-neutral-400">One secure workspace for the RED PLANET Python trading engine, broker connections, Deriv trading and verified telemetry. Each broker account remains separate.</p>
      </header>
      <section className="grid gap-4 lg:grid-cols-3">
        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">01 / RED PLANET BOT</p>
          <h2 className="text-xl font-bold text-white">Python Mission Control V49</h2>
          <p className={muted}>The uploaded Streamlit app is the read-only command dashboard. It displays the canonical pipeline, risk guardian, account telemetry, positions, market scanner, charts, journal and system audit.</p>
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-200">{missionUrl ? 'Mission Control endpoint configured. Confirm the private service is protected before use.' : 'Mission Control service is not connected yet. No demo values or fake bot activity are shown.'}</div>
          {missionUrl ? <a href={missionUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-lg bg-marsRed px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">Open Python Mission Control</a> : <p className="text-xs text-neutral-500">Configure RED_PLANET_MISSION_CONTROL_URL only after deploying Streamlit behind authentication or a private access gateway.</p>}
        </article>
        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">02 / DERIV TRADING</p>
          <h2 className="text-xl font-bold text-white">Deriv Trader</h2>
          <p className={muted}>Choose a market, analyse the chart, select a contract type, stake and duration, review the proposal, then place and monitor a trade on Deriv.</p>
          <a href="https://app.deriv.com/" target="_blank" rel="noreferrer" className="inline-flex rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Open Deriv platform</a>
          <Link href="/trading/deriv" className="block text-sm text-neonCyan hover:underline">How Deriv connects to RED PLANET →</Link>
        </article>
        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">03 / BROKER ACCOUNTS</p>
          <h2 className="text-xl font-bold text-white">Managed account workspace</h2>
          <p className={muted}>Request a broker connection for review. The current secure workspace is demo-first; live access remains pending and cannot be enabled from this page.</p>
          <Link href="/account" className="inline-flex rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Open account security</Link>
        </article>
      </section>
      <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <article className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs uppercase tracking-widest text-neutral-500">Bot status / live telemetry</p><h2 className="text-2xl font-bold text-white">Python engine connection</h2></div>
            <span className="rounded-full border border-amber-400/30 px-3 py-1 text-xs text-amber-200">Awaiting private bridge</span>
          </div>
          <p className={muted}>When the Python service is connected, this workspace will show verified engine heartbeat, pipeline stage, broker environment, account identity, balance/equity, open positions, risk state, recent decisions, execution events and telemetry freshness.</p>
          <div className="grid gap-3 sm:grid-cols-3">{['Engine heartbeat','Risk guardian','Broker connection'].map((item) => <div key={item} className="rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-xs text-neutral-500">{item}</p><p className="mt-2 font-semibold text-neutral-300">Not connected</p></div>)}</div>
          {missionUrl ? <div className="overflow-hidden rounded-xl border border-white/10"><p className="border-b border-white/10 px-4 py-2 text-xs text-neutral-500">Mission Control opens in a separate protected service</p><a href={missionUrl} target="_blank" rel="noreferrer" className="block p-4 text-sm text-neonCyan hover:underline">Launch Mission Control ↗</a></div> : null}
        </article>
        <article className={card}>
          <h2 className="text-xl font-bold text-white">Execution safety</h2>
          <ul className={muted}><li>• Python owns every trading decision and order.</li><li>• The web dashboard is read-only by default.</li><li>• Demo and live credentials are isolated.</li><li>• Per-account risk limits and kill switches stay server-side.</li><li>• Every order must be idempotent, reconciled and journalled.</li><li>• No passwords, tokens or broker secrets enter browser storage.</li></ul>
        </article>
      </section>
      <section className={card}>
        <p className="text-xs uppercase tracking-widest text-neutral-500">Engineering roadmap</p><h2 className="text-2xl font-bold text-white">Connect the systems without mixing their authority</h2>
        <div className="grid gap-4 md:grid-cols-2"><div><h3 className="font-semibold text-white">Python / MT5 bot</h3><p className={muted}>Keep AUDIT → FEATURES → REGIME → STRATEGY → RISK → EXECUTION → RECONCILE → JOURNAL → BRAIN. Add a private authenticated telemetry bridge first; command endpoints remain disabled until separate safety testing and approval.</p></div><div><h3 className="font-semibold text-white">Deriv adapter</h3><p className={muted}>Build a separate adapter for Deriv REST account/OTP flow and authenticated WebSocket market data, proposals, contract purchases and contract monitoring. Never route Deriv option contracts through MT5 order assumptions.</p></div></div>
      </section>
      <p className="text-xs text-neutral-500">This page does not connect to a broker or place trades. A dashboard indicator is not proof of profitability, broker execution or permission to trade.</p>
    </main>
  );
}
