import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/site/PageShell';
import AwardCard from '@/components/site/AwardCard';
import { getCerts } from '@/lib/certs';
import { getSettings } from '@/lib/settings';
import CinematicImage from '@/components/site/CinematicImage';

export const metadata: Metadata = { title: 'Certifications & Awards' };

export const dynamic = 'force-dynamic';

export default async function CertificationsPage() {
  const [certs, settings] = await Promise.all([getCerts(), getSettings()]);

  const certifications = certs.filter((c) => c.type === 'certification');
  const awards = certs.filter((c) => c.type === 'award');

  return (
    <PageShell settings={settings} title="Certifications & Awards">
      <section className="mt-4">
        <h2 className="font-display font-bold uppercase text-2xl mb-6 text-white">
          Certifications
        </h2>
        {certifications.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {certifications.map((c) => (
              <div
                key={c.id}
                className="rounded-3xl bg-white/10 ring-1 ring-white/20 backdrop-blur-md p-6 hover:bg-white/15 transition-all"
              >
                {c.image_url && (
                  <div className="group mb-4 h-32 overflow-hidden rounded-2xl bg-white/5">
                    <CinematicImage src={c.image_url} alt={c.title} />
                  </div>
                )}
                <h3 className="font-display font-bold text-xl mb-1">{c.title}</h3>
                <p className="text-xs font-semibold text-accent mb-2">{c.issuer}</p>
                <p className="text-[11px] text-white/60 mb-3">
                  {c.date}
                  {c.credential_id && ` • ID: ${c.credential_id}`}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/60">No certifications yet.</p>
        )}
      </section>

      {awards.length > 0 && (
        <section id="awards" className="mt-16 scroll-mt-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display font-bold uppercase text-2xl text-white">
                Awards
              </h2>
              <p className="mt-1 text-sm text-white/60">Honours earned, mounted properly.</p>
            </div>
            <Link
              href="/awards"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2.5 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
            >
              🏆 View the Award Wall →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((c, i) => (
              <AwardCard key={c.id} award={c} index={i} tone="dark" />
            ))}
          </div>
        </section>
      )}
    </PageShell>
  );
}
