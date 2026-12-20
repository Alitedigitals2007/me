'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const WRITER_NAV = [
  { href: '/writer/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/writer/stories/new', label: 'New Story', icon: '✍️' },
  { href: '/writer/stats', label: 'Stats', icon: '📊' },
  { href: '/writer/comments', label: 'Comments', icon: '💬' },
  { href: '/writer/notifications', label: 'Notifications', icon: '🔔' },
  { href: '/writer/profile', label: 'Profile', icon: '👤' }
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function currentWriterLabel(pathname: string) {
  return WRITER_NAV.find((n) => isActive(pathname, n.href))?.label || 'Writer';
}

export default function WriterNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname() || '';

  if (compact) {
    return (
      <>
        {WRITER_NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-accent text-white shadow-[0_4px_12px_rgba(79,70,229,0.3)]'
                  : 'bg-card ring-1 ring-line text-ink-soft hover:ring-accent/50'
              }`}
            >
              <span className="text-sm leading-none">{n.icon}</span>
              {n.label}
            </Link>
          );
        })}
      </>
    );
  }

  return (
    <nav className="flex flex-col gap-0.5">
      {WRITER_NAV.map((n) => {
        const active = isActive(pathname, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
              active
                ? 'bg-gradient-to-r from-accent to-accent-2 text-white shadow-[0_6px_16px_rgba(79,70,229,0.3)]'
                : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
            }`}
          >
            <span
              className={`grid place-items-center w-7 h-7 rounded-lg text-sm leading-none ${
                active ? 'bg-white/15' : 'bg-ink/[0.04]'
              }`}
            >
              {n.icon}
            </span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
