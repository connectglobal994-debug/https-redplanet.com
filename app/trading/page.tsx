import Link from 'next/link';
import TradingWorkspaceClient from '@/components/trading/TradingWorkspaceClient';

export const dynamic = 'force-dynamic';

function missionControlUrl() {
  const raw = process.env.RED_PLANET_MISSION_CONTROL_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

const card = 'rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-3';
const muted = 'text-sm leading-6 text-neutral-400';

export default function TradingPage() {
  const missionUrl = missionControlUrl();

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-7">
        <p className="text-xs tracking-[0.3em] uppercase text-neonCyan">RED PLANET / Trading Operations</p>
        <h1 className="text-3xl sm:text-5xl font-black text-white">
          RED PLANET <span className="text-marsRed">Trading Center</span>
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-neutral-400">
          A private workspace for demo-account setup, broker connection requests and verified trading telemetry.
          Python remains the execution engine. The website does not place broker orders.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">01 / PYTHON MISSION CONTROL</p>
          <h2 className="text-xl font-bold text-white">Trading engine operations</h2>
          <p className={muted}>
            The Python service owns market analysis, strategy, risk decisions, MT5 execution and reconciliation.
            Its operational dashboard must remain read-only for portal users.
          </p>
          {missionUrl ? (
            <a href={missionUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit rounded-lg bg-marsRed px-4 py-2.5 text-sm font-semibold text-white">
              Open Mission Control
            </a>
          ) : (
            <span className="inline-flex w-fit rounded-lg border border-amber-400/30 px-3 py-1.5 text-xs text-amber-200">
              Private telemetry bridge not configured
            </span>
          )}
        </article>

        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">02 / RED PLANET MARKETS</p>
          <h2 className="text-xl font-bold text-white">Read-only market terminal</h2>
          <p className={muted}>
            Instruments, timestamped quotes, watchlists, chart history and contract details come before order tickets.
            No market-data provider is currently verified by this portal.
          </p>
          <span className="inline-flex w-fit rounded-lg border border-white/20 px-3 py-1.5 text-xs text-neutral-300">
            Market data adapter: pending
          </span>
        </article>

        <article className={card}>
          <p className="text-xs uppercase tracking-widest text-neonCyan">03 / CUSTOMER ACCESS</p>
          <h2 className="text-xl font-bold text-white">Demo first, live separately gated</h2>
          <p className={muted}>
            Members can configure demo risk preferences and submit a broker connection request.
            Live access, bot activation and account credentials remain outside this release.
          </p>
          <Link href="/account" className="inline-flex w-fit rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white">
            Account security
          </Link>
        </article>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">Member workspace</p>
          <h2 className="mt-1 text-2xl font-bold text-white">Demo configuration and broker requests</h2>
        </div>
        <TradingWorkspaceClient />
      </section>

      <section className={card}>
        <p className="text-xs uppercase tracking-widest text-neutral-500">System boundary</p>
        <h2 className="text-2xl font-bold text-white">Python executes. RED PLANET coordinates and monitors.</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-white">Python trading engine</h3>
            <p className={muted}>
              Keep AUDIT → FEATURES → REGIME → STRATEGY → RISK → EXECUTION → RECONCILE → JOURNAL → BRAIN.
              The worker owns tick-level decisions and broker communication.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-white">Website and automation</h3>
            <p className={muted}>
              The portal owns identity, permissions, demo preferences, requests, reporting and telemetry.
              n8n may distribute alerts and scheduled reports; it must not make trade decisions or submit orders.
            </p>
          </div>
        </div>
      </section>

      <p className="text-xs text-neutral-500">
        No broker is connected from this page and no trade can be placed here. Missing or stale telemetry is shown as unavailable,
        never as a zero balance or a fabricated connected state.
      </p>
    </main>
  );
}
