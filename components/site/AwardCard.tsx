import CinematicImage from './CinematicImage';
import type { CertItem } from '@/lib/types';

/**
 * Trophy card for the Award Wall (dark) and About/certifications (light).
 * Gold medallion with ribbon tails, ghost index numeral, hover shine + lift.
 */
export default function AwardCard({
  award,
  index = 0,
  tone = 'dark'
}: {
  award: Pick<CertItem, 'title' | 'issuer' | 'date' | 'credential_id' | 'image_url'>;
  index?: number;
  tone?: 'dark' | 'light';
}) {
  const dark = tone === 'dark';

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl p-6 text-center shadow-lift transition-all duration-500 hover:-translate-y-2 ${
        dark
          ? 'bg-gradient-to-b from-white/[0.09] to-white/[0.03] ring-1 ring-amber-300/25 backdrop-blur hover:shadow-[0_24px_60px_rgba(245,158,11,0.25)] hover:ring-amber-300/60'
          : 'bg-gradient-to-b from-amber-50 to-card ring-1 ring-amber-300/40 hover:shadow-lift hover:ring-amber-400/70'
      }`}
    >
      {/* top accent hairline */}
      <span
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-200 via-amber-500 to-yellow-600 ${dark ? 'opacity-80' : 'opacity-70'}`}
        aria-hidden
      />
      {/* ghost index numeral */}
      <span
        className={`absolute right-4 top-3 select-none font-display text-5xl font-extrabold leading-none tabular-nums ${dark ? 'text-amber-300/10' : 'text-amber-500/10'}`}
        aria-hidden
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="cinematic-shine absolute inset-0" aria-hidden />

      {/* medallion with gold conic ring + ribbon tails */}
      <div className="relative mx-auto mt-2 h-32 w-28">
        <div className="relative mx-auto h-24 w-24 rounded-full bg-[conic-gradient(from_0deg,#fde68a,#f59e0b,#fbbf24,#fde68a)] p-[2px] animate-medal-glow">
          <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-ink ring-4 ring-amber-400/40">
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

      <h3 className={`relative mt-7 font-display text-xl font-extrabold leading-snug ${dark ? 'text-white' : 'text-ink'}`}>
        {award.title}
      </h3>
      <p className={`relative mt-1.5 text-[11px] font-bold uppercase tracking-[0.2em] ${dark ? 'text-amber-200/80' : 'text-amber-700'}`}>
        {award.issuer}
      </p>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {award.date && (
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              dark ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30' : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300/50'
            }`}
          >
            {award.date}
          </span>
        )}
        {award.credential_id && (
          <span
            className={`rounded-full px-3 py-1 font-mono text-[11px] ${
              dark ? 'bg-white/10 text-white/70 ring-1 ring-white/15' : 'bg-paper text-muted ring-1 ring-line'
            }`}
          >
            ID {award.credential_id}
          </span>
        )}
      </div>
    </article>
  );
}
