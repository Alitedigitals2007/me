import TimelineManager from '@/components/admin/TimelineManager';
import getPool from '@/lib/db';
import { PageHeader, Panel } from '@/components/app/UiKit';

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

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Education"
        subtitle={
          rows.length
            ? `${rows.length} timeline entr${rows.length === 1 ? 'y' : 'ies'} shown on your public profile.`
            : 'Education timeline entries displayed on your public profile.'
        }
      />

      <Panel
        title="Education entries"
        subtitle={rows.length ? `${rows.length} education record${rows.length === 1 ? '' : 's'}` : 'No entries yet — add your first below.'}
      >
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
      </Panel>
    </div>
  );
}
