import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDate, formatDateTime } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import ActionButton from '@/components/admin/ActionButton';
import CopyButton from '@/components/admin/CopyButton';
import { PageHeader, Panel, StatCard, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

export const dynamic = 'force-dynamic';

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return redirect('/login');

  const { id } = await params;
  const [event] = await safeQuery(
    `SELECT id, title, slug, description, cover_image, start_date, start_time, end_date, end_time,
            location, is_featured, status, created_at, updated_at
     FROM events WHERE id=$1 LIMIT 1`,
    [id]
  );

  if (!event) notFound();

  const registrations = await safeQuery(
    `SELECT id, name, email, whatsapp, status, registered_at, attended_at, reminder_sent
     FROM event_registrations WHERE event_id=$1 ORDER BY registered_at ASC`,
    [id]
  );

  const timeBits = [event.start_time, event.end_time ? `– ${event.end_time}` : ''].filter(Boolean);
  const when = timeBits.length ? `${formatDate(event.start_date)} · ${timeBits.join(' ')}` : formatDate(event.start_date);

  const attended = registrations.filter((r) => r.attended_at).length;
  const reminders = registrations.filter((r) => r.reminder_sent).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Event details"
        subtitle={`"${event.title}" · ${when}`}
        actions={
          <a href={`/events/${event.slug}`} target="_blank" rel="noopener" className={ui.btnSoft}>
            View on site ↗
          </a>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Registrations" value={registrations.length} icon="🎟️" hint="Total sign-ups" />
        <StatCard label="Attended" value={attended} icon="✅" hint="Checked in" />
        <StatCard label="Reminders sent" value={reminders} icon="📨" hint="Notified registrants" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Panel title="Event info" subtitle="Core details about this event">
            <dl className="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted">Title</dt>
                <dd className="font-display font-bold">{event.title}</dd>
              </div>
              <div>
                <dt className="text-muted">Slug</dt>
                <dd className="font-mono text-xs">{event.slug}</dd>
              </div>
              <div>
                <dt className="text-muted">Date & time</dt>
                <dd>{when}</dd>
              </div>
              <div>
                <dt className="text-muted">Location</dt>
                <dd>{event.location || '—'}</dd>
              </div>
              <div>
                <dt className="text-muted">Status</dt>
                <dd>
                  <Badge tone={event.status === 'published' ? 'success' : 'neutral'}>
                    {event.status}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-muted">Featured</dt>
                <dd>{event.is_featured ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt className="text-muted">Created</dt>
                <dd>{formatDateTime(event.created_at)}</dd>
              </div>
              <div>
                <dt className="text-muted">Updated</dt>
                <dd>{formatDateTime(event.updated_at)}</dd>
              </div>
            </dl>

            {event.description && (
              <div className="mt-6 pt-6 border-t border-line">
                <dt className="text-muted text-sm">Description</dt>
                <dd className="mt-2 text-ink-soft whitespace-pre-wrap">{event.description}</dd>
              </div>
            )}

            {event.cover_image && (
              <div className="mt-6 pt-6 border-t border-line">
                <dt className="text-muted text-sm">Cover image</dt>
                <dd className="mt-2">
                  <img src={event.cover_image} alt={event.title} className="max-w-xs rounded-lg border border-line" />
                </dd>
              </div>
            )}
          </Panel>

          <Panel title="Registrations" subtitle={`${registrations.length} registration${registrations.length === 1 ? '' : 's'}`}>
            {registrations.length ? (
              <TableCard minWidth="920px" head={
                <tr>
                  <th className={`text-left ${ui.cell}`}>Name</th>
                  <th className={`text-left ${ui.cell}`}>Email</th>
                  <th className={`text-left ${ui.cell}`}>WhatsApp</th>
                  <th className={`text-left ${ui.cell}`}>Status</th>
                  <th className={`text-left ${ui.cell}`}>Registered</th>
                  <th className={`text-left ${ui.cell}`}>Attended</th>
                  <th className={`text-center ${ui.cell}`}>Reminder sent</th>
                </tr>
              }>
                {registrations.map((r) => (
                  <tr key={r.id} className={ui.rowHover}>
                    <td className={`${ui.cell} font-semibold`}>{r.name}</td>
                    <td className={`${ui.cell} text-muted`}>{r.email}</td>
                    <td className={`${ui.cell} text-muted`}>{r.whatsapp || '—'}</td>
                    <td className={ui.cell}>
                      <Badge tone={r.status === 'registered' ? 'accent' : r.status === 'attended' ? 'success' : 'neutral'}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className={`${ui.cell} text-xs text-muted`}>{formatDateTime(r.registered_at)}</td>
                    <td className={`${ui.cell} text-xs text-muted`}>{r.attended_at ? formatDateTime(r.attended_at) : '—'}</td>
                    <td className={`${ui.cell} text-center`}>
                      {r.reminder_sent ? (
                        <span className="text-success text-xs font-semibold">✓</span>
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : (
              <EmptyState icon="🎟️" title="No registrations yet" hint="Sign-ups will appear here as people register." />
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Actions" subtitle="Manage this event">
            <div className="space-y-2">
              <a
                href={`/admin/events?edit=${event.id}`}
                className="block rounded-xl px-4 py-2.5 text-sm font-semibold border border-line bg-paper hover:bg-ink/5 transition-all text-center"
              >
                Edit event
              </a>
              {event.status === 'published' ? (
                <form action={`/api/admin/events/unpublish/${event.id}`} method="POST">
                  <button
                    type="submit"
                    className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold border border-line bg-paper hover:bg-ink/5 transition-all"
                  >
                    Unpublish
                  </button>
                </form>
              ) : (
                <form action={`/api/admin/events/publish/${event.id}`} method="POST">
                  <button
                    type="submit"
                    className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold bg-success/10 text-success ring-1 ring-success/30 hover:bg-success/15 transition-all"
                  >
                    Publish
                  </button>
                </form>
              )}
              <ActionButton
                url={`/api/admin/events/delete/${event.id}`}
                label="Delete event"
                tone="danger"
                confirmText="Delete this event and ALL its registrations?"
                block
              />
            </div>
          </Panel>

          <Panel title="Public link" subtitle="Share this link for registrations">
            <div className="flex gap-2">
              <input
                type="text"
                value={`/events/${event.slug}`}
                readOnly
                className="flex-1 min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-sm font-mono text-xs"
              />
              <CopyButton
                value={`/events/${event.slug}`}
                label="Copy"
                className="rounded-xl px-4 py-2 text-sm font-semibold bg-accent text-white hover:bg-accent/90"
              />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
