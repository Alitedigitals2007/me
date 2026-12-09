'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import type { Settings } from '@/lib/types';

interface AppItem {
  href: string;
  label: string;
  icon: string;
}

const APPS: AppItem[] = [
  { href: '/portfolio', label: 'Portfolio', icon: '💼' },
  { href: '/blog', label: 'Blog', icon: '📝' },
  { href: '/academy', label: 'Academy', icon: '🎓' },
  { href: '/marketplace', label: 'Marketplace', icon: '🛍️' },
  { href: '/stories', label: 'Stories', icon: '📖' },
  { href: '/advertise', label: 'Advertise', icon: '📢' },
  { href: '/about', label: 'About', icon: 'ℹ️' },
  { href: '/contact', label: 'Contact', icon: '📞' }
];

export default function HomeScreen({ settings }: { settings: Settings }) {
  const [time, setTime] = useState<string>('');
  const [date, setDate] = useState<string>('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
      setDate(now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="min-h-svh bg-ink relative overflow-hidden">
      {/* Wallpaper background */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `url('/img/me.jpg'), linear-gradient(to bottom, #0e1526, transparent)`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed'
        }}
        aria-hidden
      >
        <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/40 to-transparent" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wMykiLz48L3N2Zz4=')] opacity-30 pointer-events-none" />
      </div>

      {/* Timer + Title overlay (centered) */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 pt-20 pb-32 text-center">
        <div className="mb-8 flex flex-col items-center gap-1">
          <span className="text-[clamp(1.5rem,5vw,2.5rem)] font-mono text-white/90 tracking-tight leading-none">
            {time}
          </span>
          <span className="text-xs font-semibold text-white/60 uppercase tracking-widest">
            {date}
          </span>
        </div>

        <h1 className="text-[clamp(2.5rem,9vw,5rem)] font-display font-extrabold uppercase tracking-tight text-white mb-4 drop-shadow-lg">
          {settings.hero_name || 'ALITE'}
        </h1>
        <p className="text-lg text-white/80 max-w-xl mx-auto leading-relaxed drop-shadow">
          {settings.hero_title || 'Building smart systems'}
        </p>

        <div className="mt-12 inline-flex items-center gap-3 rounded-full bg-white/10 px-5 py-2.5 backdrop-blur-md ring-1 ring-white/20">
          <Link
            href={settings.contact_whatsapp ? `https://wa.me/${settings.contact_whatsapp}` : '/contact'}
            target={settings.contact_whatsapp ? '_blank' : undefined}
            className="text-sm font-semibold text-white"
          >
            Let&apos;s talk
          </Link>
          <Link
            href="/portfolio"
            className="text-sm font-semibold text-white/80 hover:text-white"
          >
            View work
          </Link>
        </div>
      </div>

      {/* Bottom mobile app tray */}
      <div className="fixed bottom-0 left-0 right-0 z-40 px-6 pb-8 pt-6">
        <div className="mx-auto max-w-md">
          <div className="rounded-3xl bg-white/95 backdrop-blur-xl ring-1 ring-white/30 shadow-2xl overflow-hidden p-3">
            <div className="grid grid-cols-4 gap-1.5">
              {APPS.map((app) => (
                <Link
                  key={app.href}
                  href={app.href}
                  className="flex flex-col items-center gap-1.5 rounded-2xl p-2 transition-all hover:bg-white/60 active:scale-95"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-white text-xl shadow-sm">
                    {app.icon}
                  </span>
                  <span className="text-[10px] font-bold text-ink leading-tight text-center">
                    {app.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
