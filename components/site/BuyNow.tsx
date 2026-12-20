'use client';
import { useState } from 'react';

export function BuyNow({
  listingId,
  title,
  price,
  priceLabel
}: {
  listingId: number;
  title: string;
  price: number;
  priceLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function addToCart() {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/marketplace/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', listingId, quantity: 1 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data.error || 'Could not add this item to your cart.');
        setBusy(false);
        return;
      }
      window.location.href = '/marketplace/cart';
    } catch {
      setErr('Network error. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={addToCart}
        disabled={busy}
        aria-label={`Add ${title} to cart — ${priceLabel || `₦${Number(price || 0).toLocaleString()}`}`}
        className="inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-gradient-cta text-white text-sm font-bold px-3 py-2.5 hover:opacity-90 transition disabled:opacity-50"
      >
        {busy ? 'Adding…' : 'Add to Cart'}
      </button>
      {err && <p className="mt-1.5 text-xs text-danger" role="alert">{err}</p>}
    </div>
  );
}
