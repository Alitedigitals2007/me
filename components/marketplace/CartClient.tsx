'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';
import type { Cart, CartItem } from '@/lib/types';

export default function CartClient() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  // NEW: referral code and buyer question
  const [referralCode, setReferralCode] = useState('');
  const [question, setQuestion] = useState('');

  // helper: read referral code from URL query ?ref=XYZ or cookie alite_ref
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const refFromUrl = urlParams.get('referral_code') || urlParams.get('ref');
    if (refFromUrl) setReferralCode(refFromUrl);
    const cookieRef = document.cookie
      .split('; ')
      .find((row) => row.startsWith('alite_ref='));
    if (cookieRef && !refFromUrl) setReferralCode(cookieRef.split('=')[1]);
  }, []);

  const loadCart = async () => {
    try {
      const res = await fetch('/api/marketplace/cart');
      const data = await res.json();
      setCart(data.cart ?? null);
    } catch {
      setMessage({ type: 'error', text: 'Could not load your cart.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
  }, []);

  const postCart = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/marketplace/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cart update failed');
      setCart(data.cart);
      return data.cart as Cart;
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Cart update failed' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const updateQuantity = async (index: number, newQty: number) => {
    if (!cart) return;
    const items: CartItem[] = cart.items.map((item, i) =>
      i === index ? { ...item, quantity: Math.max(1, newQty) } : item
    );
    await postCart({ action: 'update', items, couponCode: cart.coupon_code });
  };

  const removeItem = async (item: CartItem) => {
    await postCart({ action: 'remove', listingId: item.listing_id, addons: item.addons ?? [] });
  };

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart) return;
    const code = coupon.trim().toUpperCase();
    const updated = await postCart({ action: 'coupon', couponCode: code });
    if (updated) {
      if (code && updated.coupon_code !== code) {
        setMessage({ type: 'error', text: 'That coupon is not valid for this cart.' });
      } else if (code) {
        setMessage({
          type: 'success',
          text: `Coupon ${code} applied — you saved ${formatMoney(updated.discount)}.`,
        });
        setCoupon('');
      } else {
        setMessage(null);
      }
    }
  };

  const removeCoupon = async () => {
    const updated = await postCart({ action: 'coupon', couponCode: '' });
    if (updated) setMessage(null);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart || !cart.items.length) return;
    if (!email.trim()) {
      setMessage({ type: 'error', text: 'Please enter your email address.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/marketplace/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartId: cart.id,
          customer: {
            email: email.trim(),
            name: name.trim(),
            phone: phone.trim(),
            custom_fields: notes || question
              ? { notes, question: question || undefined }
              : undefined,
            // pass referral code so the order records it
            affiliate_code: referralCode.trim() || undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed');
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else if (data.tracking_url) {
        window.location.href = data.tracking_url;
      } else {
        throw new Error('Unexpected checkout response');
      }
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Checkout failed' });
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-16">
        <div className="h-48 rounded-2xl bg-amber-50 animate-pulse" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-16">
        <p className="text-center text-muted">Your cart is empty.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-16">
      <h2 className="font-display font-bold text-lg mb-4">Cart</h2>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="py-2 pr-3">Item</th>
              <th className="py-2 pr-3">Qty</th>
              <th className="py-2 pr-3">Price</th>
              <th className="py-2 pr-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {cart.items.map((item, i) => (
              <tr key={i} className="border-t border-line align-top">
<td className="py-2.5 pr-3">
                  <p className="font-medium truncate">{item.listing_title ?? 'Item'}</p>
                </td>
<td className="py-2.5 pr-3">
                  <input
                    type="number"
                    min="1"
                    value={item.quantity ?? 1}
                    onChange={(e) => updateQuantity(i, Number(e.target.value))}
                    className="w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
                  />
                </td>
                <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(item.unit_price ?? 0)}</td>
                <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney((item.unit_price ?? 0) * (item.quantity ?? 1))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-sm">Coupon</h3>
          <input
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder="Coupon code"
            className="rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <button onClick={applyCoupon} className="rounded-lg bg-paper px-3 py-2 text-sm font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50">
            {busy ? 'Checking…' : 'Apply'}
          </button>
          <button onClick={removeCoupon} className="rounded-lg bg-paper px-3 py-2 text-sm font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50">
            Remove
          </button>
        </div>

        <div>
          <h3 className="font-semibold text-sm">Contact seller (optional)</h3>
          <p className="text-xs text-muted mb-2">
            Enter a question for the seller; it will be saved with your order.
          </p>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Can you add a custom feature or clarify delivery?"
            rows={3}
            className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400 mb-3"
          />
        </div>

        <div>
          <h3 className="font-semibold text-sm">Referral code (optional)</h3>
          <p className="text-xs text-muted mb-2">
            If you have a referral link, enter the code here.
          </p>
          <input
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value)}
            placeholder="Referral code"
            className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="mt-4">
          <h3 className="font-semibold text-sm">Customer details</h3>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent mb-2"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name (optional)"
            className="w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent mb-2"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional)"
            className="w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent mb-2"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Order notes (optional)"
            rows={2}
            className="w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <button onClick={handleCheckout} disabled={busy} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
          {busy ? 'Submitting…' : 'Check out'}
        </button>

        {message && (
          <div className="mt-3 text-sm">
            {message.type === 'error'
              ? <p className="text-red-600">{message.text}</p>
              : <p className="text-emerald-600">{message.text}</p>
            }
          </div>
        )}
      </div>
    </div>
  );
}