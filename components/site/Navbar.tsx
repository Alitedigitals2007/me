'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/stories', label: 'Story' },
  { href: '/about', label: 'About' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/blog', label: 'Blog' },
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/rate-card', label: 'Rate Card / Services' },
  { href: '/contact', label: 'Contact' }
];

type Session = { kind: 'affiliate' | 'admin' | 'writer'; name: string } | null;

const DASHBOARD: Record<NonNullable<Session>['kind'], string> = {
  admin: '/admin',
  affiliate: '/affiliates/dashboard',
  writer: '/writer/dashboard'
};

const DASHBOARD_LABEL: Record<NonNullable<Session>['kind'], string> = {
  admin: 'Admin',
  affiliate: 'Affiliate dashboard',
  writer: 'Writer dashboard'
};

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session>(null);
  const [busy, setBusy] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [a, af, w] = await Promise.all([
          fetch('/api/admin/me').then((r) => r.json()),
          fetch('/api/affiliates/me').then((r) => r.json()),
          fetch('/api/writer/me').then((r) => r.json())
        ]);
        if (!alive) return;
        if (a?.admin) setSession({ kind: 'admin', name: a.admin.username });
        else if (af?.affiliate) setSession({ kind: 'affiliate', name: af.affiliate.name });
        else if (w?.writer) setSession({ kind: 'writer', name: w.writer.name });
        else setSession(null);
      } catch {
        if (alive) setSession(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [pathname]);

  async function logout() {
    if (busy || !session) return;
    setBusy(true);
    try {
      if (session.kind === 'admin') await fetch('/api/admin/logout', { method: 'POST' });
      else if (session.kind === 'affiliate') await fetch('/api/affiliates/logout', { method: 'POST' });
      else if (session.kind === 'writer') await fetch('/api/writer/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSession(null);
    setBusy(false);
    window.location.href = '/';
  }

  const path = pathname || '/';
  const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <header className={`sticky top-0 z-50 bg-card border-b transition-shadow ${scrolled ? 'border-line shadow-sm' : 'border-line'}`}>
      <nav className="mx-auto max-w-7xl px-5 flex items-center justify-between h-16 text-ink">
        <Link href="/" className="flex items-center gap-2.5 group">
          <img
            src="/img/logo.png"
            alt="ALITE logo"
            className="w-9 h-9 rounded-xl object-cover ring-1 ring-line transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
          />
          <span className="font-display tracking-tight text-xl font-bold">
            ALITE<span className="text-gradient">_</span>
          </span>
        </Link>

        <div className="hidden xl:flex items-center gap-0.5">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative px-3 py-2 text-sm font-medium rounded-full transition-colors ${
                isActive(l.href) ? 'text-accent bg-accent/8' : 'text-ink-soft hover:text-ink hover:bg-ink/5'
              }`}
            >
              {isActive(l.href) && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-full bg-accent/10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative">{l.label}</span>
            </Link>
          ))}

          <div className="flex items-center gap-2 ml-3">
            {session ? (
              <>
                <Link
                  href={DASHBOARD[session.kind]}
                  className="rounded-full px-3.5 py-1.5 text-xs font-bold text-accent ring-1 ring-accent/30 hover:bg-accent/10 transition-all"
                >
                  {DASHBOARD_LABEL[session.kind]}
                </Link>
                <button
                  onClick={logout}
                  disabled={busy}
                  className="rounded-full px-3 py-1.5 text-xs font-bold text-ink-soft ring-1 ring-line hover:text-danger hover:ring-danger/30 transition-all disabled:opacity-60"
                >
                  {busy ? '…' : 'Log out'}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-3.5 py-1.5 text-xs font-bold text-ink-soft ring-1 ring-line hover:text-accent hover:ring-accent/40 transition-all"
                >
                  Login
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white bg-accent ring-1 ring-accent/30 hover:bg-accent/90 shadow-[0_4px_12px_rgba(79,70,229,0.25)] transition-all"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/track-order"
            className="hidden md:inline-flex rounded-full px-3.5 py-1.5 text-xs font-bold text-ink-soft ring-1 ring-line hover:text-accent hover:ring-accent/40 transition-all"
          >
            Track Order
          </Link>
          <Link
            href="/marketplace/cart"
            aria-label="Cart"
            title="Cart"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-lg hover:bg-ink/10 transition-colors"
          >
            🛒
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="xl:hidden w-11 h-11 grid place-items-center rounded-full bg-ink/5 text-ink hover:bg-ink/10 transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
            </svg>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="xl:hidden overflow-hidden border-t border-line"
          >
            <div className="px-5 py-4 flex flex-col gap-1">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    isActive(l.href) ? 'bg-accent/10 text-accent' : 'text-ink-soft hover:bg-ink/5'
                  }`}
                >
                  {l.label}
                </Link>
              ))}
              <Link
                href="/track-order"
                className="px-4 py-3 rounded-xl text-sm font-semibold text-ink-soft hover:bg-ink/5"
              >
                Track Order
              </Link>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                {session ? (
                  <>
                    <Link
                      href={DASHBOARD[session.kind]}
                      className="rounded-xl px-4 py-2.5 text-xs font-bold text-accent ring-1 ring-accent/30 text-center hover:bg-accent/10"
                    >
                      {DASHBOARD_LABEL[session.kind]}
                    </Link>
                    <button
                      onClick={logout}
                      disabled={busy}
                      className="rounded-xl px-4 py-2.5 text-xs font-bold text-ink-soft ring-1 ring-line hover:text-danger transition-all disabled:opacity-60"
                    >
                      {busy ? '…' : 'Log out'}
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="rounded-xl px-4 py-2.5 text-xs font-bold text-ink-soft ring-1 ring-line text-center hover:text-accent"
                    >
                      Login
                    </Link>
                    <Link
                      href="/login?mode=signup"
                      className="rounded-xl px-4 py-2.5 text-xs font-bold text-white bg-accent text-center hover:bg-accent/90"
                    >
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-gradient-to-r from-accent via-accent-2 to-cyan-accent"
        style={{ scaleX: progress }}
      />
    </header>
  );
}
