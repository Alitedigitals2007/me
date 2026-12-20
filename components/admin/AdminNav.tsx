'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const NAV = [
  { href: '/admin', label: 'Dashboard', icon: '🏠' },
  { href: '/admin/analytics', label: 'Analytics', icon: '📊' },
  { href: '/admin/submissions', label: 'Submissions', icon: '📝' },
  { href: '/admin/students', label: 'Students', icon: '👥' },
  { href: '/admin/certificates', label: 'Course Certificates', icon: '🎓' },
  { href: '/admin/messages', label: 'Messages', icon: '💬' },
  { href: '/admin/events', label: 'Events', icon: '📅' },
  { href: '/admin/ads', label: 'Ads', icon: '📣' },
  { href: '/admin/marketplace', label: 'Marketplace', icon: '🛍️' },
  { href: '/admin/notifications', label: 'Notifications', icon: '🔔' },
  { href: '/admin/rate-card', label: 'Rate Card', icon: '📋' },
  { href: '/admin/offers', label: 'Offers', icon: '🏷️' },
  { href: '/admin/delivery', label: 'Delivery Files', icon: '📦' },
  { href: '/admin/affiliates', label: 'Affiliates', icon: '🤝' },
  { href: '/admin/coupons', label: 'Coupons', icon: '🎟️' },
  { href: '/admin/customers', label: 'Customers', icon: '🧑‍💼' },
  { href: '/admin/payments', label: 'Payments', icon: '💳' },
  { href: '/admin/reports', label: 'Reports & Expenses', icon: '📈' },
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

const navItem = (href: string) => NAV.find((n) => n.href === href)!;

export const NAV_GROUPS: { label: string; items: { href: string; label: string; icon: string }[] }[] = [
  {
    label: 'Overview',
    items: ['/admin', '/admin/analytics'].map(navItem)
  },
  {
    label: 'Learning',
    items: ['/admin/submissions', '/admin/students', '/admin/certificates'].map(navItem)
  },
  {
    label: 'People',
    items: ['/admin/customers', '/admin/messages'].map(navItem)
  },
  {
    label: 'Business',
    items: ['/admin/events', '/admin/ads', '/admin/marketplace', '/admin/notifications', '/admin/rate-card', '/admin/offers', '/admin/delivery', '/admin/affiliates', '/admin/coupons', '/admin/payments', '/admin/reports'].map(navItem)
  },
  {
    label: 'Content',
    items: ['/admin/blog', '/admin/writers', '/admin/stories', '/admin/projects', '/admin/education', '/admin/certifications'].map(navItem)
  },
  {
    label: 'System',
    items: ['/admin/birthday', '/admin/roles', '/admin/settings'].map(navItem)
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
