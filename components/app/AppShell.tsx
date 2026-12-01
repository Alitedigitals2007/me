'use client';

import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';

interface AppShellProps {
  children: React.ReactNode;
  navItems?: { href: string; label: string; icon: string }[];
  showBottomBar?: boolean;
  showTopNav?: boolean;
}

const DEFAULT_NAV: { href: string; label: string; icon: string }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/student/assignments', label: 'Assignments', icon: '📝' },
  { href: '/academy', label: 'Academy', icon: '📚' },
  { href: '/profile', label: 'Profile', icon: '👤' }
];

export default function AppShell({
  children,
  navItems = DEFAULT_NAV,
  showBottomBar = true,
  showTopNav = true
}: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      {showTopNav && (
        <header className="sticky top-0 z-40 border-b border-line bg-card/80 backdrop-blur-md">
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="font-display font-800 tracking-tight text-xl font-bold">
                ALITE<span className="text-gradient">_</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button className="w-10 h-10 rounded-full bg-ink/5 text-ink flex items-center justify-center hover:bg-ink/10 transition-all">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="1" /><path d="M12 1a10 10 0 1 0 0 20 10 10 0 0 0 0-20" /><path d="M12 12m-3 0l3 3 3-3" />
                </svg>
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="flex-1 px-5 pb-20">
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
        <footer className="border-t border-line bg-card/90 backdrop-blur-md shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-around px-3 py-2.5">
            {navItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-sm transition-all ${
                    isActive
                      ? 'bg-accent/10 text-accent ring-1 ring-accent/20'
                      : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span className={isActive ? 'font-semibold' : 'font-medium'}>{item.label}</span>
                </a>
              );
            })}
          </div>
        </footer>
      )}
    </div>
  );
}
