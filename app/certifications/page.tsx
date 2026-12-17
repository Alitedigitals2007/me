import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/site/PageShell';
import CertCard from '@/components/site/CertCard';
import AwardCard from '@/components/site/AwardCard';
import StatCount from '@/components/site/StatCount';
import Reveal from '@/components/site/Reveal';
import { getCerts } from '@/lib/certs';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Certifications & Awards' };

export const dynamic = 'force-dynamic';

export default async function CertificationsPage() {
  const [certs, settings] = await Promise.all([getCerts(), getSettings()]);

  const certifications = certs.filter((c) => c.type === 'certification');
  const awards = certs.filter((c) => c.type === 'award');
  const total = certifications.length + awards.length;

  return (
    <PageShell settings={settings} title="Certifications & Awards">
      <section className="relative">
        {/* ghost word behind the heading */}
        <span
          aria-hidden
          className="pointer-events-none absolute -top-4 right-0 select-none whitespace-nowrap font-display text-[16vw] font-extrabold uppercase leading-none text-white/[0.04]"
        >
          CERTIFIED
        </span>

        <Reveal>
          <p className="text-xs font-black uppercase tracking-[0.35em] text-accent">Certifications &amp; Awards</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,7vw,4.5rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
            Verified. Awarded.<br />
            <span className="text-gradient">Recognized.</span>
          </h1>
          <p className="mt-5 max-w-xl leading-relaxed text-white/65">
            Every credential and honour on ALITE — verified, mounted, and ready to show.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 backdrop-blur">
              <StatCount value={total} /> total
            </span>
            <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 backdrop-blur">
              {certifications.length} certifications
            </span>
            <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 backdrop-blur">
              {awards.length} awards
            </span>
          </div>
        </Reveal>
      </section>

      {total > 0 && (
        <>
          {/* Certifications */}
          {certifications.length > 0 && (
            <section className="mt-16">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">Certifications</h2>
                  <p className="mt-1 text-sm text-white/60">
                    {certifications.length} credential{certifications.length === 1 ? '' : 's'} verified
                  </p>
                </div>
                <Link
                  href="/awards"
                  className="inline-flex items-center gap-2 rounded-full p-2.5 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
                >
                  🏆 Award Wall →
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {certifications.map((c, i) => (
                  <Reveal key={c.id} delay={(i % 3) * 0.1} scale={0.97} className="h-full">
                    <CertCard cert={c} index={i} tone="dark" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          {/* Awards */}
          {awards.length > 0 && (
            <section className="mt-16">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">Awards</h2>
                  <p className="mt-1 text-sm text-white/60">Honours earned, mounted properly.</p>
                </div>
                <Link
                  href="/awards"
                  className="inline-flex items-center gap-2 rounded-full p-2.5 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
                >
                  🏆 Full Award Wall →
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {awards.map((c, i) => (
                  <Reveal key={c.id} delay={(i % 3) * 0.1} scale={0.97} className="h-full">
                    <AwardCard award={c} index={i} tone="dark" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          {/* marquee ribbon of all titles */}
          <div className="relative mt-16 overflow-hidden border-y border-white/10 py-3.5" aria-label="All titles">
            <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap">
              {[...certifications, ...awards, ...certifications, ...awards].map((c, i) => (
                <span key={i} className="inline-flex items-center gap-8 text-xs font-bold uppercase tracking-[0.2em] text-white/55">
                  {c.title}
                  <span className="text-gradient">◆</span>
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      {/* empty state */}
      {total === 0 && (
        <Reveal className="mt-16">
          <div className="relative mx-auto max-w-lg overflow-hidden rounded-[2rem] bg-white/[0.06] p-10 text-center ring-1 ring-accent/30 backdrop-blur">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-300 via-accent to-cyan-accent" aria-hidden />
            <p className="animate-floaty text-6xl" aria-hidden>🎓</p>
            <h2 className="mt-5 font-display text-2xl font-extrabold uppercase">Nothing mounted yet</h2>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/60">
              Add certifications and awards from the admin — they&apos;ll mount here instantly.
            </p>
          </div>
        </Reveal>
      )}
    </PageShell>
  );
}
