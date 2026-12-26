import Link from 'next/link';

const items = [
  {title:"People & KPIs",detail:"Assigned goals and team performance.",href:"/operations/kpis",tag:"PEOPLE"},
  {title:"Control Center",detail:"Verified roles and platform health.",href:"/control-center",tag:"ADMINISTRATION"},
  { title:'Automation Intelligence', detail:'Workflow command centre, approved n8n dispatch, integrations, AI agents and reliability controls.', href:'/automations', tag:'TECHNOLOGY & AI' },
  { title:'TV Newsroom', detail:'Editorial drafts, review queue and controlled publishing.', href:'/tv/newsroom', tag:'MEDIA' },
  { title:'Academy & Training', detail:'Learning paths, training resources, assignments and AI Teacher foundations.', href:'/academy', tag:'LEARNING' },
  { title:'AI Workstation', detail:'AI assistants, knowledge tools and approved model access.', href:'/ai', tag:'INTELLIGENCE' },
  { title:'RED PLANET Trading Center', detail:'Python bot telemetry, demo/live account foundations and bot access.', href:'/trading', tag:'TRADING' },
  { title:'Growth & Collaborations', detail:'Promotion campaigns, partnership pipeline and collaborator outreach.', href:'/growth/connections', tag:'NETWORK' },
  { title:'Marketing Operations', detail:'Campaign execution, social publishing readiness and performance.', href:'/growth', tag:'DISTRIBUTION' },
  { title:'Account & Access', detail:'Account security and personal workspace access.', href:'/account', tag:'SECURITY' },
];

export default function WorkspacePage() {
  return <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-8">
    <header className="space-y-3 border-b border-white/10 pb-7">
      <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet / Internal Operations</p>
      <h1 className="text-3xl sm:text-5xl font-black text-white">Staff <span className="text-marsRed">Workspace</span></h1>
      <p className="max-w-3xl text-sm leading-6 text-neutral-400">One entry point for the teams coordinating media, music, education, AI, marketing, partnerships and technology. Each destination enforces its own role and data permissions.</p>
    </header>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(item=><Link key={item.href} href={item.href} className="group rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 transition hover:border-marsRed/50 hover:bg-white/[0.06]">
        <p className="text-[10px] uppercase tracking-[0.2em] text-neonCyan">{item.tag}</p>
        <h2 className="mt-3 text-xl font-bold text-white group-hover:text-marsRed">{item.title}</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-400">{item.detail}</p>
        <p className="mt-5 text-sm text-neutral-300">Open workspace →</p>
      </Link>)}
    </section>
    <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-6 text-neutral-300">
      <strong className="text-white">Access boundary:</strong> this page is a navigation hub, not an access grant. Staff roles, database row-level security and each protected API remain responsible for access decisions. Collaborator invitations and outbound social publishing must use approved accounts, scoped permissions and an explicit review step before sending or posting.
    </section>
  </main>;
}
