import Link from 'next/link';
import NewsroomClient from './NewsroomClient';

export const dynamic = 'force-dynamic';

export default function TVNewsroomPage() {
  return <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-32 space-y-6">
    <header className="space-y-3 border-b border-white/10 pb-7">
      <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet TV / Staff only</p>
      <h1 className="text-3xl sm:text-5xl font-black text-white">TV <span className="text-marsRed">Newsroom</span></h1>
      <p className="max-w-3xl text-sm leading-6 text-neutral-400">Protected editorial APIs enforce administrator, editor and moderator roles. Publishing remains restricted to administrators and editors by the database guard.</p>
    </header>
    <NewsroomClient />
  </main>;
}
