'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface DashboardNavItem {
  href: string;
  label: string;
  icon?: string;
}

interface DashboardShellProps {
  children: React.ReactNode;
  /** e.g. "Admin", "Writer", "ALITE_" */
  brandTitle: string;
  /** small caption under the brand, e.g. "Control center" */
  brandCaption: string;
  brandHref: string;
  userName?: string;
  userRole?: string;
  navItems: DashboardNavItem[];
  /** exact-match item (e.g. a dashboard home) */
  exactHref?: string;
  viewSite?: { href: string; label: string };
  /** POST this endpoint, then go to logoutRedirect */
  logoutApi?: string;
  logoutRedirect?: string;
  /** or render a plain link (writer logout page) */
  logoutHref?: string;
  /** narrower content column (forms) */
  narrow?: boolean;
}

function isActive(pathname: string, href: string, exactHref?: string): boolean {
  if (exactHref && href === exactHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Normal dashboard bar — the same on phone and desktop:
 * brand + user row on top, then a numbered horizontal menu bar.
 * No sidebar-vs-phone split, no bottom app tray, no hamburger.
 */
export default function DashboardShell({
  children,
  brandTitle,
  brandCaption,
  brandHref,
  userName,
  userRole = '',
  navItems,
  exactHref,
  viewSite,
  logoutApi,
  logoutRedirect = '/login',
  logoutHref,
  narrow = false
}: DashboardShellProps) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const initials = (userName || '?').trim().slice(0, 2).toUpperCase();

  async function logout() {
    if (!logoutApi) return;
    setBusy(true);
    try {
      await fetch(logoutApi, { method: 'POST' });
      router.push(logoutRedirect);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-svh bg-paper text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-card border-b border-line">
        {/* Row 1 — brand + user */}
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href={brandHref} className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-cta font-display text-base font-extrabold text-white shadow-sm" aria-hidden>
              A
            </span>
            <span className="min-w-0 leading-none">
              <span className="block truncate font-display text-lg font-extrabold tracking-tight">{brandTitle}</span>
              <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.22em] text-muted">{brandCaption}</span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            {viewSite && (
              <Link
                href={viewSite.href}
                className="hidden rounded-full px-4 py-1.5 text-xs font-semibold text-muted ring-1 ring-line transition-all hover:text-ink hover:ring-accent/50 sm:inline-block"
              >
                {viewSite.label}
              </Link>
            )}
            {userName && (
              <span className="flex items-center gap-2 rounded-full bg-paper py-1 pl-1.5 pr-3 ring-1 ring-line">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-[10px] font-black uppercase text-white" aria-hidden>
                  {initials}
                </span>
                <span className="min-w-0 leading-none">
                  <span className="block max-w-28 truncate text-xs font-semibold text-ink-soft sm:max-w-40">{userName}</span>
                  {userRole && <span className="mt-0.5 block text-[9px] font-black uppercase tracking-wider text-muted">{userRole}</span>}
                </span>
              </span>
            )}
            {logoutHref ? (
              <Link href={logoutHref} className="rounded-full px-3 py-1.5 text-xs font-semibold text-danger transition-all hover:bg-danger/10">
                Log out
              </Link>
            ) : logoutApi ? (
              <button
                onClick={logout}
                disabled={busy}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-danger transition-all hover:bg-danger/10 disabled:opacity-50"
              >
                {busy ? '…' : 'Log out'}
              </button>
            ) : null}
          </div>
        </div>

        {/* Row 2 — numbered menu bar (normal bar, scrolls sideways on small screens) */}
        <nav className="border-t border-line/70" aria-label={`${brandTitle} menu`}>
          <div className="mx-auto flex w-full max-w-6xl items-center gap-1 overflow-x-auto whitespace-nowrap px-3 py-2 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
            {navItems.map((item, i) => {
              const active = isActive(pathname, item.href, exactHref);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-all ${
                    active
                      ? 'bg-accent text-white shadow-[0_4px_14px_rgba(79,70,229,0.35)]'
                      : 'text-ink-soft hover:bg-paper hover:text-ink'
                  }`}
                >
                  <span className={`font-mono text-[10px] font-bold tabular-nums ${active ? 'text-white/70' : 'text-accent'}`} aria-hidden>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {item.icon && (
                    <span className="text-sm leading-none" aria-hidden>
                      {item.icon}
                    </span>
                  )}
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className={`mx-auto w-full ${narrow ? 'max-w-4xl' : 'max-w-6xl'} px-4 pb-16 pt-6 sm:px-6 sm:pt-8`}>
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
  );
}
