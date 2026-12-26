import Link from 'next/link';
import TradingWorkbench from '@/components/TradingWorkbench';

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
  return <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
    <header className="space-y-3 border-b border-white/10 pb-7">
      <p className="text-xs tracking-[0.3em] uppercase text-neonCyan">RED PLANET / Trading Operations</p>
      <h1 className="text-3xl sm:text-5xl font-black text-white">RED PLANET <span className="text-marsRed">Trading Center</span></h1>
      <p className="max-w-3xl text-sm leading-6 text-neutral-400">A unified trading product for the RED PLANET Python bot, manual trading, demo and live accounts, bot subscriptions and verified account telemetry. Broker adapters stay separate behind one consistent experience.</p>
    </header>
    <TradingWorkbench/>
    <section className="grid gap-4 lg:grid-cols-3">
      <article className={card}>
        <p className="text-xs uppercase tracking-widest text-neonCyan">01 / OUR TRADING BOT</p>
        <h2 className="text-xl font-bold text-white">Python Mission Control</h2>
        <p className={muted}>The Python Mission Control application is intended to be a read-only operations dashboard for the RED PLANET Python engine: pipeline, risk guardian, account telemetry, positions, market scanner, charts, journal and system health.</p>
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-200">{missionUrl ? 'Mission Control endpoint configured. Verify private access before connecting users.' : 'Bot telemetry is not connected. No simulated balance or invented bot status is displayed.'}</div>
        {missionUrl ? <a href={missionUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-lg bg-marsRed px-4 py-2.5 text-sm font-semibold text-white">Open Mission Control</a> : <p className="text-xs text-neutral-500">Set RED_PLANET_MISSION_CONTROL_URL only after deploying the service behind private authentication.</p>}
      </article>
      <article className={card}>
        <p className="text-xs uppercase tracking-widest text-neonCyan">02 / MANUAL TRADING</p>
        <h2 className="text-xl font-bold text-white">RED PLANET Markets</h2>
        <p className={muted}>Build the RED PLANET market terminal with instruments, charts, quotes, watchlists, order tickets, contract details and position monitoring. The exact broker and product adapters are configured independently.</p>
        <a href="#demo-workbench" className="inline-flex rounded-lg border border-white/20 px-4 py-2.5 text-sm text-white">Open demo risk desk →</a> <a href="#paper-scenario" className="inline-flex mt-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm text-white">Paper trade lab →</a><p className="text-xs text-neutral-500">Live market adapter pending.</p>
      </article>
      <article className={card}>
        <p className="text-xs uppercase tracking-widest text-neonCyan">03 / BOT ACCESS</p>
        <h2 className="text-xl font-bold text-white">Use or subscribe to the bot</h2>
        <p className={muted}>Create plans for individual users, managed accounts, team seats and approved bot subscriptions. Access, billing, broker permissions and account isolation must be enforced server-side.</p>
        <Link href="/account" className="inline-flex rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white">Account security</Link> <Link href="/membership" className="text-sm text-neonCyan">View membership plans</Link>
      </article>
    </section>
    <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
      <article className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-neutral-500">Engine status / verified telemetry</p><h2 className="text-2xl font-bold text-white">Python engine connection</h2></div><span className="rounded-full border border-amber-400/30 px-3 py-1 text-xs text-amber-200">Bridge pending</span></div>
        <p className={muted}>Once the private bridge is deployed, show heartbeat, pipeline stage, broker, account mode, balance/equity, positions, risk state, decisions, execution events and telemetry age. Stale or missing data must show as unavailable, never as zero.</p>
        <div className="grid gap-3 sm:grid-cols-3">{['Engine heartbeat','Risk guardian','Broker connection'].map(item=><div key={item} className="rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-xs text-neutral-500">{item}</p><p className="mt-2 font-semibold text-neutral-300">Not connected</p></div>)}</div>
      </article>
      <article className={card}>
        <h2 className="text-xl font-bold text-white">Demo & Live</h2>
        <p className={muted}>The product will support both modes, selected per authorized account. Demo is the integration and acceptance environment. Live mode is a real-money capability and stays locked until the account owner opts in, permissions and risk limits are verified, and the release is approved.</p>
        <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-emerald-400/20 p-3"><p className="text-xs text-emerald-200">DEMO</p><p className="mt-1 text-sm text-neutral-300">Integration target</p></div><div className="rounded-xl border border-amber-400/20 p-3"><p className="text-xs text-amber-200">LIVE</p><p className="mt-1 text-sm text-neutral-300">Approval locked</p></div></div>
      </article>
    </section>
    <section className={card}>
      <p className="text-xs uppercase tracking-widest text-neutral-500">Engineering boundary</p><h2 className="text-2xl font-bold text-white">Python executes. RED PLANET coordinates and monitors.</h2>
      <div className="grid gap-4 md:grid-cols-2"><div><h3 className="font-semibold text-white">Python trading engine</h3><p className={muted}>Keep AUDIT → FEATURES → REGIME → STRATEGY → RISK → EXECUTION → RECONCILE → JOURNAL → BRAIN. Python owns market calculations, risk checks, broker order placement and reconciliation.</p></div><div><h3 className="font-semibold text-white">Website and n8n</h3><p className={muted}>The website owns user experience, account permissions, plans, reports and telemetry. n8n handles alerts, scheduled reports, approved workflows and integrations—not tick-level decisions or trade execution.</p></div></div>
    </section>
    <p className="text-xs text-neutral-500">No broker is connected from this page and no trade is placed. A connected dashboard is not proof of profitability or permission to trade.</p>
  </main>;
}
