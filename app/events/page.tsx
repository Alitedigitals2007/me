import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import { SectionHead } from '@/components/site/Cards';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';

export const metadata: Metadata = { title: 'Events' };
export const dynamic = 'force-dynamic';

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EventsPage() {
  const events = await safeQuery(`
    SELECT id, title, slug, description, cover_image, start_date, start_time, end_date, end_time, location,
           (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id=e.id AND er.status='registered') AS reg_count
    FROM events e
    WHERE status='published' AND start_date >= CURRENT_DATE
    ORDER BY start_date ASC, start_time ASC, id DESC
  `);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-cyan-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <SectionHead
            asPage
            className="mb-0 relative"
            title="Upcoming events"
            sub="Join us. Register to reserve your spot and get a reminder on the day."
          />
        </div>
      </Reveal>

      {events.length > 0 ? (
        <Reveal className="mt-10">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((e) => {
              const when = `${formatDate(e.start_date)}${e.start_time ? ` · ${e.start_time}` : ''}`;
              const d = e.start_date ? new Date(e.start_date) : null;
              const dayNum = d && !Number.isNaN(d.getTime()) ? String(d.getDate()) : '—';
              const mon = d && !Number.isNaN(d.getTime()) ? d.toLocaleString('en-GB', { month: 'short' }) : '';
              return (
                <Link
                  key={e.id}
                  href={`/events/${e.slug}`}
                  className="group block rounded-2xl bg-card ring-1 ring-line overflow-hidden hover:shadow-lift hover:-translate-y-1 transition-all"
                >
                  <div className="h-40 overflow-hidden bg-ink/10">
                    <CinematicImage
                      src={e.cover_image}
                      alt={e.title}
                      fallback={<span className="text-accent font-bold">📅</span>}
                    />
                  </div>
                  <div className="flex gap-4 p-5">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-ink text-white shadow-card transition-colors duration-300 group-hover:bg-accent" aria-hidden>
                      <span className="font-display text-xl font-extrabold leading-none">{dayNum}</span>
                      <span className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-white/70">{mon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
                          {Number(e.reg_count ?? 0)} going
                        </span>
                        <span className="text-xs text-muted">{when}</span>
                      </div>
                      <h3 className="font-display font-bold text-lg leading-snug group-hover:text-accent transition-colors">{e.title}</h3>
                      {e.location && (
                        <p className="text-xs text-muted mt-1">📍 {e.location}</p>
                      )}
                      {e.description && (
                        <p className="text-sm text-ink-soft mt-2 line-clamp-2">{e.description}</p>
                      )}
                      <span className="mt-3 inline-block text-xs font-semibold text-accent transition-all duration-300 group-hover:gap-2">View details &amp; register →</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </Reveal>
      ) : (
        <p className="mt-10 text-muted rounded-2xl bg-card ring-1 ring-line p-12 text-center">
          No upcoming events right now. Check back soon.
        </p>
      )}
    </div>
  );
}
