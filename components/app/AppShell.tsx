'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

interface AppShellProps {
  children: React.ReactNode;
  navItems?: NavItem[];
  user?: { name: string };
  showBottomBar?: boolean;
  showTopNav?: boolean;
}

const DEFAULT_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: '🏠' },
  { href: '/academy', label: 'Courses', icon: '📚' },
  { href: '/student/assignments', label: 'My work', icon: '📝' },
  { href: '/certificates', label: 'Certificates', icon: '🏅' }
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppShell({
  children,
  navItems = DEFAULT_NAV,
  user,
  showBottomBar = true,
  showTopNav = true
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const displayName = user?.name || '';
  const initials = (displayName || '?').slice(0, 2).toUpperCase();

  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/student/logout', { method: 'POST' });
      router.push('/academy');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const brand = (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-cta font-display text-base font-extrabold text-white shadow-sm">
        A
      </span>
      <span className="leading-none">
        <span className="block font-display text-lg font-extrabold tracking-tight">
          ALITE<span className="text-gradient">_</span>
        </span>
        <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.22em] text-muted">Learning portal</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-svh bg-paper text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-card/90 backdrop-blur-md lg:flex">
        <div className="flex h-16 items-center border-b border-line/70 px-5">{brand}</div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Student portal">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-accent/10 text-accent ring-1 ring-accent/20'
                    : 'text-ink-soft hover:bg-paper hover:text-ink'
                }`}
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base transition-all ${
                    active ? 'bg-accent text-white shadow-sm' : 'bg-paper ring-1 ring-line group-hover:ring-accent/30'
                  }`}
                  aria-hidden
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line/70 p-3">
          {user ? (
            <>
              <div className="flex items-center gap-3 rounded-xl bg-paper p-2.5 ring-1 ring-line">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-[11px] font-black uppercase text-white">
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{displayName}</p>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-muted">Student</p>
                </div>
              </div>
              <button
                onClick={logout}
                disabled={busy}
                className="mt-2 w-full rounded-xl px-3 py-2 text-xs font-semibold text-danger ring-1 ring-transparent transition-all hover:bg-danger/10 hover:ring-danger/20 disabled:opacity-50"
              >
                {busy ? 'Logging out…' : 'Log out'}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="block rounded-xl bg-gradient-cta px-4 py-2.5 text-center text-sm font-semibold text-white transition-all hover:-translate-y-0.5"
            >
              Log in
            </Link>
          )}
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* Mobile top bar */}
        {showTopNav && (
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-card/85 px-4 backdrop-blur-md lg:hidden">
            <Link href="/dashboard" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-cta font-display text-sm font-extrabold text-white">
                A
              </span>
              <span className="font-display text-base font-extrabold tracking-tight">
                ALITE<span className="text-gradient">_</span>
              </span>
            </Link>
            <div className="flex items-center gap-1.5">
              {user ? (
                <>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-[10px] font-black uppercase text-white">
                    {initials}
                  </span>
                  <button
                    onClick={logout}
                    disabled={busy}
                    className="rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-danger transition-all hover:bg-danger/10 disabled:opacity-50"
                  >
                    {busy ? '…' : 'Log out'}
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  className="rounded-full bg-gradient-cta px-3.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  Log in
                </Link>
              )}
            </div>
          </header>
        )}

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="min-h-0"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      {showBottomBar && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
          aria-label="Student portal"
        >
          <div className="flex items-stretch justify-around px-2 pt-2">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] transition-all ${
                    active ? 'text-accent' : 'text-muted active:bg-ink/5'
                  }`}
                >
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-xl text-lg leading-none transition-all ${
                      active ? 'bg-accent/10 ring-1 ring-accent/20' : ''
                    }`}
                    aria-hidden
                  >
                    {item.icon}
                  </span>
                  <span className={`truncate ${active ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
