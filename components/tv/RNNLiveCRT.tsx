'use client';

import { useEffect, useState } from 'react';

export type RNNLiveStory = {
  id: string;
  title: string;
  category: string;
  source: string | null;
  publishedAt: string | null;
};

export default function RNNLiveCRT({
  articles,
  status,
}: { articles: RNNLiveStory[]; status: 'loading' | 'ready' | 'unavailable' }) {
  const [utcTime, setUtcTime] = useState('');

  useEffect(() => {
    const update = () => setUtcTime(new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC');
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stories = articles.slice(0, 6);
  const ticker = stories.map((story) => story.title).join('   •   ');

  return (
    <section aria-label="RNN newsroom signal monitor" className="rounded-[1.8rem] border border-emerald-300/20 bg-[#05090a] p-2 shadow-[0_18px_65px_rgba(0,0,0,0.38)]">
      <div className="relative overflow-hidden rounded-[1.25rem] border border-emerald-300/20 bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,70,54,0.42),rgba(3,12,12,0.98)_75%)] px-4 py-4 font-mono sm:px-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.11] [background-image:repeating-linear-gradient(to_bottom,rgba(130,255,210,0.16)_0px,rgba(130,255,210,0.16)_1px,transparent_1px,transparent_4px)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-emerald-300/15 pb-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-200">RED PLANET / RNN LIVE SIGNAL</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-emerald-100/50">Newsroom monitor · published sources only</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] uppercase tracking-[0.16em] text-emerald-100/50">{utcTime || 'Synchronising clock'}</p>
            <p className={'mt-1 text-[9px] font-bold uppercase tracking-[0.18em] ' + (status === 'ready' ? 'text-emerald-300' : status === 'loading' ? 'text-amber-200' : 'text-red-300')}>
              {status === 'ready' ? 'CATALOGUE CONNECTED' : status === 'loading' ? 'CONNECTING TO NEWSROOM' : 'NEWSROOM UNAVAILABLE'}
            </p>
          </div>
        </div>

        <div className="relative grid gap-3 py-4 sm:grid-cols-2">
          {stories.length ? stories.slice(0, 4).map((story, index) => (
            <article key={story.id} className="min-w-0 border-l border-emerald-300/25 pl-3">
              <div className="flex items-center gap-2 text-[8px] uppercase tracking-[0.18em] text-cyan-200/70">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <span>·</span>
                <span className="truncate">{story.category.replaceAll('_', ' ')}</span>
                {story.source ? <><span>·</span><span className="truncate">{story.source}</span></> : null}
              </div>
              <h3 className="mt-1 text-xs leading-5 text-emerald-100/90">{story.title}</h3>
            </article>
          )) : (
            <p className="sm:col-span-2 py-3 text-xs text-emerald-100/55">
              {status === 'unavailable' ? 'The newsroom feed is offline. No headline is being substituted.' : 'No published newsroom stories yet. The monitor will populate when editors publish verified stories.'}
            </p>
          )}
        </div>

        <div className="relative overflow-hidden border-y border-emerald-300/15 bg-black/35 py-2">
          <div className="flex items-center gap-3 whitespace-nowrap text-[9px] uppercase tracking-[0.12em] text-amber-100/80">
            <span className="shrink-0 font-bold text-emerald-300">RNN / NEWS TICKER</span>
            <span className="h-1 w-1 shrink-0 rounded-full bg-emerald-300" />
            <div className="min-w-0 overflow-hidden">
              <div className="rnn-ticker-track inline-block">
                {ticker || 'Awaiting the first approved newsroom headline'}
                {ticker ? '   •   ' + ticker : ''}
              </div>
            </div>
          </div>
        </div>
        <p className="relative mt-2 text-right text-[8px] uppercase tracking-[0.18em] text-emerald-100/35">No simulated telemetry · no demo headlines</p>
      </div>
      <style jsx>{`
        @keyframes rnn-ticker-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .rnn-ticker-track {
          min-width: max-content;
          animation: rnn-ticker-scroll 38s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .rnn-ticker-track { animation: none; white-space: normal; }
        }
      `}</style>
    </section>
  );
}