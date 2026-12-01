import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import ActionButton from '@/components/admin/ActionButton';
import EventForm from '@/components/admin/EventForm';
import { PageHeader, Panel, StatCard, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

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
    SELECT e.id, e.title, e.slug, e.cover_image, e.start_date, e.start_time, e.end_date, e.end_time,
           e.location, e.status, e.is_featured,
           (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id=e.id AND er.status='registered') AS reg_count
    FROM events e
    ORDER BY e.start_date ASC, e.start_time ASC, e.id DESC
  `);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const published = events.filter((e) => e.status === 'published').length;
  const upcoming = events.filter((e) => e.status === 'published' && new Date(e.start_date) >= today).length;
  const totalRegs = events.reduce((acc, e) => acc + Number(e.reg_count ?? 0), 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Events"
        subtitle={`${events.length} event${events.length === 1 ? '' : 's'} scheduled · ${totalRegs} registration${totalRegs === 1 ? '' : 's'} so far.`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Events" value={events.length} icon="🎪" hint="All scheduled events" />
        <StatCard label="Published" value={published} icon="🌍" hint="Visible on the site" />
        <StatCard label="Upcoming" value={upcoming} icon="📅" hint="Published with future dates" />
        <StatCard label="Registrations" value={totalRegs} icon="🎟️" hint="Across all events" />
      </div>

      <Panel>
        <EventForm initial={initial} />
      </Panel>

      <Panel
        title="All events"
        subtitle={events.length ? `${events.length} event${events.length === 1 ? '' : 's'} scheduled` : 'No events yet'}
      >
        {events.length === 0 ? (
          <EmptyState icon="🎪" title="No events yet" hint="Add your first event with the form above." />
        ) : (
          <TableCard minWidth="960px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Event</th>
              <th className={`text-left ${ui.cell}`}>Date & time</th>
              <th className={`text-left ${ui.cell}`}>Location</th>
              <th className={`text-center ${ui.cell}`}>Registered</th>
              <th className={`text-center ${ui.cell}`}>Status</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {events.map((e) => (
              <tr key={e.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="flex items-center gap-3">
                    {e.cover_image ? (
                      <img
                        src={e.cover_image}
                        alt=""
                        className="w-16 h-12 rounded-lg object-cover ring-1 ring-line bg-paper shrink-0"
                      />
                    ) : (
                      <span className="w-16 h-12 rounded-lg bg-paper ring-1 ring-line grid place-items-center text-[10px] text-muted shrink-0">
                        No art
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{e.title}</div>
                      {e.description && <p className="text-[12px] text-muted line-clamp-1">{e.description}</p>}
                      <a
                        href={`/events/${e.slug}`}
                        className="text-xs text-accent hover:underline mt-1 inline-block"
                        target="_blank"
                        rel="noopener"
                      >
                        View on site →
                      </a>
                    </div>
                  </div>
                </td>
                <td className={ui.cell}>
                  <div className="font-semibold">{formatDate(e.start_date)}</div>
                  <div className="text-xs text-muted">
                    {e.start_time ? e.start_time : '—'}{e.end_time ? ` – ${e.end_time}` : ''}
                  </div>
                </td>
                <td className={`${ui.cell} text-sm`}>{e.location || '—'}</td>
                <td className={`${ui.cell} text-center font-semibold tabular-nums`}>
                  {Number(e.reg_count ?? 0)}
                </td>
                <td className={`${ui.cell} text-center`}>
                  <Badge tone={e.status === 'published' ? 'success' : 'neutral'}>
                    {e.status}
                  </Badge>
                </td>
                <td className={ui.cell}>
                  <div className="flex gap-2 justify-end">
                    <a href={`/admin/events/${e.id}`} className={ui.iconBtn}>
                      View
                    </a>
                    <a href={`/admin/events?edit=${e.id}`} className={ui.iconBtn}>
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
            ))}
          </TableCard>
        )}
      </Panel>
    </div>
  );
}
