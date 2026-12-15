import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import AwardCard from '@/components/site/AwardCard';
import AdSlot from '@/components/site/AdSlot';
import AdInvite from '@/components/site/AdInvite';
import OrbitSystem from '@/components/site/OrbitSystem';
import { getEducation, getRoles } from '@/lib/data';
import { loadAds } from '@/lib/ads';
import { getSettings } from '@/lib/settings';
import { getCerts } from '@/lib/certs';

export const metadata: Metadata = { title: 'About' };

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  const [education, roles, ads, settings, certs] = await Promise.all([
    getEducation(),
    getRoles(),
    loadAds(),
    getSettings(),
    getCerts()
  ]);
  const schools = education.filter((e) => e.type !== 'certification');
  const certifications = certs.filter((c) => c.type === 'certification');
  const awards = certs.filter((c) => c.type === 'award');

  const byYear: Map<string, (typeof roles)[number][]> = new Map();
  for (const r of [...roles].sort((a, b) => a.order_index - b.order_index)) {
    const key = r.start_date || 'Earlier';
    const bucket = byYear.get(key);
    if (bucket) bucket.push(r);
    else byYear.set(key, [r]);
  }
  const years = [...byYear.keys()].sort((a, b) => b.localeCompare(a));
  const isNow = (end?: string | null) => (end || '').trim().toLowerCase() === 'present';
  const nowRoles = roles.filter((r) => isNow(r.end_date));

  return (
    <div className="relative mx-auto max-w-6xl overflow-x-clip px-5 py-14 text-ink md:py-20">
      <span aria-hidden className="pointer-events-none absolute -top-4 right-0 select-none font-display text-[8rem] font-extrabold uppercase leading-none text-ink/[0.04] md:text-[11rem]">
        About
      </span>
      <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-14 items-center">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">Who is Alite</p>
          <h1 className="mt-3 font-display font-extrabold uppercase tracking-tight text-[clamp(2.2rem,5.5vw,4.2rem)] leading-[0.95]">
            Atilola Israel<br />
            <span className="text-gradient">Ayomide</span>
          </h1>
          <div className="mt-6 max-w-2xl border-l-4 border-accent pl-6">
            <p className="text-lg md:text-xl text-ink-soft italic font-medium leading-relaxed">
              “I build smart systems that help people manage, grow, and succeed through technology and structured thinking.”
            </p>
          </div>
          <p className="mt-6 max-w-2xl text-ink-soft leading-relaxed">{settings.about_bio}</p>
        </Reveal>

        <Reveal delay={0.15} className="relative">
          <span className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <OrbitSystem photo={settings.hero_photo || '/img/me.jpg'} name={settings.hero_name} />
          <span className="glass absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold text-ink shadow-card ring-1 ring-line">
            📍 Ibadan, Nigeria
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
          </span>
        </Reveal>
      </div>

      {(roles.length > 0 || certifications.length > 0) && (
        <Reveal className="mt-14">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { value: roles.length, label: 'Leadership roles' },
              { value: years.length, label: 'Years active' },
              { value: certifications.length, label: 'Certifications' },
              { value: schools.length, label: 'Schools attended' }
            ].map((s) => (
              <div
                key={s.label}
                className="group relative overflow-hidden rounded-2xl bg-card p-5 shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent transition-transform duration-500 group-hover:scale-x-100" aria-hidden />
                <dd className="font-display text-3xl font-extrabold tabular-nums text-gradient md:text-4xl">{s.value}</dd>
                <dt className="mt-1 text-[11px] font-bold uppercase tracking-widest text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </Reveal>
      )}

      {(certifications.length > 0 || awards.length > 0) && (
        <div className="relative mt-10 overflow-hidden border-y border-line py-3.5" aria-hidden>
          <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap">
            {[...certifications, ...awards, ...certifications, ...awards].map((c, i) => (
              <span key={i} className="inline-flex items-center gap-8 text-xs font-bold uppercase tracking-[0.2em] text-muted">
                {c.title}
                <span className="text-gradient">◆</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-16 grid lg:grid-cols-2 gap-10">
        <div>
          <Reveal>
            <h2 className="font-display font-bold uppercase text-2xl mb-6">
              Education
              <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-accent to-cyan-accent" aria-hidden />
            </h2>
          </Reveal>
          <div className="relative space-y-4 border-l-2 border-dashed border-line pl-5 sm:pl-7">
            {schools.map((e, i) => (
              <Reveal key={e.id} delay={i * 0.06}>
                <div className="group relative rounded-2xl bg-card p-5 shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift hover:ring-accent/40 sm:p-6">
                  <span className="absolute -left-[29px] top-7 h-3.5 w-3.5 rounded-full bg-accent ring-4 ring-accent/15 transition-transform duration-300 group-hover:scale-125 sm:-left-[37px]" aria-hidden />
                  <p className="text-xs font-bold uppercase tracking-widest text-cyan-accent">
                    {e.start_date}{e.end_date ? ` — ${e.end_date}` : ''}
                  </p>
                  <h3 className="font-display font-bold text-xl mt-1">{e.program}</h3>
                  <p className="text-sm font-semibold text-accent">{e.institution}</p>
                  {e.description && <p className="text-sm text-muted mt-2">{e.description}</p>}
                </div>
              </Reveal>
            ))}
            {certifications.length > 0 && (
              <div className="mt-8">
                <Reveal>
                  <h3 className="font-display font-bold uppercase text-lg mb-4">Certifications</h3>
                </Reveal>
                <div className="flex flex-wrap gap-3">
                  {certifications.map((c, i) => (
                    <Reveal key={c.id} delay={i * 0.04}>
                      <div className="px-5 py-3 rounded-xl bg-gradient-to-br from-card to-paper ring-1 ring-line border-l-4 border-accent text-xs md:text-sm font-bold uppercase tracking-widest">
                        {c.title}
                      </div>
                    </Reveal>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <Reveal>
            <h2 className="font-display font-bold uppercase text-2xl mb-6">
              Leadership &amp; roles
              <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-accent to-cyan-accent" aria-hidden />
            </h2>
          </Reveal>

          {nowRoles.length > 0 && (
            <Reveal delay={0.05}>
              <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-accent via-accent-2 to-cyan-accent p-5 text-white shadow-lift">
                <span className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/15 blur-2xl" aria-hidden />
                <p className="relative text-[10px] font-black uppercase tracking-[0.3em] text-white/70">Currently</p>
                <ul className="relative mt-3 space-y-2.5">
                  {nowRoles.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-white/10 px-4 py-2.5 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/15">
                      <span className="text-sm font-bold">{r.title}</span>
                      <span className="text-xs font-semibold text-white/75">{r.org}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}
          <div className="relative">
            <span
              className="absolute left-[15px] top-4 bottom-4 w-px bg-gradient-to-b from-accent/60 via-accent-2/40 to-transparent"
              aria-hidden
            />
            <div className="space-y-7">
              {years.map((year, gi) => {
                const items = byYear.get(year)!;
                const active = items.some((r) => isNow(r.end_date));
                return (
                  <Reveal key={year} delay={Math.min(gi * 0.06, 0.3)}>
                    <div className="relative pl-10">
                      <span
                        className={`absolute left-[15px] top-1.5 h-3 w-3 -translate-x-1/2 rounded-full ring-4 ${active ? 'bg-cyan-accent ring-cyan-accent/20' : 'bg-accent ring-accent/15'}`}
                        aria-hidden
                      />
                      <div className="flex items-center gap-3 mb-3">
                        <h3 className={`font-display font-extrabold text-xl ${active ? 'text-gradient' : 'text-ink'}`}>
                          {year}
                        </h3>
                        {active && (
                          <span className="rounded-full bg-cyan-accent/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cyan-accent ring-1 ring-cyan-accent/30">
                            Now
                          </span>
                        )}
                        <span className="h-px flex-1 bg-line" aria-hidden />
                        <span className="text-[11px] font-semibold text-muted">{items.length} roles</span>
                      </div>
                      <div className="space-y-1.5">
                        {items.map((r) => (
                          <div key={r.id} className="group/role rounded-xl px-4 py-2.5 ring-1 ring-transparent hover:ring-accent/30 hover:bg-card transition-all">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <p className="text-sm font-semibold text-ink group-hover/role:text-accent transition-colors">
                                {r.title}
                              </p>
                              <p className="text-xs font-semibold text-accent">{r.org}</p>
                              {isNow(r.end_date) && (
                                <span className="rounded-full bg-cyan-accent/10 px-2 py-px text-[9px] font-bold uppercase tracking-wider text-cyan-accent ring-1 ring-cyan-accent/30">
                                  Now
                                </span>
                              )}
                            </div>
                            {r.description && <p className="text-[11px] text-muted mt-0.5 line-clamp-1">{r.description}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {(certifications.length > 0 || awards.length > 0) && (
        <section className="mt-16">
          <h2 className="font-display font-bold uppercase text-2xl mb-6">Certifications &amp; Awards</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {certifications.map((c) => (
              <div
                key={c.id}
                className="group rounded-2xl bg-card p-5 text-center shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-accent/40"
              >
                {c.image_url ? (
                  <div className="mb-4 grid h-20 place-items-center overflow-hidden rounded-xl bg-paper ring-1 ring-line">
                    <img src={c.image_url} alt={c.title} loading="lazy" className="max-h-16 w-auto max-w-[80%] object-contain transition-transform duration-500 group-hover:scale-110" />
                  </div>
                ) : (
                  <div className="mb-4 grid h-20 place-items-center rounded-xl bg-gradient-to-br from-accent/10 to-cyan-accent/10 ring-1 ring-line" aria-hidden>
                    <span className="font-display text-2xl font-extrabold text-accent/50">{(c.title || '?').trim().slice(0, 2).toUpperCase()}</span>
                  </div>
                )}
                <p className="font-display font-bold text-sm uppercase truncate">{c.title}</p>
                <p className="text-[10px] text-muted uppercase mt-1">{c.issuer}</p>
                {c.credential_id && (
                  <p className="text-[9px] text-accent mt-1">ID: {c.credential_id}</p>
                )}
              </div>
            ))}
          </div>

          {awards.length > 0 && (
            <div className="mt-12">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <h3 className="font-display text-xl font-bold uppercase">
                  From the Award Wall
                  <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-amber-400 to-yellow-600" aria-hidden />
                </h3>
                <Link
                  href="/awards"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2.5 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
                >
                  🏆 View full Award Wall →
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {awards.map((c, i) => (
                  <AwardCard key={c.id} award={c} index={i} tone="light" />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <div className="mt-16">
        <AdSlot ads={ads} position="sidebar" />
        <div className="mt-4">
          <AdInvite />
        </div>
      </div>
    </div>
  );
}
