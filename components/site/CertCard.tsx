import CinematicImage from './CinematicImage';
import type { CertItem } from '@/lib/types';

/**
 * Scrolletate card — solid light theme only (no glassmorphism).
 * Indigo medallion, ghost index numeral, hover shine + lift.
 */
export default function CertCard({
  cert,
  index = 0
}: {
  cert: Pick<CertItem, 'title' | 'issuer' | 'date' | 'credential_id' | 'image_url'>;
  index?: number;
  /** Accepted for backwards compatibility; card always renders in light theme. */
  tone?: 'dark' | 'light';
}) {
  const initials =
    (cert.title || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '★';

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-card p-6 text-center shadow-card ring-1 ring-line transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift hover:ring-accent/40">
      {/* top accent hairline */}
      <span
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-300 via-accent to-cyan-accent"
        aria-hidden
      />
      {/* ghost index numeral */}
      <span
        className="absolute right-4 top-3 select-none font-display text-5xl font-extrabold leading-none tabular-nums text-accent/10"
        aria-hidden
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="cinematic-shine absolute inset-0" aria-hidden />

      {/* medallion with indigo conic ring */}
      <div className="relative mx-auto mt-2 h-32 w-28">
        <div className="relative mx-auto h-24 w-24 rounded-full bg-[conic-gradient(from_0deg,#a5b4fc,#818cf8,#c4b5fd,#a5b4fc)] p-[2px] animate-medal-glow">
          <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-ink ring-4 ring-accent/30">
            {cert.image_url ? (
              <CinematicImage
                src={cert.image_url}
                alt={cert.title}
                mode="fill"
                className="h-full w-full"
                imgClassName="object-cover"
                kenBurns
                hoverZoom={false}
              />
            ) : (
              <span className="font-display text-2xl font-extrabold text-white">{initials}</span>
            )}
          </div>
        </div>
      </div>

      <h3 className="relative mt-7 font-display text-xl font-extrabold leading-snug text-ink">
        {cert.title}
      </h3>
      <p className="relative mt-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
        {cert.issuer}
      </p>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {cert.date && (
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200">
            {cert.date}
          </span>
        )}
        {cert.credential_id && (
          <span className="rounded-full bg-paper px-3 py-1 font-mono text-[11px] text-muted ring-1 ring-line">
            ID {cert.credential_id}
          </span>
        )}
      </div>
    </article>
  );
}