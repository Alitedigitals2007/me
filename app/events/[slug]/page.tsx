import { notFound } from 'next/navigation';
import EventRegisterForm from '@/components/site/EventRegisterForm';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';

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
        <img
          src={event.cover_image}
          alt={event.title}
          className="w-full h-56 md:h-80 rounded-2xl object-cover ring-1 ring-line mb-6"
        />
      ) : null}
      <div className="rounded-2xl bg-card ring-1 ring-line p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
            {Number(event.reg_count ?? 0)} going
          </span>
          <span className="text-xs text-muted">{when}</span>
        </div>
        <h1 className="font-display font-extrabold text-2xl md:text-3xl tracking-tight mb-2">{event.title}</h1>
        {event.location && (
          <p className="text-sm text-muted mb-6">
            <span className="font-semibold">📍</span> {event.location}
          </p>
        )}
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
