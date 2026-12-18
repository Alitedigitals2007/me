import CinematicImage from './CinematicImage';
import type { CertItem } from '@/lib/types';

/**
 * Seal card for certifications — indigo medallion (image or monogram),
 * ghost index numeral, hover shine + lift.
 */
export default function CertCard({
  cert,
  index = 0,
  tone = 'dark'
}: {
  cert: Pick<CertItem, 'title' | 'issuer' | 'date' | 'credential_id' | 'image_url'>;
  index?: number;
  tone?: 'dark' | 'light';
}) {
  const dark = tone === 'dark';
  const initials =
    (cert.title || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '★';

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl p-6 text-center shadow-lift transition-all duration-500 hover:-translate-y-2 ${
        dark
          ? 'bg-gradient-to-b from-white/[0.09] to-white/[0.03] ring-1 ring-accent/30 backdrop-blur hover:shadow-[0_24px_60px_rgba(79,70,229,0.25)] hover:ring-accent/60'
          : 'bg-gradient-to-b from-cyan-accent/5 to-card ring-1 ring-cyan-accent/40 hover:shadow-lift hover:ring-cyan-accent/70''
      }`}
    >
      {/* top accent hairline */}
      <span
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-300 via-accent to-cyan-accent ${dark ? 'opacity-80' : 'opacity-70'}`}
        aria-hidden
      />
      {/* ghost index numeral */}
      <span
        className={`absolute right-4 top-3 select-none font-display text-5xl font-extrabold leading-none tabular-nums ${dark ? 'text-accent/10' : 'text-accent/10'}`}
        aria-hidden
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="cinematic-shine absolute inset-0" aria-hidden />

      {/* medallion with indigo conic ring */}
      <div className="relative mx-auto mt-2 h-32 w-28">
        <div className="relative mx-auto h-24 w-24 rounded-full bg-[conic-gradient(from_0deg,#a5b4fc,#818cf8,#c4b5fd,#a5b4fc)] p-[2px] animate-medal-glow">
          <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-ink ring-4 ring-accent/40">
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

      <h3 className={`relative mt-7 font-display text-xl font-extrabold leading-snug ${dark ? 'text-white' : 'text-ink'}`}>
        {cert.title}
      </h3>
      <p className={`relative mt-1.5 text-[11px] font-bold uppercase tracking-[0.2em] ${dark ? 'text-accent-2/80' : 'text-accent'}`}>
        {cert.issuer}
      </p>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {cert.date && (
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              dark ? 'bg-accent/15 text-accent-2 ring-1 ring-accent/30' : 'bg-accent/10 text-accent ring-1 ring-accent/40'
            }`}
          >
            {cert.date}
          </span>
        )}
        {cert.credential_id && (
          <span
            className={`rounded-full px-3 py-1 font-mono text-[11px] ${
              dark ? 'bg-white/10 text-white/70 ring-1 ring-white/15' : 'bg-paper text-muted ring-1 ring-line'
            }`}
          >
            ID {cert.credential_id}
          </span>
        )}
      </div>
    </article>
  );
}
