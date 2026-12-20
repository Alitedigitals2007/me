'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';

interface AppItem {
  href: string;
  label: string;
  icon: string;
  color?: string;
}

const APPS: AppItem[] = [
  { href: '/portfolio', label: 'Portfolio', icon: '💼', color: 'bg-blue-50' },
  { href: '/blog', label: 'Blog', icon: '📝', color: 'bg-indigo-50' },
  { href: '/rate-card', label: 'Rate Card', icon: '📋', color: 'bg-amber-50' },
  { href: '/marketplace', label: 'Marketplace', icon: '🛍️', color: 'bg-emerald-50' },
  { href: '/stories', label: 'Stories', icon: '📖', color: 'bg-rose-50' },
  { href: '/advertise', label: 'Advertise', icon: '📢', color: 'bg-amber-50' },
  { href: '/about', label: 'About', icon: 'ℹ️', color: 'bg-slate-50' },
  { href: '/contact', label: 'Contact', icon: '📞', color: 'bg-cyan-50' }
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppMenu({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <section
      className={`mx-auto max-w-6xl px-5 py-16 md:py-24 ${className || ''}`}
    >
      <div className="mx-auto max-w-2xl">
        <h2 className="text-3xl md:text-4xl font-display font-extrabold tracking-tight text-ink mb-3">
          Applications
        </h2>
        <p className="text-muted text-lg mb-10">
          Open any app to go straight to that section of the site.
        </p>
      </div>

      <div className="mx-auto max-w-3xl">
        <motion.div
          className="rounded-3xl bg-card ring-1 ring-line shadow-2xl overflow-hidden"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3 p-4">
            {APPS.map((app) => {
              const active = isActive(pathname, app.href);
              return (
                <Link
                  key={app.href}
                  href={app.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl p-4 transition-all ${
                    active
                      ? 'bg-accent/12 text-accent ring-1 ring-accent/25'
                      : 'text-ink-soft hover:bg-ink/5 hover:text-ink hover:scale-105'
                  }`}
                >
                  <span
                    className={`grid h-14 w-14 place-items-center rounded-2xl text-2xl leading-none transition-all ${app.color} ${active ? 'ring-1 ring-accent/40' : ''}`}
                    aria-hidden
                  >
                    {app.icon}
                  </span>
                  <span className="text-sm font-semibold leading-tight text-center">
                    {app.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
