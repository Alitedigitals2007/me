import TimelineManager from '@/components/admin/TimelineManager';
import getPool from '@/lib/db';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Education · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EducationPage() {
  const rows = await safeQuery('SELECT * FROM education ORDER BY order_index ASC');

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Education" subtitle="Education timeline entries displayed on your public profile." />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Education entries" subtitle={rows.length ? `${rows.length} education record${rows.length === 1 ? '' : 's'}` : 'No entries yet — add your first below.'} />
        <TimelineManager
          table="education"
          title="Education"
          fields={[
            { name: 'institution', label: 'Institution', required: true },
            { name: 'program', label: 'Program' },
            { name: 'start_date', label: 'Start (e.g. 2023)' },
            { name: 'end_date', label: 'End (e.g. 2027)' },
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
