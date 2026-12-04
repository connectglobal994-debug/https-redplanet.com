'use client';

import { useEffect, useRef, useState } from 'react';

function formatEarthRelayTime(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function MarsBroadcastCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    let frame = 0;
    let angle = 0;
    let animationFrame = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#09090e';
      context.fillRect(0, 0, width, height);

      // Deterministic star field: decorative only, with no simulated telemetry.
      for (let i = 0; i < 105; i += 1) {
        const x = (i * 127.7 + (i % 7) * 19) % width;
        const y = (i * 61.3 + (i % 11) * 13) % height;
        const alpha = 0.18 + ((i * 17) % 6) * 0.08;
        context.fillStyle = `rgba(225, 229, 239, ${alpha})`;
        context.fillRect(x, y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
      }

      const centerX = width * 0.29;
      const centerY = height * 0.58;
      const radius = Math.min(height * 0.72, width * 0.22);

      const halo = context.createRadialGradient(centerX, centerY, radius * 0.65, centerX, centerY, radius * 1.65);
      halo.addColorStop(0, 'rgba(238, 73, 39, 0.25)');
      halo.addColorStop(0.65, 'rgba(161, 27, 26, 0.10)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = halo;
      context.fillRect(centerX - radius * 1.7, centerY - radius * 1.7, radius * 3.4, radius * 3.4);

      // Procedural Mars illustration inspired by the original Mars3DHero.
      context.save();
      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.clip();

      const planetGradient = context.createRadialGradient(
        centerX - radius * 0.34,
        centerY - radius * 0.34,
        radius * 0.06,
        centerX + radius * 0.12,
        centerY + radius * 0.10,
        radius * 1.2,
      );
      planetGradient.addColorStop(0, '#ff9a70');
      planetGradient.addColorStop(0.34, '#db5439');
      planetGradient.addColorStop(0.72, '#8e281f');
      planetGradient.addColorStop(1, '#260d12');
      context.fillStyle = planetGradient;
      context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);

      context.globalAlpha = 0.22;
      context.fillStyle = '#351016';
      for (let i = 0; i < 14; i += 1) {
        const craterAngle = angle * 0.18 + i * 2.399;
        const orbit = radius * (0.18 + (i % 4) * 0.13);
        const craterX = centerX + Math.cos(craterAngle) * orbit;
        const craterY = centerY + Math.sin(craterAngle) * orbit * 0.76;
        const craterRadius = radius * (0.035 + (i % 3) * 0.018);
        context.beginPath();
        context.ellipse(craterX, craterY, craterRadius, craterRadius * 0.72, craterAngle, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;

      const shadow = context.createLinearGradient(centerX - radius, centerY, centerX + radius, centerY);
      shadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      shadow.addColorStop(0.62, 'rgba(0, 0, 0, 0.08)');
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0.76)');
      context.fillStyle = shadow;
      context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);
      context.restore();

      // Orbital relay ring and its single decorative marker.
      context.save();
      context.translate(centerX, centerY);
      context.rotate(-0.28);
      context.strokeStyle = 'rgba(228, 88, 75, 0.54)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(0, 0, radius * 1.43, radius * 0.43, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(235, 170, 132, 0.36)';
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(0, 0, radius * 1.55, radius * 0.49, 0, 0, Math.PI * 2);
      context.stroke();
      const markerAngle = angle * 0.42;
      context.fillStyle = '#ffc3ad';
      context.shadowColor = '#ff4b35';
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(Math.cos(markerAngle) * radius * 1.43, Math.sin(markerAngle) * radius * 0.43, 3.2, 0, Math.PI * 2);
      context.fill();
      context.restore();

      angle += 0.0035;
      frame += 1;
      animationFrame = window.requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    animationFrame = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

export default function RNNBroadcastHeader() {
  const [earthRelayTime, setEarthRelayTime] = useState('');

  useEffect(() => {
    const update = () => setEarthRelayTime(formatEarthRelayTime(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#08090f]/95 px-5 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <a href="#rnn-home" className="flex items-center gap-3 text-white no-underline" aria-label="RedPlanet.TV home">
            <span className="h-9 w-9 rounded-full border border-red-300/20 bg-[radial-gradient(circle_at_32%_30%,#ff9274,#b92e2a_54%,#3b1119_100%)] shadow-[0_0_26px_rgba(220,61,48,0.25)]" />
            <span className="text-lg font-black tracking-[0.19em]">REDPLANET<span className="text-[#ef6470]">.TV</span></span>
          </a>

          <nav aria-label="Red Planet News Network" className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-sm text-neutral-300">
            <a className="text-white transition hover:text-[#ff8b8b]" href="#news">News</a>
            <a className="transition hover:text-[#ff8b8b]" href="#channels">Channels</a>
            <a className="transition hover:text-[#ff8b8b]" href="#schedule">Schedule</a>
            <a className="transition hover:text-[#ff8b8b]" href="#about">About</a>
          </nav>

          <div className="min-w-[185px] text-right font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500 sm:text-[10px]">
            <div className="text-[#d7a36f]">Mars · Year 2285</div>
            <div className="mt-1">Earth relay · UTC {earthRelayTime || '—'}</div>
          </div>
        </div>
      </header>

      <section id="rnn-home" className="mx-auto w-full max-w-[1440px] px-5 pt-7 sm:px-8 sm:pt-9">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.48em] text-[#d7b885]">The signal from Mars</p>
          <div className="border-l border-[#9b8772]/60 pl-5 font-mono text-[9px] uppercase tracking-[0.28em] text-neutral-400 sm:min-w-[260px]">
            <div>People / Places / Progress</div>
            <div className="mt-2 text-white">News and entertainment</div>
          </div>
        </div>

        <div className="relative isolate min-h-[300px] overflow-hidden border border-white/15 bg-[#08090e] shadow-[0_28px_90px_rgba(0,0,0,0.42)] sm:min-h-[390px] lg:min-h-[470px]">
          <MarsBroadcastCanvas />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.05)_0%,rgba(0,0,0,0.04)_32%,rgba(0,0,0,0.48)_100%),linear-gradient(0deg,rgba(0,0,0,0.72)_0%,transparent_60%)]" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.16] [background-image:repeating-linear-gradient(to_bottom,rgba(255,255,255,0.07)_0px,rgba(255,255,255,0.07)_1px,transparent_1px,transparent_4px)]"
          />
          <div className="absolute right-4 top-4 border border-white/20 bg-black/60 px-4 py-3 text-right font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-300 sm:right-6 sm:top-6">
            <div className="text-white">Earth relay</div>
            <div className="mt-1 text-[#d7b885]">{earthRelayTime || 'Synchronising UTC'}</div>
          </div>

          <div className="absolute inset-x-0 bottom-7 z-10 px-5 sm:bottom-10 sm:px-10 lg:px-14">
            <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
              <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-[0.45em] text-[#ffb09a]">Red Planet News Network</div>
              <h1 className="text-[clamp(4.4rem,13vw,10rem)] font-black italic leading-[0.78] tracking-[-0.08em] text-white drop-shadow-[0_8px_34px_rgba(0,0,0,0.65)]">RNN</h1>
              <div className="mt-4 border-l-2 border-[#d84b43] pl-3 font-mono text-[10px] font-bold uppercase tracking-[0.34em] text-neutral-100 sm:text-xs">People · Places · Progress</div>
            </div>
          </div>

          <div className="absolute bottom-4 right-5 z-10 hidden text-right font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400 sm:block">
            <div>Red Planet News Network</div>
            <div className="mt-1 text-[#d7b885]">Broadcast identity · Mars 2285</div>
          </div>
        </div>
      </section>
    </>
  );
}
