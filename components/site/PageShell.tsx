'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Settings } from '@/lib/types';
import CinematicImage from './CinematicImage';

interface AppItem {
  href: string;
  label: string;
  icon: string;
}

const APPS: AppItem[] = [
  { href: '/portfolio', label: 'Portfolio', icon: '💼' },
  { href: '/blog', label: 'Blog', icon: '📝' },
  { href: '/rate-card', label: 'Rate Card', icon: '📋' },
  { href: '/marketplace', label: 'Marketplace', icon: '🛍️' },
  { href: '/stories', label: 'Stories', icon: '📖' },
  { href: '/advertise', label: 'Advertise', icon: '📢' },
  { href: '/about', label: 'About', icon: 'ℹ️' },
  { href: '/contact', label: 'Contact', icon: '📞' }
];

interface PageShellProps {
  children: React.ReactNode;
  settings: Settings;
  title?: string;
  showTray?: boolean;
}

export default function PageShell({
  children,
  settings,
  title,
  showTray = true
}: PageShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-svh bg-ink relative overflow-hidden">
      {/* Wallpaper background — real animated image layer (no background-attachment jank) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <CinematicImage
          src={settings.hero_photo || '/img/me.jpg'}
          alt=""
          kenBurns
          hoverZoom={false}
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/40 to-transparent" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wMykiLz48L3N2Zz4=')] opacity-30" />
      </div>

      {/* Top header bar */}
      {title && (
        <header className="relative z-10 flex items-center justify-between px-6 pt-8 pb-4">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 backdrop-blur-md ring-1 ring-white/20 hover:bg-white/20 transition-colors"
          >
            <span className="text-xs font-bold text-white uppercase tracking-wider">ALITE</span>
          </Link>
          <span className="hidden md:block text-xs font-semibold text-white/60 uppercase tracking-widest">
            {title}
          </span>
        </header>
      )}

      {/* Page content */}
      <div className="relative z-10 mx-auto max-w-6xl px-5 pt-10 pb-32 text-white">
        {children}
      </div>

      {/* Bottom mobile app tray (mobile only — desktop uses the navbar) */}
      {showTray && (
        <div className="fixed bottom-0 left-0 right-0 z-40 px-6 pb-8 pt-6 lg:hidden">
          <div className="mx-auto max-w-md">
            <div className="rounded-3xl bg-white/95 backdrop-blur-xl ring-1 ring-white/30 shadow-2xl overflow-hidden p-3">
              <div className="grid grid-cols-4 gap-1.5">
                {APPS.map((app) => {
                  const active = pathname === app.href || (pathname || '').startsWith(`${app.href}/`);
                  return (
                    <Link
                      key={app.href}
                      href={app.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl p-2 transition-all ${
                        active ? 'bg-white/80' : 'hover:bg-white/60'
                      } active:scale-95`}
                    >
                      <span className={`grid h-11 w-11 place-items-center rounded-2xl ${
                        active ? 'bg-accent text-white' : 'bg-white text-ink-soft'
                      } text-xl shadow-sm`}>
                        {app.icon}
                      </span>
                      <span className={`text-[10px] font-bold leading-tight text-center ${
                        active ? 'text-accent' : 'text-ink-soft'
                      }`}>
                        {app.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Spacer so the fixed tray rests over this strip at page end,
          never over the site footer rendered after this shell */}
      {showTray && <div aria-hidden className="h-44 lg:hidden" />}
    </div>
  );
}
