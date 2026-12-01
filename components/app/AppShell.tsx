'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface AppShellProps {
  children: React.ReactNode;
  navItems?: { href: string; label: string; icon: string }[];
  user?: { name: string };
  showBottomBar?: boolean;
  showTopNav?: boolean;
}

const DEFAULT_NAV: { href: string; label: string; icon: string }[] = [
  { href: '/dashboard', label: 'Home', icon: '🏠' },
  { href: '/student/assignments', label: 'My Work', icon: '📝' },
  { href: '/academy', label: 'Academy', icon: '📚' },
  { href: '/certificates', label: 'Certs', icon: '🏅' }
];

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

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      {showTopNav && (
        <header className="sticky top-0 z-40 border-b border-line bg-card/85 backdrop-blur-md">
          <div className="max-w-6xl mx-auto flex items-center justify-between px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="font-display font-extrabold tracking-tight text-xl">
                ALITE<span className="text-gradient">_</span>
              </span>
              <span className="hidden sm:inline text-[10px] font-black uppercase tracking-[0.25em] text-muted mt-0.5">
                Academy
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/academy"
                className="hidden sm:inline-flex rounded-full ring-1 ring-line px-4 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all"
              >
                Courses
              </a>
              {user ? (
                <>
                  <span className="flex items-center gap-2 rounded-full bg-paper ring-1 ring-line pl-1.5 pr-3 py-1">
                    <span className="grid place-items-center w-7 h-7 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-[10px] font-black uppercase">
                      {initials}
                    </span>
                    <span className="text-xs font-semibold text-ink-soft max-w-28 truncate hidden sm:inline">
                      {displayName}
                    </span>
                  </span>
                  <button
                    onClick={logout}
                    disabled={busy}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10 transition-all disabled:opacity-50"
                  >
                    {busy ? '…' : 'Log out'}
                  </button>
                </>
              ) : (
                <a
                  href="/login"
                  className="rounded-full bg-gradient-cta text-white px-4 py-1.5 text-xs font-semibold hover:-translate-y-0.5 transition-all"
                >
                  Log in
                </a>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 pt-6 pb-24 md:pb-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 25 }}
            className="min-h-0"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {showBottomBar && (
        <footer className="fixed bottom-0 inset-x-0 z-40 border-t border-line bg-card/95 backdrop-blur-md shadow-[0_-2px_10px_rgba(0,0,0,0.05)] md:hidden">
          <div className="flex items-center justify-around px-3 py-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl text-[11px] transition-all ${
                    isActive
                      ? 'bg-accent/10 text-accent ring-1 ring-accent/20'
                      : 'text-ink-soft hover:bg-ink/5'
                  }`}
                >
                  <span className="text-lg leading-none">{item.icon}</span>
                  <span className={isActive ? 'font-bold' : 'font-medium'}>{item.label}</span>
                </a>
              );
            })}
          </div>
        </footer>
      )}
    </div>
  );
}
