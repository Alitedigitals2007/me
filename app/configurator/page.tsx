import type { Metadata } from 'next';
import Link from 'next/link';
import { getListings, ensureMarketplaceSchema } from '@/lib/marketplace';
import WebsiteConfigurator from '@/components/marketplace/WebsiteConfigurator';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Website Package Configurator | ALITE',
  description: 'Build your website package — choose type, package, hosting, domain, and optional services with a clear itemised quote.',
};

export default async function ConfiguratorPage() {
  await ensureMarketplaceSchema();
  let listings: Awaited<ReturnType<typeof getListings>>['listings'] = [];
  try {
    const result = await getListings({ categorySlug: 'website-solutions', status: 'published', page: 1, pageSize: 100 });
    listings = result.listings;
  } catch (e) {
    console.error('configurator load', e);
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:py-16">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-600">Website Solutions</p>
        <h1 className="mt-2 font-display text-3xl md:text-5xl font-extrabold tracking-tight">Build your website package</h1>
        <p className="mt-3 max-w-2xl text-muted">
          Choose your website type, package, hosting, domain and optional services. You&apos;ll see a clear itemised quote before checkout.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link href="/rate-card" className="rounded-lg bg-white px-4 py-2 font-semibold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-50">View Services Rate Card</Link>
          <Link href="/marketplace?category=website-solutions" className="rounded-lg bg-white px-4 py-2 font-semibold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-50">Browse all website listings</Link>
        </div>
      </div>
      <WebsiteConfigurator listings={listings} />
    </div>
  );
}
