import type { Metadata } from 'next';
import Reveal from '@/components/site/Reveal';
import AdvertiseForm from '@/components/site/AdvertiseForm';
import { SectionHead } from '@/components/site/Cards';
import { getActiveSlots, getAdPackages } from '@/lib/data';

export const metadata: Metadata = { title: 'Advertise with me' };

export const dynamic = 'force-dynamic';

export default async function AdvertisePage() {
  const [packages, slots] = await Promise.all([getAdPackages(), getActiveSlots()]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <SectionHead
            asPage
            className="mb-0 relative"
            title="Advertise with me"
            sub="Reach my audience — students, founders and businesses across Nigeria. Pay per day, cancel anytime."
          />
        </div>
      </Reveal>

      <Reveal>
        <div className="grid sm:grid-cols-3 gap-4 mb-12">
          {[
            ['1', 'Pick a package', 'Status, channel, website — or all three.'],
            ['2', 'Choose 1–14 days', '3-day bundles save you money. Pay on the spot.'],
            ['3', 'I approve & publish', 'Website ads go live instantly on my site; status & channel ads get posted by me.']
          ].map(([n, t, d]) => (
            <div key={n} className="group relative overflow-hidden rounded-3xl bg-card p-6 shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-accent/40">
              <span className="absolute -bottom-5 right-3 select-none font-display text-8xl font-extrabold leading-none text-accent/[0.08] transition-all duration-500 group-hover:text-accent/15" aria-hidden>
                {n}
              </span>
              <span className="inline-block rounded-full bg-gradient-cta px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white">Step {n}</span>
              <h3 className="relative mt-3 font-display text-lg font-bold uppercase">{t}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {slots.length > 0 && (
        <Reveal className="mb-12">
          <div className="rounded-3xl bg-ink p-6 text-white shadow-lift md:p-8">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-accent">Open slots right now</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {slots.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/20">
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
                  {s.name}
                  <span className="text-xs text-white/60">₦{Number(s.price_per_day || 0).toLocaleString()}/day</span>
                </span>
              ))}
            </div>
            {slots.some((s) => s.description) && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {slots.filter((s) => s.description).map((s) => (
                  <p key={s.id} className="text-sm text-white/65">
                    <span className="font-semibold text-white">{s.name}:</span> {s.description}
                  </p>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      )}

      {packages.length ? (
        <Reveal>
          <AdvertiseForm packages={packages} slots={slots} />
        </Reveal>
      ) : (
        <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-10 text-center">
          Ad packages are being prepared — contact me and I&apos;ll let you know when they open.
        </p>
      )}
    </div>
  );
}
