'use client';

import DashboardShell from './DashboardShell';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

interface AppShellProps {
  children: React.ReactNode;
  navItems?: NavItem[];
  user?: { name: string };
  /** @deprecated normal bar is always shown — kept for call-site compatibility */
  showBottomBar?: boolean;
  /** @deprecated normal bar is always shown — kept for call-site compatibility */
  showTopNav?: boolean;
}

const DEFAULT_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: '🏠' },
  { href: '/academy', label: 'Courses', icon: '📚' },
  { href: '/student/assignments', label: 'My work', icon: '📝' },
  { href: '/certificates', label: 'Certificates', icon: '🏅' }
];

/**
 * Student shell — normal top bar with numbered menu (see DashboardShell).
 * Same on phone and desktop: no bottom phone nav, no hidden sidebar.
 */
export default function AppShell({ children, navItems = DEFAULT_NAV, user }: AppShellProps) {
  return (
    <DashboardShell
      brandTitle="ALITE_"
      brandCaption="Learning portal"
      brandHref="/dashboard"
      userName={user?.name}
      userRole="Student"
      navItems={navItems}
      exactHref="/dashboard"
      viewSite={{ href: '/academy', label: 'View site' }}
      logoutApi="/api/student/logout"
      logoutRedirect="/academy"
    >
      {children}
    </DashboardShell>
  );
}
