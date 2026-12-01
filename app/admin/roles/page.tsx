import TimelineManager from '@/components/admin/TimelineManager';
import getPool from '@/lib/db';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Roles · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function RolesPage() {
  const rows = await safeQuery('SELECT * FROM roles ORDER BY order_index ASC');

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Leadership & roles" subtitle="Your leadership positions and roles displayed on your public profile." />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Roles timeline" subtitle={rows.length ? `${rows.length} role${rows.length === 1 ? '' : 's'} recorded` : 'No roles yet — add your first below.'} />
        <TimelineManager
          table="roles"
          title="Leadership & roles"
          fields={[
            { name: 'title', label: 'Role title', required: true },
            { name: 'org', label: 'Organization' },
            { name: 'start_date', label: 'Start (e.g. 2024)' },
            { name: 'end_date', label: 'End' },
            { name: 'description', label: 'Details', type: 'textarea' }
          ]}
          items={rows}
        />
      </div>
    </div>
  );

  const adminNavItems = [
    { href: '/admin', label: 'Dashboard', icon: '🏠' },
    { href: '/admin/academy', label: 'Academy', icon: '📚' },
    { href: '/admin/students', label: 'Students', icon: '🎓' },
    { href: '/admin/submissions', label: 'Submissions', icon: '📝' }
  ];

  return <AppShell navItems={adminNavItems}>{content}</AppShell>;
}
