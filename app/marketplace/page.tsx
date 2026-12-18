import type { Metadata } from 'next';
import MarketplaceClient from '@/components/marketplace/MarketplaceClient';

export const metadata: Metadata = {
  title: 'Marketplace',
  description: 'Discover courses, tools, services, and digital products from ALITE',
};

export default function MarketplacePage() {
  return <MarketplaceClient />;
}