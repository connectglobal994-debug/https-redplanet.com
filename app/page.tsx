import Image from 'next/image';
import Link from 'next/link';

const portals = [
  { number: '01', title: 'Red Planet Music', detail: 'Original releases, listening, artist submissions and studio services.', href: '/music', label: 'Explore music' },
  { number: '02', title: 'Listen', detail: 'Discover the Red Planet catalogue and music delivery experience.', href: '/listen.html', label: 'Open listening' },
  { number: '03', title: 'Red Planet TV', detail: 'Editorial, artist stories, culture, technology and broadcast programming.', href: '/tv', label: 'Explore TV' },
  { number: '04', title: 'AI Studio', detail: 'AI assistance and creative tools with clear human review and configuration boundaries.', href: '/ai', label: 'Open AI Studio' },
  { number: '05', title: 'Growth Studio', detail: 'Marketing services, content planning, social account connections and customer-care workflows.', href: '/growth', label: 'Explore growth' },
  { number: '06', title: 'Artists & Collaborations', detail: 'Connect artists, producers, labels, brands and creative partners.', href: '/collaborations.html', label: 'Collaborate' },
  { number: '07', title: 'AI Academy & Team OS', detail: 'Team learning, approved training resources, tasks and operating workflows.', href: '/academy', label: 'Open Academy' },
  { number: '08', title: 'Research & Jobs', detail: 'Research projects, source-backed work, employer profiles and candidate applications.', href: '/platforms', label: 'Explore platform build' },
  { number: '09', title: 'Membership & Account', detail: 'Secure account access, membership management and provider-verified billing.', href: '/account.html', label: 'Open account' },
];



const originalHomeCards = [
  { number: '01 / MUSIC LABEL', title: 'Red Planet Music', detail: 'Original AI-created music, releases, artist profiles, listening rooms and a submission pathway for independent artists and labels.', href: '/music', label: 'Enter music' },
  { number: '02 / MUSIC STUDIOS', title: 'Creative Rooms', detail: 'Recording Booth, Producer Lab, Listening Lounge, Collab Room, Mix & Master Suite and Planet Radio.', href: '/music.html#studios', label: 'Explore the studios' },
  { number: '03 / AI CREATION', title: 'Red Planet AI Studio', detail: 'AI music capabilities alongside learning, research, job discovery and responsible workflow automation.', href: '/ai', label: 'Explore AI Studio' },
  { number: '04 / BROADCAST', title: 'Red Planet TV', detail: 'Music releases, artist stories, announcements, collaborations, football, technology and world culture.', href: '/tv', label: 'Open TV & News' },
  { number: '05 / COMMUNITY', title: 'Artists & Collaborators', detail: 'A place for artists, producers, labels, creative teams, brands and technology partners to connect.', href: '/collaborations.html', label: 'Work with us' },
  { number: '06 / MEMBERSHIP', title: 'Member Experience', detail: 'A unified account, creator workspace, submissions, memberships and billing with provider availability clearly shown.', href: '/payments.html', label: 'View plans foundation' },
  { number: '07 / TECHNOLOGY', title: 'Trading & Systems', detail: 'Trading workspace and secure integration controls; broker connections are shown only after verification.', href: '/trading.html', label: 'Explore systems' },
  { number: 'PRESENTER OFFICES', title: 'Win & Deblaq', detail: 'Two dedicated workspaces: Win leads music and culture; deblaq leads systems and technology.', href: '/win-office.html', label: 'Visit the offices' },
  { number: 'PEOPLE / OPERATIONS', title: 'Team Operating System', detail: 'Individual workspaces, daily priorities, tasks, KPIs and AI Academy training for every team member.', href: '/team-portal.html', label: 'Open Team OS' },
];

