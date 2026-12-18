import type { Metadata } from 'next';
import { Suspense } from 'react';
import TrackOrderClient from '@/components/marketplace/TrackOrderClient';

export const metadata: Metadata = {
  title: 'Track Order | ALITE',
  description: 'Track your marketplace order status and delivery',
};

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-5 py-20">
          <div className="h-48 rounded-2xl bg-amber-50 animate-pulse" />
        </div>
      }
    >
      <TrackOrderClient />
    </Suspense>
  );
}