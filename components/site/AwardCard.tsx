import CinematicImage from './CinematicImage';
import type { CertItem } from '@/lib/types';

/**
 * Trophy card — solid light theme only (no glassmorphism).
 * Gold medallion with ribbon tails, ghost index numeral, hover shine + lift.
 */
export default function AwardCard({
  award,
  index = 0
}: {
  award: Pick<CertItem, 'title' | 'issuer' | 'date' | 'credential_id' | 'image_url'>;
  index?: number;
  /** Accepted for backwards compatibility; card always renders in light theme. */
  tone?: 'dark' | 'light';
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-card p-6 text-center shadow-card ring-1 ring-amber-200 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift hover:ring-amber-400">
      {/* top accent hairline */}
      <span
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-200 via-amber-500 to-yellow-600"
        aria-hidden
      />
      {/* ghost index numeral */}
      <span
        className="absolute right-4 top-3 select-none font-display text-5xl font-extrabold leading-none tabular-nums text-amber-500/10"
        aria-hidden
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="cinematic-shine absolute inset-0" aria-hidden />

      {/* medallion with gold conic ring + ribbon tails */}
      <div className="relative mx-auto mt-2 h-32 w-28">
        <div className="relative mx-auto h-24 w-24 rounded-full bg-[conic-gradient(from_0deg,#fde68a,#f59e0b,#fbbf24,#fde68a)] p-[2px] animate-medal-glow">
          <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-amber-50 ring-4 ring-amber-300/50">
            {award.image_url ? (
              <CinematicImage
                src={award.image_url}
                alt={award.title}
                mode="fill"
                className="h-full w-full"
                imgClassName="object-cover"
                kenBurns
                hoverZoom={false}
              />
            ) : (
              <span className="animate-floaty text-4xl" aria-hidden>
                🏆
              </span>
            )}
          </div>
        </div>
        {/* ribbon tails swaying under the medallion */}
        <span className="ribbon-l absolute top-24 bottom-0 left-[15%] h-7 w-3 rounded-sm bg-gradient-to-b from-amber-500 to-amber-700" aria-hidden />
        <span className="ribbon-r absolute top-24 bottom-0 right-[15%] h-7 w-3 rounded-sm bg-gradient-to-b from-amber-500 to-amber-700" aria-hidden />
      </div>

      <h3 className="relative mt-7 font-display text-xl font-extrabold leading-snug text-ink">
        {award.title}
      </h3>
      <p className="relative mt-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">
        {award.issuer}
      </p>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {award.date && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
            {award.date}
          </span>
        )}
        {award.credential_id && (
          <span className="rounded-full bg-paper px-3 py-1 font-mono text-[11px] text-muted ring-1 ring-line">
            ID {award.credential_id}
          </span>
        )}
      </div>
    </article>
  );
}