const originalWorkspaces = [
  { title: 'Music Studios', detail: 'Recording Booth, Producer Lab, Listening Lounge, Collab Room, Mix & Master Suite and Planet Radio.', href: '/music.html#studios' },
  { title: "Win’s Office", detail: 'The original artist, music and culture workspace.', href: '/win-office.html' },
  { title: "Deblaq’s Office", detail: 'The original technology, systems and operations workspace.', href: '/deblaq-office.html' },
  { title: 'Team OS', detail: 'Individual tasks, daily updates, KPIs and AI Academy resources.', href: '/team-portal.html' },
  { title: 'People & KPIs', detail: 'The original team directory and performance dashboard.', href: '/people.html' },
  { title: 'Plans & Billing', detail: 'The existing membership and payment information pages.', href: '/payments.html' },
  { title: 'Trading Workspace', detail: 'The existing trading workspace and connection review page.', href: '/trading.html' },
  { title: 'Member Account', detail: 'The original account access and profile experience.', href: '/account.html' },
];

export default function HomePage() {
  return (
    <main className="w-full flex-1 bg-[#09070a] text-white">
      <style>{`
        .rp-home-nav{min-height:112px;background:#100c10;border-bottom:1px solid rgba(255,255,255,.07);display:flex;align-items:center;gap:26px;padding:18px clamp(18px,5vw,68px);position:relative;z-index:20}
        .rp-home-logo{display:inline-flex;align-items:center;gap:10px;flex:0 0 auto;color:#fff;font-weight:950;letter-spacing:.09em;white-space:nowrap;text-decoration:none;font-size:20px}
        .rp-home-links{display:flex;flex:1 1 0;min-width:0;align-items:center;justify-content:space-between;gap:clamp(14px,2.1vw,34px);width:auto;padding-left:8px;overflow-x:auto;scrollbar-width:thin}
        .rp-home-links a{color:#d7d1d6;font-size:14px;font-weight:750;text-decoration:none;white-space:nowrap;transition:color .2s}
        .rp-home-links a:hover{color:#ff5265}
        .rp-home-hero{min-height:620px;padding:48px clamp(24px,5vw,68px) 72px;display:flex;align-items:center;position:relative;overflow:hidden;background:linear-gradient(90deg,rgba(7,6,9,.96) 0%,rgba(9,7,10,.85) 52%,rgba(9,7,10,.3) 100%),radial-gradient(ellipse at 78% 42%,#9d1834,#1a0b12 65%)}
        .rp-home-hero:before{content:'';position:absolute;z-index:0;width:min(38vw,470px);aspect-ratio:1;right:12%;top:50%;transform:translateY(-50%);border-radius:50%;background:radial-gradient(circle at 31% 25%,#ffc0a5 0%,#f17a58 8%,#b84635 27%,#6e2530 54%,#2a101d 72%,#0d080d 84%);box-shadow:inset -48px -28px 88px rgba(0,0,0,.78),inset 18px 12px 32px rgba(255,190,165,.18),0 0 110px rgba(227,36,68,.34);animation:rpMarsDrift 16s ease-in-out infinite;pointer-events:none}
        .rp-home-hero:after{content:'';position:absolute;z-index:0;width:min(43vw,520px);aspect-ratio:1;border:1px solid rgba(255,90,115,.18);border-radius:50%;right:6%;top:0;background:radial-gradient(circle,rgba(135,15,43,.18),transparent 70%);pointer-events:none}
        @keyframes rpMarsDrift{0%,100%{transform:translateY(-50%) rotate(-3deg)}50%{transform:translateY(calc(-50% - 12px)) rotate(3deg)}}
        .rp-home-copy{position:relative;z-index:1;max-width:820px}
        .rp-home-kicker{color:#ff6877;font-size:12px;font-weight:900;letter-spacing:.2em;text-transform:uppercase}
        .rp-home-title{font-size:clamp(44px,6.4vw,86px);line-height:1.02;letter-spacing:-.045em;font-weight:950;margin:32px 0 24px;text-transform:uppercase}
        .rp-home-title span{color:#ed1c35}
        .rp-home-sub{max-width:720px;color:#c8b9bf;font-size:18px;line-height:1.8}
        .rp-home-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
        .rp-home-actions a{padding:14px 20px;border-radius:9px;font-size:14px;font-weight:800;text-decoration:none}
        .rp-home-primary{background:#ed1c35;color:white}.rp-home-secondary{border:1px solid rgba(255,255,255,.3);color:white}
        @media(max-width:820px){.rp-home-nav{min-height:auto;align-items:flex-start;flex-direction:column;gap:14px;padding:18px 20px}.rp-home-links{justify-content:flex-start;padding-bottom:8px;gap:22px}.rp-home-hero{min-height:620px;padding:40px 22px 60px}.rp-home-title{font-size:clamp(42px,11vw,64px)}.rp-home-sub{font-size:16px}.rp-home-hero:before{width:82vw;right:-28%;top:38%;opacity:.3}.rp-home-hero:after{width:75vw;right:-25%;top:20%}}
      `}</style>
      <header className="rp-home-nav">
        <Link className="rp-home-logo" href="/"><Image src="/red-planet-mark.svg" alt="" width={36} height={36} priority /> <span>RED PLANET</span></Link>
        <nav className="rp-home-links" aria-label="Main navigation">
          <Link href="#universe">Explore</Link><Link href="/music.html">Music &amp; Studios</Link><Link href="/listen.html">Listen</Link><Link href="/ai">AI &amp; Offices</Link><Link href="/tv">TV &amp; News</Link><Link href="/collaborations.html">Collaborate</Link><Link href="/trading.html">Trading</Link><Link href="/payments.html">Plans</Link><Link href="/people.html">People &amp; KPIs</Link><Link href="/team-portal.html">Team OS</Link><Link href="/account.html">Account</Link>
        </nav>
      </header>
      <section className="rp-home-hero" id="hero" aria-label="Red Planet introduction">
        <div className="rp-home-copy">
          <p className="rp-home-kicker">Music · AI · Artists · Culture · Technology</p>
          <h1 className="rp-home-title">Music. Media.<br />Intelligence.<br /><span>Built for what’s next.</span></h1>
          <p className="rp-home-sub">Red Planet is developing an integrated platform for original AI-created music, independent artists, media, creative technology and collaboration. Discover our work, explore new releases and connect with the Red Planet community.</p>
          <div className="rp-home-actions"><Link className="rp-home-primary" href="/music.html">Explore Red Planet Music</Link><Link className="rp-home-secondary" href="/tv">Watch Red Planet TV</Link></div>
        </div>
      </section>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-14 px-5 py-12 sm:px-8">

      <section id="universe" className="space-y-7">
        <div className="max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.24em] text-marsRed">The Red Planet universe</p>
          <h2 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-5xl">One connected platform for creative work.</h2>
          <p className="mt-4 text-sm leading-7 text-neutral-300 sm:text-base">Red Planet brings together the original music and media website with the newer portal architecture. Artists, teams, partners and members should be able to move between services through one consistent experience and secure account foundation.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {portals.map((portal) => (
            <article key={portal.number} className="flex min-h-56 flex-col rounded-2xl border border-white/10 bg-white/[0.035] p-6 transition hover:border-marsRed/50 hover:bg-white/[0.055]">
              <span className="font-mono text-xs font-bold tracking-widest text-marsRed">{portal.number} / RED PLANET PORTAL</span>
              <h3 className="mt-4 text-xl font-black uppercase">{portal.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-neutral-400">{portal.detail}</p>
              <Link href={portal.href} className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-bold text-neonCyan hover:underline">{portal.label} <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      </section>


      <section id="original-universe" className="space-y-7">
        <div className="max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.24em] text-marsRed">The original Red Planet universe</p>
          <h2 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-5xl">A connected platform for creative work.</h2>
          <p className="mt-4 text-sm leading-7 text-neutral-300 sm:text-base">Red Planet brings together original music, independent artists, intelligent tools, editorial content and professional collaboration.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {originalHomeCards.map((card) => (
            <article key={card.number} className="flex min-h-56 flex-col rounded-2xl border border-white/10 bg-gradient-to-br from-[#211319] to-[#101116] p-6 transition hover:border-marsRed/50">
              <span className="font-mono text-xs font-black tracking-widest text-marsRed">{card.number}</span>
              <h3 className="mt-4 text-xl font-black uppercase">{card.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-neutral-400">{card.detail}</p>
              <Link href={card.href} className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-bold text-neonCyan hover:underline">{card.label} <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[#6b2736] bg-[radial-gradient(ellipse_at_90%_0%,#5b1424,transparent_55%),#151015] p-7 sm:p-10">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-marsRed">For artists & labels</p>
        <h2 className="mt-3 text-3xl font-black uppercase sm:text-5xl">A platform for artists and labels.</h2>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-neutral-300">Independent artists, producers and labels can explore the submission pathway for release review. Creator accounts, paid release packages and transparent reporting remain subject to rights checks, quality approval and the completion of connected services.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/music.html#submit" className="rounded-xl bg-marsRed px-5 py-3 text-sm font-bold text-white hover:bg-marsRed/80">Submit your music</Link>
          <Link href="/collaborations.html" className="rounded-xl border border-white/20 px-5 py-3 text-sm font-bold text-white hover:bg-white/5">Become a collaborator</Link>
        </div>
      </section>

      <section className="max-w-4xl space-y-3">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-marsRed">Platform status</p>
        <h2 className="text-3xl font-black uppercase sm:text-4xl">Designed for the next level. Built in phases.</h2>
        <p className="text-sm leading-7 text-neutral-300 sm:text-base">The shared backend and core database schema are deployed. Member accounts, jobs, research, AI Academy, music catalogue and upload foundations are in place. Social publishing, email delivery, additional AI chat providers, Flutterwave checkout and live broker execution still require their provider credentials and end-to-end verification. No service is shown as connected until it has been tested.</p>
      </section>

      <section id="original-workspaces" className="space-y-7">
        <div className="max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.24em] text-marsRed">Original Red Planet workspaces</p>
          <h2 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-5xl">The existing site stays part of the platform.</h2>
          <p className="mt-4 text-sm leading-7 text-neutral-300 sm:text-base">The original music studios, offices, team tools, account pages and trading workspace are preserved within the unified platform. Each feature remains labeled according to its verified readiness, and no existing workspace is retired without a tested replacement.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {originalWorkspaces.map((workspace) => (
            <article key={workspace.title} className="flex min-h-44 flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-neonCyan/40 hover:bg-white/[0.045]">
              <h3 className="text-base font-black uppercase">{workspace.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-neutral-400">{workspace.detail}</p>
              <Link href={workspace.href} className="mt-4 inline-flex w-fit items-center gap-2 text-sm font-bold text-neonCyan hover:underline">Open workspace <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-marsRed/15 via-obsidian to-deepSpace p-7 sm:p-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-marsRed">Connected marketing</p>
          <h2 className="mt-3 text-3xl font-black uppercase sm:text-4xl">Bring every approved channel into one workspace.</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-300">The platform foundation is being prepared for Instagram, Facebook, WhatsApp Business, TikTok, YouTube, X, LinkedIn, Snapchat, Pinterest, Telegram, Discord, Reddit, Threads, Mastodon and Bluesky. Each connection must use its official API, account-owner consent and provider approval where required.</p>
          <Link href="/platforms" className="mt-6 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-bold text-white hover:bg-marsRed/80">Explore platform connections</Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/25 p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-neutral-400">Build status</p>
          <ul className="mt-4 space-y-3 text-sm text-neutral-200">
            <li>• Original portal pages and admin desks restored into the unified app assets</li>
            <li>• Shared Supabase schema extended for research, jobs and social workflows</li>
            <li>• Provider OAuth, webhooks, inbox sync and scheduled publishing still require setup and testing</li>
            <li>• No social account is shown as connected until authorization succeeds</li>
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-3xl border border-white/10 bg-white/[0.03] p-7 sm:flex-row sm:items-center sm:justify-between sm:p-9">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-marsRed">Artists, labels and partners</p>
          <h2 className="mt-2 text-2xl font-black uppercase sm:text-3xl">Create with Red Planet.</h2>
          <p className="mt-3 text-sm leading-6 text-neutral-400">Explore the music catalogue, submit a collaboration enquiry, or create an account. Backend features remain clearly labelled where provider setup or review is still required.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/music" className="rounded-xl bg-marsRed px-5 py-3 text-sm font-bold text-white">Explore music</Link>
          <Link href="/collaborations.html" className="rounded-xl border border-white/20 px-5 py-3 text-sm font-bold text-white">Collaborate</Link>
          <Link href="/account.html" className="rounded-xl border border-white/20 px-5 py-3 text-sm font-bold text-white">Account</Link>
        </div>
      </section>
      </div>
    </main>
  );
}
