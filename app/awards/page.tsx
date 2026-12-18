import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import AwardCard from '@/components/site/AwardCard';
import StatCount from '@/components/site/StatCount';
import { getCerts } from '@/lib/certs';

export const metadata: Metadata = { title: 'Award Wall' };
export const dynamic = 'force-dynamic';

export default async function AwardsPage() {
  const awards = (await getCerts().catch(() => [])).filter((c) => c.type === 'award');
  const issuers = new Set(awards.map((a) => a.issuer).filter(Boolean)).size;

  return (
    <div className="relative -mt-16 overflow-x-clip bg-paper text-ink">
      

      {/* floating trophy ornaments drifting through the hero */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <span className="absolute left-[7%] top-[34%] animate-floaty text-6xl opacity-15">🏆</span>
        <span className="absolute right-[9%] top-[28%] animate-floaty text-5xl opacity-15 [animation-delay:1.2s]">🏆</span>
        <span className="absolute left-[14%] top-[58%] animate-floaty text-4xl opacity-15 [animation-delay:0.6s]">🏆</span>
        <span className="absolute right-[16%] top-[62%] animate-floaty text-4xl opacity-15 [animation-delay:1.8s]">🏆</span>
      </div>

      <div className="relative mx-auto max-w-6xl px-5 pb-24 pt-32 md:pt-40">
        {/* ── Hero ─────────────────────────────────────────────── */}
        <Reveal className="text-center">
          <p className="text-xs font-black uppercase tracking-[0.35em] text-amber-600">Hall of fame</p>
          <h1 className="mt-4 font-display text-[clamp(2.6rem,8vw,4.8rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
            The Award <span className="text-amber-600">Wall</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl leading-relaxed text-ink-soft">
            Recognition earned along the way — every honour, in one place. From “Most Active Fresher” to
            everything after it.
          </p>
          <span className="rule-sweep mx-auto mt-8 block h-1 w-56 rounded-full bg-gradient-to-r from-amber-300 via-amber-500 to-yellow-600" aria-hidden />
          {awards.length > 0 && (
            <dl className="mx-auto mt-10 grid max-w-lg grid-cols-2 gap-3">
              <div className="rounded-2xl bg-card px-5 py-4 ring-1 ring-line">
                <dd className="font-display text-3xl font-extrabold tabular-nums text-amber-600">
                  <StatCount value={awards.length} />
                </dd>
                <dt className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Awards earned</dt>
              </div>
              <div className="rounded-2xl bg-card px-5 py-4 ring-1 ring-line">
                <dd className="font-display text-3xl font-extrabold tabular-nums text-amber-600">
                  <StatCount value={issuers} />
                </dd>
                <dt className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Institutions</dt>
              </div>
            </dl>
          )}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/certifications"
              className="rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 px-6 py-3 text-sm font-bold text-ink shadow-[0_5px_15px_rgba(245,158,11,0.2)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
            >
              🏅 See certifications too
            </Link>
            <Link
              href="/about"
              className="rounded-full bg-paper px-6 py-3 text-sm font-semibold ring-1 ring-line transition-all hover:-translate-y-0.5 hover:bg-card"
            >
              The story behind the awards →
            </Link>
          </div>
        </Reveal>

        {/* ── Marquee ribbon of award titles ────────────────────── */}
        {awards.length > 1 && (
          <div className="relative mt-16 overflow-hidden border-y border-line py-3.5" aria-label="Award titles">
            <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap">
              {[...awards, ...awards].map((a, i) => (
                <span key={i} className="inline-flex items-center gap-8 text-xs font-bold uppercase tracking-[0.2em] text-muted">
                  {a.title}
                  <span className="text-amber-600">◆</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── The wall ─────────────────────────────────────────── */}
        {awards.length > 0 ? (
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((a, i) => (
              <Reveal key={a.id} delay={(i % 3) * 0.1} scale={0.97} className="h-full">
                <AwardCard award={a} index={i} tone="light" />
              </Reveal>
            ))}
          </div>
        ) : (
          <Reveal scale={0.97} className="mx-auto mt-14 max-w-lg">
            <div className="relative overflow-hidden rounded-[2rem] bg-card p-10 text-center ring-1 ring-amber-300/25">
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-200 via-amber-500 to-yellow-600" aria-hidden />
              <p className="animate-floaty text-6xl" aria-hidden>🏆</p>
              <h2 className="mt-5 font-display text-2xl font-extrabold uppercase">This wall is being polished</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
                Awards will appear here as they&apos;re added — every honour, mounted properly.
              </p>
            </div>
          </Reveal>
        )}

        {/* footer CTAs */}
        <Reveal className="mt-16 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/certifications"
              className="rounded-full bg-paper px-6 py-3 text-sm font-semibold ring-1 ring-line transition-all hover:-translate-y-0.5 hover:bg-card"
            >
              🏅 See certifications too
            </Link>
            <Link
              href="/about"
              className="rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 px-6 py-3 text-sm font-bold text-ink shadow-[0_5px_15px_rgba(245,158,11,0.2)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
            >
              The story behind the awards →
            </Link>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
