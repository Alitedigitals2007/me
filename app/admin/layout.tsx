import { redirect } from 'next/navigation';
import DashboardShell from '@/components/app/DashboardShell';
import { NAV } from '@/components/admin/AdminNav';
import { readSession } from '@/lib/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await readSession();
  if (!user) return redirect('/login');

  const displayName = user.username || user.email || 'Admin';

  return (
    <DashboardShell
      brandTitle="Admin."
      brandCaption="Control center"
      brandHref="/admin"
      userName={displayName}
      userRole={user.role || 'admin'}
      navItems={NAV}
      exactHref="/admin"
      viewSite={{ href: '/', label: '🌍 View site' }}
      logoutApi="/api/admin/logout"
      logoutRedirect="/login"
    >
      {children}
    </DashboardShell>
  );
}
