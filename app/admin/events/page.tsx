import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import ActionButton from '@/components/admin/ActionButton';
import EventForm from '@/components/admin/EventForm';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Events · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const admin = await getAdmin();
  if (!admin) return redirect('/login');

  const params = await searchParams;
  const editId = params.edit ? String(params.edit) : '';
  let initial: any = null;
  if (editId) {
    const [row] = await safeQuery(
      `SELECT id, title, slug, description, cover_image, start_date, start_time,
              end_date, end_time, location, is_featured, status FROM events WHERE id=$1 LIMIT 1`,
      [editId]
    );
    initial = row ?? null;
  }

  const events = await safeQuery(`
    SELECT e.id, e.title, e.slug, e.start_date, e.start_time, e.end_date, e.end_time,
           e.location, e.status, e.is_featured,
           (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id=e.id AND er.status='registered') AS reg_count
    FROM events e
    ORDER BY e.start_date ASC, e.start_time ASC, e.id DESC
  `);

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Events" subtitle="Create and manage upcoming events." />
      <EventForm initial={initial} />

      <div className="mt-8 rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="All events" subtitle={events.length ? `${events.length} event${events.length === 1 ? '' : 's'} scheduled` : 'No events yet'} />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          <table className="w-full text-left border-b border-line">
            <thead>
              <tr className="bg-ink/5">
                <th className="px-5 py-3 text-xs font-semibold text-muted">Event</th>
                <th className="px-5 py-3 text-xs font-semibold text-muted">Date & time</th>
                <th className="px-5 py-3 text-xs font-semibold text-muted">Location</th>
                <th className="px-5 py-3 text-xs font-semibold text-muted text-center">Registered</th>
                <th className="px-5 py-3 text-xs font-semibold text-muted text-center">Status</th>
                <th className="px-5 py-3 text-xs font-semibold text-muted text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.length ? (
                events.map((e) => (
                  <tr key={e.id} className="hover:bg-ink/3 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-sm">{e.title}</div>
                      {e.description && <p className="text-[12px] text-muted line-clamp-1">{e.description}</p>}
                      <a
                        href={`/events/${e.slug}`}
                        className="text-xs text-accent hover:underline mt-1 inline-block"
                        target="_blank"
                        rel="noopener"
                      >
                        View on site →
                      </a>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <div className="font-semibold">{formatDate(e.start_date)}</div>
                      <div className="text-xs text-muted">
                        {e.start_time ? e.start_time : '—'}{e.end_time ? ` – ${e.end_time}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm">{e.location || '—'}</td>
                    <td className="px-5 py-4 text-sm text-center font-semibold">
                      {Number(e.reg_count ?? 0)}
                    </td>
                    <td className="px-5 py-4 text-sm text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          e.status === 'published' ? 'bg-success/10 text-success border border-success/20' : 'bg-muted/50 text-muted border border-muted/30'
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-center">
                      <div className="flex gap-2 justify-center">
                        <a
                          href={`/admin/events/${e.id}`}
                          className="text-xs text-accent hover:underline px-2 py-1.5 rounded hover:bg-ink/5"
                        >
                          View
                        </a>
                        <a
                          href={`/admin/events?edit=${e.id}`}
                          className="text-xs text-accent hover:underline px-2 py-1.5 rounded hover:bg-ink/5"
                        >
                          Edit
                        </a>
                        {e.status === 'published' ? (
                          <ActionButton
                            url={`/api/admin/events/unpublish/${e.id}`}
                            label="Unpublish"
                            tone="normal"
                          />
                        ) : (
                          <ActionButton url={`/api/admin/events/publish/${e.id}`} label="Publish" tone="success" />
                        )}
                        <ActionButton
                          url={`/api/admin/events/delete/${e.id}`}
                          label="Delete"
                          tone="danger"
                          confirmText="Delete this event and its registrations?"
                        />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-sm text-muted text-center">
                    No events yet. Add your first event below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
