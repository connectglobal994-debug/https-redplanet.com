import Link from 'next/link';

export const metadata = {
  title: 'Careers & AI Projects | Red Planet',
  description: 'Discover opportunities, build a candidate profile and prepare for AI-supported project work.',
};

const careerTools = [
  { title: 'Find opportunities', detail: 'Search published remote, hybrid, local, internship and contract roles. Compare listings with your own skills.', href: '/jobs/search', action: 'Browse jobs' },
  { title: 'Build your profile', detail: 'Create and save your CV, experience, education and skills in your private candidate workspace.', href: '/career/profile', action: 'Open my profile' },
  { title: 'Track applications', detail: 'Review submissions and application status recorded on your Red Planet account.', href: '/career/applications', action: 'My applications' },
  { title: 'AI skills lab', detail: 'Practice evaluating model answers, checking evidence and writing actionable feedback.', href: '/career/ai-lab', action: 'Start practice' },
  { title: 'Career coach', detail: 'Use the existing AI Studio to plan your learning, improve a CV or prepare for an interview. Review all advice before acting.', href: '/ai#career-coach', action: 'Open AI coach' },
  { title: 'Join Red Planet', detail: 'Explore the dedicated team recruitment and agreement process.', href: '/join-team', action: 'Apply to our team' },
];

export default function JobsPage() {
  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white sm:px-8 sm:py-16">
      <section className="mx-auto max-w-6xl">
        <div className="rounded-3xl border border-[#eb674b]/25 bg-[radial-gradient(ellipse_at_90%_10%,#4d201b,transparent_65%),#171114] p-7 sm:p-12">
          <p className="text-xs font-semibold uppercase tracking-[.23em] text-[#f3a38d]">Red Planet Careers</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">Build your next chapter.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-neutral-300">One place to find reviewed opportunities, develop professional skills, create a profile and prepare for the emerging world of AI project work.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/jobs/search" className="rounded-full bg-[#f05a39] px-6 py-3 text-sm font-bold text-[#100807] hover:bg-[#ff795a]">Explore jobs →</Link>
            <Link href="/career/ai-lab" className="rounded-full border border-white/25 px-6 py-3 text-sm font-semibold hover:bg-white/5">Practice AI skills</Link>
          </div>
        </div>
        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">Your career workspace</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {careerTools.map(tool => <Link key={tool.href} href={tool.href} className="group flex min-h-48 flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-6 transition hover:border-[#ef795f]/50">
              <h3 className="text-lg font-semibold">{tool.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-neutral-400">{tool.detail}</p>
              <span className="mt-5 text-sm font-semibold text-[#f3a38d] group-hover:text-white">{tool.action} ↗</span>
            </Link>)}
          </div>
        </section>
        <section className="mt-10 rounded-2xl border border-white/10 p-6">
          <h2 className="font-semibold">Your applications stay in your control.</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-400">Training exercises are practice, not a qualification or paid project. Job availability depends on reviewed listings and employer requirements. Verify every employer; never pay to apply. AI assistance does not submit applications on your behalf.</p>
        </section>
      </section>
    </main>
  );
}
