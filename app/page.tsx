import Image from 'next/image';
import Link from 'next/link';

const primaryDestinations = [
  { title: 'Music & studios', detail: 'Discover artists, releases and creative rooms.', href: '/music', label: 'Explore music', icon: '♫' },
  { title: 'Listen', detail: 'Find released tracks and play the Red Planet catalogue.', href: '/listen', label: 'Start listening', icon: '◉' },
  { title: 'Red Planet TV', detail: 'Music, stories, culture and broadcast programming.', href: '/tv', label: 'Watch TV', icon: '▶' },
  { title: 'AI Studio', detail: 'Ask questions, create, learn and work with intelligent tools.', href: '/ai', label: 'Open AI Studio', icon: '✳' },
  { title: 'Careers & AI projects', detail: 'Find opportunities, build your profile and prepare for AI work.', href: '/jobs', label: 'Explore careers', icon: '↗' },
  { title: 'Research', detail: 'Organize evidence, sources and research projects.', href: '/research', label: 'Open research', icon: '◎' },
  { title: 'Growth Studio', detail: 'Campaign planning, distribution and approved connections.', href: '/growth', label: 'Build campaigns', icon: '↗' },
  { title: 'AI Academy', detail: 'Learning pathways and team training resources.', href: '/academy', label: 'Start learning', icon: '◇' },
  { title: 'Red Planet portal', detail: 'Access the operations workspace and your account.', href: '/workspace', label: 'Enter portal', icon: '⌘' },
] as const;

const secondaryDestinations = [
  { title: 'Creative rooms', href: '/music.html#studios' },
  { title: 'Submit music', href: '/music/submit' },
  { title: 'Artists & collaborators', href: '/collaborations.html' },
  { title: 'IT & Control Center', href: '/control-center' },
  { title: 'Automation', href: '/automations' },
  { title: 'Team OS', href: '/team-portal.html' },
  { title: 'People & KPIs', href: '/people.html' },
  { title: 'Win’s office', href: '/win-office.html' },
  { title: 'Deblaq’s office', href: '/deblaq-office.html' },
  { title: 'Trading systems', href: '/trading' },
  { title: 'Membership & plans', href: '/membership' },
  { title: 'Account', href: '/account' },
  { title: 'Connected platforms', href: '/platforms' },
  { title: 'News', href: '/news' },
  { title: 'Partnerships', href: '/invest' },
  { title: 'Join our team', href: '/join-team' },
] as const;

