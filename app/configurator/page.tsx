import type { Metadata } from 'next';
import Link from 'next/link';
import { getListings, ensureMarketplaceSchema } from '@/lib/marketplace';
import { listDomainHosting } from '@/lib/domain-hosting';
import ListingDetail from '@/components/marketplace/ListingDetail';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Website Package Configurator | ALITE',
  description: 'Build your website package — choose package, hosting, domain, and optional services with a clear itemised quote before direct checkout.',
};

export default async function ConfiguratorPage() {
  await ensureMarketplaceSchema();
  let listings: Awaited<ReturnType<typeof getListings>>['listings'] = [];
  try {
    const result = await getListings({ listingType: 'configurable_package', status: 'published', page: 1, pageSize: 50 });
    listings = result.listings;
  } catch (e) {
    console.error('configurator load', e);
  }
  const preferred =
    listings.find((l) => l.slug === 'association-website-solutions') ??
    listings.find((l) => l.slug.includes('association')) ??
    listings.find((l) => l.category_slug === 'website-solutions' || l.subcategory_slug === 'association-websites') ??
    listings[0] ??
    null;

  if (!preferred) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 md:py-24">
        <div className="rounded-3xl bg-card p-10 text-center ring-1 ring-line shadow-card">
          <p className="text-4xl mb-3">🧩</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Website packages are being updated</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            No published Configurable Package listing is available right now. Browse the marketplace or request a custom quote.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/marketplace?category=website-solutions" className="rounded-xl bg-gradient-cta px-5 py-2.5 text-sm font-bold text-white">
              Browse Marketplace
            </Link>
            <Link href="/contact" className="rounded-xl bg-paper px-5 py-2.5 text-sm font-bold ring-1 ring-line hover:ring-accent/40">
              Request a quote
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const inventory = await listDomainHosting({ includeInactive: false }).catch(() => []);
  return <ListingDetail listing={preferred} related={[]} inventory={inventory} />;
}
