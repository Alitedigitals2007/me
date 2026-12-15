'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const NAV = [
  { href: '/admin', label: 'Dashboard', icon: '🏠' },
  { href: '/admin/analytics', label: 'Analytics', icon: '📊' },
  { href: '/admin/academy', label: 'Academy', icon: '🎓' },
  { href: '/admin/submissions', label: 'Submissions', icon: '📝' },
  { href: '/admin/students', label: 'Students', icon: '👥' },
  { href: '/admin/certificates', label: 'Course Certificates', icon: '🎓' },
  { href: '/admin/messages', label: 'Messages', icon: '💬' },
  { href: '/admin/events', label: 'Events', icon: '📅' },
  { href: '/admin/ads', label: 'Ads', icon: '📣' },
  { href: '/admin/marketplace', label: 'Marketplace', icon: '🛍️' },
  { href: '/admin/coupons', label: 'Coupons', icon: '🎟️' },
  { href: '/admin/blog', label: 'Blog', icon: '📰' },
  { href: '/admin/writers', label: 'Writers', icon: '✍️' },
  { href: '/admin/stories', label: 'Stories', icon: '📖' },
  { href: '/admin/projects', label: 'Projects', icon: '🗂️' },
  { href: '/admin/education', label: 'Education', icon: '🏫' },
  { href: '/admin/birthday', label: 'Birthday', icon: '🎂' },
  { href: '/admin/roles', label: 'Roles', icon: '🛡️' },
  { href: '/admin/settings', label: 'Settings', icon: '⚙️' },
  { href: '/admin/certifications', label: 'Certs & Awards', icon: '🏆' }
];

export const NAV_GROUPS: { label: string; items: { href: string; label: string; icon: string }[] }[] = [
  {
    label: 'Overview',
    items: [NAV[0], NAV[1]]
  },
  {
    label: 'Academy',
    items: [NAV[2], NAV[3], NAV[4], NAV[5]]
  },
  {
    label: 'People',
    items: [NAV[6]]
  },
  {
    label: 'Business',
    items: [NAV[7], NAV[8], NAV[9], NAV[10]]
  },
  {
    label: 'Content',
    items: [NAV[11], NAV[12], NAV[13], NAV[14], NAV[15], NAV[19]]
  },
  {
    label: 'System',
    items: [NAV[16], NAV[17], NAV[18]]
  }
];

function isActive(pathname: string, href: string) {
  return href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
}

export function currentNavLabel(pathname: string) {
  return NAV.find((n) => isActive(pathname, n.href))?.label || 'Admin';
}

export default function AdminNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();

  if (compact) {
    return (
      <>
        {NAV.map((n) => {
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
    <nav className="flex flex-col gap-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-muted/80">{group.label}</p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((n) => {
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
          </div>
        </div>
      ))}
    </nav>
  );
}
