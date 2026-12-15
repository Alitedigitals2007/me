import { notFound } from 'next/navigation';
import EventRegisterForm from '@/components/site/EventRegisterForm';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';

export const dynamic = 'force-dynamic';

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [event] = await safeQuery(
    `SELECT id, title, slug, description, cover_image, start_date, start_time, end_date, end_time, location,
            (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id=e.id AND er.status='registered') AS reg_count
     FROM events e
     WHERE slug=$1 AND status='published' LIMIT 1`,
    [slug]
  );

  if (!event) notFound();

  const timeBits = [event.start_time, event.end_time ? `– ${event.end_time}` : ''].filter(Boolean);
  const when = timeBits.length ? `${formatDate(event.start_date)} · ${timeBits.join(' ')}` : formatDate(event.start_date);

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:py-20">
      {event.cover_image ? (
        <div className="group relative mb-6 h-56 overflow-hidden rounded-2xl ring-1 ring-line md:h-80">
          <CinematicImage src={event.cover_image} alt={event.title} parallax eager />
        </div>
      ) : null}
      <div className="rounded-2xl bg-card ring-1 ring-line p-6 md:p-8">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
          {Number(event.reg_count ?? 0)} going
        </span>
        <h1 className="font-display font-extrabold text-2xl md:text-3xl tracking-tight mt-3 mb-5">{event.title}</h1>

        <dl className="mb-6 grid grid-cols-2 gap-3">
          {[
            { icon: '🗓️', label: 'Date', value: formatDate(event.start_date) },
            { icon: '🕐', label: 'Time', value: timeBits.length ? timeBits.join(' ') : 'TBA' },
            { icon: '📍', label: 'Where', value: event.location || 'To be announced' },
            { icon: '🎟️', label: 'Going', value: `${Number(event.reg_count ?? 0)} registered` }
          ].map((t) => (
            <div key={t.label} className="rounded-xl bg-paper p-4 ring-1 ring-line transition-all duration-300 hover:ring-accent/40">
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">
                <span aria-hidden>{t.icon}</span> {t.label}
              </dt>
              <dd className="mt-1 break-words text-sm font-semibold text-ink">{t.value}</dd>
            </div>
          ))}
        </dl>
        <p className="sr-only">{when}</p>
        {event.description && (
          <div className="text-ink-soft mb-6 leading-relaxed whitespace-pre-wrap">{event.description}</div>
        )}
        <EventRegisterForm eventId={event.id} eventTitle={event.title} />
      </div>
      <div className="mt-8">
        <a
          href="/events"
          className="text-xs font-semibold text-accent inline-flex items-center gap-1 hover:underline"
        >
          ← Back to events
        </a>
      </div>
    </div>
  );
}
