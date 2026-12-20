import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import { readSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await readSession();
  if (!user) return redirect('/login');

  const displayName = user.username || user.email || 'Admin';

  return (
    <AdminShell user={{ name: displayName, role: user.role || 'admin' }}>
      {children}
    </AdminShell>
  );
}
