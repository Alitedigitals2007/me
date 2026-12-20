'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/blog', label: 'Blog' },
  { href: '/stories', label: 'Stories' },
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/rate-card', label: 'Rate Card' },
  { href: '/affiliates', label: 'Affiliates' },
  { href: '/advertise', label: 'Advertise' },
  { href: '/contact', label: 'Contact' }
];

type Session = { kind: 'student' | 'admin' | 'writer'; name: string } | null;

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
        const [s, a, w] = await Promise.all([
          fetch('/api/student/me').then((r) => r.json()),
          fetch('/api/admin/me').then((r) => r.json()),
          fetch('/api/writer/me').then((r) => r.json())
        ]);
        if (!alive) return;
        if (a?.admin) setSession({ kind: 'admin', name: a.admin.username });
        else if (s?.student) setSession({ kind: 'student', name: s.student.name });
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
      else if (session.kind === 'student') await fetch('/api/student/logout', { method: 'POST' });
      else if (session.kind === 'writer') await fetch('/api/writer/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSession(null);
    setBusy(false);
    window.location.href = '/';
  }

  const path = pathname || '/';
  const isHome = path === '/';
  const isActive = (href: string) =>
    href === '/' ? path === '/' : path.startsWith(href);

  // Solid light navbar everywhere — no transparency or glass effects.
  const onDark = false;

  return (
    <header className="sticky top-0 z-50 bg-card border-b border-line">
      <nav className={`mx-auto max-w-6xl px-5 flex items-center justify-between h-16 ${onDark ? 'text-white' : 'text-ink'}`}>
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
              className={`relative px-3 py-2 text-sm font-medium rounded-full transition-colors ${isActive(l.href) ? (onDark ? 'text-white bg-white/15' : 'text-accent bg-accent/8') : onDark ? 'text-white/80 hover:text-white hover:bg-white/10' : 'text-ink-soft hover:text-ink hover:bg-ink/5'}`}
            >
              {isActive(l.href) && (
                <motion.span
                  layoutId="nav-pill"
                  className={`absolute inset-0 rounded-full ${onDark ? 'bg-white/15' : 'bg-accent/10'}`}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative">{l.label}</span>
            </Link>
          ))}
          {isHome && (
            <div className="flex items-center gap-2 ml-3">
              {session ? (
                <button
                  onClick={logout}
                  disabled={busy}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition-all disabled:opacity-60 ${onDark ? 'text-white bg-white/15 ring-white/30 hover:bg-white/25' : 'text-ink-soft bg-white/60 ring-white/40 hover:bg-white/80 hover:text-danger'}`}
                >
                  {busy ? '…' : 'Log out'}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white bg-accent ring-1 ring-accent/30 hover:bg-accent/90 shadow-[0_4px_12px_rgba(79,70,229,0.25)] transition-all"
                >
                  🔑 Log in
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/marketplace/cart"
            aria-label="Cart"
            title="Cart"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-lg hover:bg-ink/10 transition-colors"
          >
            🛒
          </Link>
          <Link
            href="/contact"
            className="hidden sm:inline-flex bg-gradient-cta text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.35)] hover:shadow-[0_10px_32px_rgba(79,70,229,0.45)] hover:-translate-y-0.5 transition-all"
          >
            Let&apos;s talk
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            className={`xl:hidden w-11 h-11 grid place-items-center rounded-full transition-colors ${onDark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-ink/5 text-ink'}`}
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
              {[...LINKS, { href: '/track-order', label: 'Track Order' }, { href: '/marketplace/cart', label: 'Cart' }].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${isActive(l.href) ? 'bg-accent/10 text-accent' : 'text-ink-soft hover:bg-ink/5'}`}
                >
                  {l.label}
                </Link>
              ))}
              {isHome && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  {session ? (
                    <button
                      onClick={logout}
                      disabled={busy}
                      className="w-full rounded-xl px-4 py-2 text-xs font-bold text-ink-soft bg-white/60 ring-1 ring-white/40 hover:bg-white/80 hover:text-danger transition-all disabled:opacity-60"
                    >
                      {busy ? '…' : 'Log out'}
                    </button>
                  ) : (
                    <Link
                      href="/login"
                      className="w-full rounded-xl px-4 py-2 text-xs font-bold text-white bg-accent ring-1 ring-accent/30 hover:bg-accent/90 shadow-[0_4px_12px_rgba(79,70,229,0.25)] transition-all text-center"
                    >
                      🔑 Log in
                    </Link>
                  )}
                </div>
              )}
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
