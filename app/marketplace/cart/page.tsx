import type { Metadata } from 'next';
import CartClient from '@/components/marketplace/CartClient';

export const metadata: Metadata = {
  title: 'Your Cart | ALITE Marketplace',
  description: 'Review your cart and checkout securely.',
};

export default function CartPage() {
  return <CartClient />;
}