export default function HomePage() {
  return (
    <main className="w-full flex-1 bg-[#0a0809] text-[#f8f3f1]">
      <header className="relative z-10 border-b border-white/10 bg-[#100c0e] px-5 sm:px-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-4 py-5">
          <Link href="/" className="inline-flex items-center gap-3 text-lg font-black tracking-[.13em]">
            <Image src="/red-planet-mark.svg" alt="" width={35} height={35} priority />
            RED PLANET
          </Link>
          <nav aria-label="Main navigation" className="order-last flex w-full flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-neutral-300 md:order-none md:w-auto md:flex-1 md:justify-center">
            <Link className="hover:text-white" href="/music">Music</Link>
            <Link className="hover:text-white" href="/listen">Listen</Link>
            <Link className="hover:text-white" href="/tv">TV</Link>
            <Link className="hover:text-white" href="/ai">AI Studio</Link>
            <Link className="hover:text-white" href="/jobs">Careers</Link>
            <Link className="hover:text-white" href="#universe">Explore</Link>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/account" className="text-sm font-semibold text-neutral-200 hover:text-white">Sign in</Link>
            <Link href="/workspace" className="rounded-full border border-white/25 px-4 py-2 text-xs font-bold tracking-wide hover:border-marsRed">Red Planet portal ↗</Link>
          </div>
        </div>
      </header>

      <section className="relative isolate flex min-h-[640px] items-center overflow-hidden border-b border-white/10 bg-[#160d0d] sm:min-h-[690px]" aria-label="Red Planet introduction">
        <Image src="/red-planet-horizon.webp" alt="" fill sizes="100vw" priority className="object-cover object-[68%_center]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-black/5 sm:via-black/25" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#0a0809] to-transparent" />
        <div className="relative mx-auto w-full max-w-[1440px] px-6 py-20 sm:px-12 lg:px-16">
          <div className="max-w-[720px]">
            <p className="text-xs font-semibold uppercase tracking-[.28em] text-[#ffd1b3]">Creative culture. Intelligent technology.</p>
            <h1 className="mt-8 text-[clamp(3.15rem,7vw,6.75rem)] font-black leading-[.93] tracking-[-.068em]">
              Music. Media.<br />Intelligence.
            </h1>
            <p className="mt-6 text-[clamp(1.5rem,3.8vw,3.1rem)] font-medium leading-[1.08] tracking-[-.035em] text-[#ffb59a]">A new world for creators.</p>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#e0d6d2] sm:text-lg">Independent artists, original music, stories, AI tools and global opportunities — connected through one Red Planet experience.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="#universe" className="rounded-full bg-[#f05a39] px-6 py-3.5 text-sm font-bold text-[#100807] transition hover:bg-[#ff795a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Discover our world ↓</Link>
              <Link href="/listen" className="rounded-full border border-white/40 bg-black/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white">Listen now ▶</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] space-y-16 px-6 py-14 sm:px-12 lg:px-16">
        <section id="universe" aria-labelledby="universe-heading" className="scroll-mt-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[.22em] text-[#ee795f]">Explore Red Planet</p>
              <h2 id="universe-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Find your place.</h2></div>
            <p className="max-w-md text-sm leading-6 text-neutral-400">Choose a destination to go directly to the music, media, careers or intelligence workspace.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {primaryDestinations.map(destination => (
              <Link key={destination.href} href={destination.href} className="group flex min-h-44 flex-col rounded-2xl border border-white/10 bg-[#141012] p-5 transition hover:-translate-y-0.5 hover:border-[#ed755c]/60 hover:bg-[#1b1516] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ed755c]">
                <div className="flex items-start justify-between gap-3">
                  <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl border border-[#f0795e]/25 bg-[#2c1817] text-2xl text-[#ffad92]">{destination.icon}</span>
                  <span aria-hidden="true" className="text-lg text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-[#ffad92]">↗</span>
                </div>
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{destination.title}</h3>
                <p className="mt-2 text-sm leading-6 text-neutral-400">{destination.detail}</p>
                <span className="mt-auto pt-4 text-xs font-semibold text-[#ffad92]">{destination.label}</span>
              </Link>
            ))}
          </div>
        </section>

        <section id="original-universe" className="grid gap-7 rounded-3xl border border-[#ff856c]/25 bg-[#171012] p-7 sm:p-10 lg:grid-cols-[1.3fr_0.7fr]">
          <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#ee795f]">For artists, labels and collaborators</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">Make something worth discovering.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-neutral-300">Submit music for review, explore the creative rooms or connect with Red Planet. Release and commercial services are subject to rights, quality and provider verification.</p>
          </div>
          <div className="flex flex-col justify-center gap-3">
            <Link href="/music/submit" className="rounded-full bg-[#f05a39] px-5 py-3.5 text-center text-sm font-bold text-[#100807] hover:bg-[#ff795a]">Submit your music</Link>
            <Link href="/collaborations.html" className="rounded-full border border-white/25 px-5 py-3.5 text-center text-sm font-semibold hover:bg-white/5">Collaborate with Red Planet</Link>
          </div>
        </section>

        <section id="original-workspaces" aria-labelledby="workspaces-heading">
          <h2 id="workspaces-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">Workspaces & services</h2>
          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {secondaryDestinations.map(destination => (
              <Link key={destination.href} href={destination.href} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#100e10] px-4 py-4 text-sm font-medium text-neutral-200 transition hover:border-[#ed755c]/60 hover:text-white">{destination.title}<span aria-hidden="true" className="text-[#ed755c]">↗</span></Link>
            ))}
          </div>
          <p className="mt-5 max-w-3xl text-xs leading-5 text-neutral-500">Access to protected workspaces requires an authorized Red Planet account. Payments, external connections and live services remain gated until verified.</p>
        </section>
      </div>
    </main>
  );
}
