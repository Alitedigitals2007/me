import type { Metadata } from 'next';
import TrackOrderClient from '@/components/marketplace/TrackOrderClient';

export const metadata: Metadata = {
  title: 'Track Order | ALITE',
  description: 'Track your marketplace order status and delivery',
};

export default function TrackOrderPage() {
  return <TrackOrderClient />;
}