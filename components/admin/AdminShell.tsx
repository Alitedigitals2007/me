'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV_GROUPS, currentNavLabel } from '@/components/admin/AdminNav';

function matches(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminShell({
  user,
  children
}: {
  user: { name: string; role: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeGroup = useMemo(
    () => NAV_GROUPS.find((g) => g.items.some((item) => matches(pathname, item.href)))?.label ?? 'Overview',
    [pathname]
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const label = currentNavLabel(pathname);
  const initials = user.name.trim().slice(0, 2).toUpperCase() || 'AD';

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    setOpenGroups((prev) => ({ ...prev, [activeGroup]: true }));
  }, [activeGroup]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const isGroupOpen = (groupLabel: string) => openGroups[groupLabel] ?? groupLabel === activeGroup;

  function renderNav(onNavigate?: () => void) {
    return (
      <nav aria-label="Admin menu" className="flex flex-col gap-3">
        {NAV_GROUPS.map((group) => {
          const open = collapsed || isGroupOpen(group.label);
          const active = group.label === activeGroup;
          return (
            <div key={group.label}>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.label]: !open }))}
                  aria-expanded={open}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] transition-colors ${
                    active ? 'text-accent' : 'text-muted/80 hover:text-ink'
                  }`}
                >
                  <span>{group.label}</span>
                  <span className={`text-[9px] transition-transform duration-200 ${open ? 'rotate-90' : ''}`} aria-hidden>▶</span>
                </button>
              )}
              {open && (
                <div className={`space-y-0.5 ${collapsed ? '' : 'mt-1'}`}>
                  {group.items.map((item) => {
                    const itemActive = matches(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.label : undefined}
                        aria-current={itemActive ? 'page' : undefined}
                        className={`relative flex items-center rounded-xl text-[13px] font-semibold transition-all ${
                          collapsed ? 'justify-center px-2 py-2' : 'gap-2.5 px-2.5 py-2'
                        } ${
                          itemActive
                            ? 'bg-gradient-to-r from-accent to-accent-2 text-white shadow-[0_4px_12px_rgba(79,70,229,0.28)]'
                            : 'text-ink-soft hover:bg-ink/[0.04] hover:text-ink'
                        }`}
                      >
                        <span
                          aria-hidden
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm leading-none ${
                            itemActive ? 'bg-white/15' : 'bg-ink/[0.04]'
                          }`}
                        >
                          {item.icon}
                        </span>
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-svh bg-paper text-ink">
      <div className="lg:flex">
        {/* Desktop sidebar */}
        <aside
          className={`hidden lg:flex lg:h-svh lg:shrink-0 lg:flex-col lg:sticky lg:top-0 border-r border-line bg-card transition-[width] duration-200 ${
            collapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          <div className={`flex h-16 items-center border-b border-line ${collapsed ? 'justify-center px-2' : 'gap-2.5 px-4'}`}>
            <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-cta font-display text-base font-extrabold text-white shadow-sm" aria-hidden>
                A
              </span>
              {!collapsed && (
                <span className="min-w-0 leading-none">
                  <span className="block truncate font-display text-lg font-extrabold tracking-tight">Admin.</span>
                  <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.22em] text-muted">Control center</span>
                </span>
              )}
            </Link>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
            {renderNav()}
          </div>
          <div className="border-t border-line p-3">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`flex w-full items-center rounded-xl px-2.5 py-2 text-xs font-semibold text-muted transition-colors hover:bg-ink/[0.04] hover:text-ink ${
                collapsed ? 'justify-center' : 'gap-2'
              }`}
            >
              <span aria-hidden>{collapsed ? '»' : '«'}</span>
              {!collapsed && <span>Collapse sidebar</span>}
            </button>
          </div>
        </aside>

        {/* Main column */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-md">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open admin menu"
                aria-expanded={mobileOpen}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper text-lg ring-1 ring-line transition-colors hover:ring-accent/50 lg:hidden"
              >
                ☰
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-black uppercase tracking-[0.16em] text-muted">{activeGroup}</p>
                <p className="truncate text-sm font-bold text-ink sm:text-base">{label}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/"
                  className="hidden rounded-full px-4 py-1.5 text-xs font-semibold text-muted ring-1 ring-line transition-all hover:text-ink hover:ring-accent/50 sm:inline-block"
                >
                  🌍 View site
                </Link>
                <span className="flex items-center gap-2 rounded-full bg-paper py-1 pl-1.5 pr-3 ring-1 ring-line">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-[10px] font-black uppercase text-white" aria-hidden>
                    {initials}
                  </span>
                  <span className="hidden min-w-0 leading-none sm:block">
                    <span className="block max-w-32 truncate text-xs font-semibold text-ink-soft">{user.name}</span>
                    <span className="mt-0.5 block text-[9px] font-black uppercase tracking-wider text-muted">{user.role || 'admin'}</span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  disabled={busy}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
                >
                  {busy ? '…' : 'Log out'}
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-5 sm:px-6 sm:pt-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close admin menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.2 }}
              className="absolute inset-y-0 left-0 flex w-[82%] max-w-[300px] flex-col border-r border-line bg-card shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between gap-3 border-b border-line px-4">
                <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-cta font-display text-base font-extrabold text-white" aria-hidden>
                    A
                  </span>
                  <span className="min-w-0 leading-none">
                    <span className="block font-display text-lg font-extrabold tracking-tight">Admin.</span>
                    <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.2em] text-muted">Control center</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close admin menu"
                  className="grid h-9 w-9 place-items-center rounded-xl bg-paper text-lg ring-1 ring-line"
                >
                  ✕
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">{renderNav(() => setMobileOpen(false))}</div>
              <div className="border-t border-line p-3">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center rounded-xl bg-paper px-3 py-2.5 text-xs font-semibold text-muted ring-1 ring-line"
                >
                  🌍 View site
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
