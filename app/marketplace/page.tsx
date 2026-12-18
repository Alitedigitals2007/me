import type { Metadata } from 'next';
import { Suspense } from 'react';
import MarketplaceClient from '@/components/marketplace/MarketplaceClient';

export const metadata: Metadata = {
  title: 'Marketplace',
  description: 'Discover courses, tools, services, and digital products from ALITE',
};

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-5 py-16">
          <div className="h-64 rounded-3xl bg-amber-50 animate-pulse" />
        </div>
      }
    >
      <MarketplaceClient />
    </Suspense>
  );
}