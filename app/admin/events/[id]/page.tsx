import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDate, formatDateTime } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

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

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Event details" subtitle={`"${event.title}" · ${when}`} />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
            <SectionHeader title="Event info" subtitle="Core details about this event" />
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
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    event.status === 'published' ? 'bg-success/10 text-success border border-success/20' : 'bg-muted/50 text-muted border border-muted/30'
                  }`}>
                    {event.status}
                  </span>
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
          </div>

          <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
            <SectionHeader title="Registrations" subtitle={`${registrations.length} registration${registrations.length === 1 ? '' : 's'}`} />
            <a
              href={`/events/${event.slug}`}
              target="_blank"
              rel="noopener"
              className="text-xs text-accent font-semibold hover:underline mb-3 inline-block"
            >
              View on site →
            </a>

            {registrations.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-ink/5">
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Name</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Email</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">WhatsApp</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Registered</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Attended</th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted">Reminder sent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {registrations.map((r) => (
                      <tr key={r.id} className="hover:bg-ink/3 transition-colors">
                        <td className="px-4 py-3 font-semibold">{r.name}</td>
                        <td className="px-4 py-3">{r.email}</td>
                        <td className="px-4 py-3">{r.whatsapp || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            r.status === 'registered' ? 'bg-accent/10 text-accent border border-accent/20' :
                            r.status === 'attended' ? 'bg-success/10 text-success border border-success/20' :
                            'bg-muted/50 text-muted border border-muted/30'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted">{formatDateTime(r.registered_at)}</td>
                        <td className="px-4 py-3 text-muted">{r.attended_at ? formatDateTime(r.attended_at) : '—'}</td>
                        <td className="px-4 py-3 text-center">
                          {r.reminder_sent ? (
                            <span className="text-success text-xs font-semibold">✓</span>
                          ) : (
                            <span className="text-muted text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl bg-paper ring-1 ring-line p-8 text-center">
                <p className="text-muted text-center py-8">No registrations yet.</p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
            <SectionHeader title="Actions" subtitle="Manage this event" />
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
              <form action={`/api/admin/events/delete/${event.id}`} method="POST" onSubmit={(e) => { if (!confirm('Delete this event and ALL its registrations?')) e.preventDefault(); }}>
                <button
                  type="submit"
                  className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold bg-danger/10 text-danger ring-1 ring-danger/30 hover:bg-danger/15 transition-all"
                >
                  Delete event
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
            <SectionHeader title="Public link" subtitle="Share this link for registrations" />
            <p className="text-sm text-muted mb-2">Share this link for registrations:</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={`/events/${event.slug}`}
                readOnly
                className="flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-sm font-mono text-xs"
              />
              <button
                onClick={() => navigator.clipboard.writeText(`/events/${event.slug}`)}
                className="rounded-xl px-4 py-2 text-sm font-semibold bg-accent text-white hover:bg-accent/90"
              >
                Copy
              </button>
            </div>
          </div>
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
