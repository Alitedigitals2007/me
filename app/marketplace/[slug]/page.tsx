import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ListingDetail from '@/components/marketplace/ListingDetail';
import { getListing, getRelatedListings } from '@/lib/marketplace';
import { listDomainHosting } from '@/lib/domain-hosting';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) return { title: 'Listing Not Found' };
  return {
    title: `${listing.title} | ALITE Marketplace`,
    description: listing.short_description || listing.full_description.slice(0, 160),
    openGraph: {
      title: listing.title,
      description: listing.short_description || listing.full_description.slice(0, 160),
      images: listing.images[0] ? [{ url: listing.images[0] }] : [],
    },
  };
}

export default async function ListingPage({ params }: Props) {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) notFound();

  const related = await getRelatedListings(listing.id, 4);
  const inventory = listing.listing_type === 'configurable_package'
    ? await listDomainHosting({ includeInactive: false }).catch(() => [])
    : [];

  return <ListingDetail listing={listing} related={related} inventory={inventory} />;
}