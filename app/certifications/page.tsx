import type { Metadata } from 'next';
import PageShell from '@/components/site/PageShell';
import { getCerts } from '@/lib/certs';
import { getSettings } from '@/lib/settings';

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
                  <div className="mb-4 rounded-2xl overflow-hidden bg-white/5">
                    <img
                      src={c.image_url}
                      alt={c.title}
                      className="w-full h-32 object-cover"
                    />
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
        <section className="mt-16">
          <h2 className="font-display font-bold uppercase text-2xl mb-6 text-white">
            Awards
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {awards.map((c) => (
              <div
                key={c.id}
                className="rounded-3xl bg-white/10 ring-1 ring-white/20 backdrop-blur-md p-6 hover:bg-white/15 transition-all"
              >
                {c.image_url && (
                  <div className="mb-4 rounded-2xl overflow-hidden bg-white/5">
                    <img
                      src={c.image_url}
                      alt={c.title}
                      className="w-full h-32 object-cover"
                    />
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
        </section>
      )}
    </PageShell>
  );
}
