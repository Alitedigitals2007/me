'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';
import { readBuyerContact, readReferralCode, saveBuyerContact, saveReferralCode } from '@/lib/buyer-contact';
import type { Cart, CartItem } from '@/lib/types';

const inputCls =
  'w-full rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink ring-1 ring-line outline-none transition focus:ring-2 focus:ring-accent/50';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted';

function humanizeKey(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function answerEntries(data: Record<string, unknown> | undefined) {
  if (!data) return [];
  return Object.entries(data).filter(([key, value]) =>
    !['email', 'name', 'phone', 'notes', 'question'].includes(key) && typeof value === 'string' && value.trim()
  ) as [string, string][];
}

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
  const [referralCode, setReferralCode] = useState('');
  const [referralAuto, setReferralAuto] = useState(false);
  const [question, setQuestion] = useState('');

  const loadCart = useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRef = (params.get('referral_code') || params.get('ref') || '').trim().toUpperCase().slice(0, 32);
      if (urlRef) saveReferralCode(urlRef);
      const res = await fetch(`/api/marketplace/cart${urlRef ? `?ref=${encodeURIComponent(urlRef)}` : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load your cart.');
      const loaded = (data.cart ?? null) as Cart | null;
      setCart(loaded);
      if (loaded?.coupon_code) setCoupon(loaded.coupon_code);

      const serverRef = typeof data.referral_code === 'string' ? data.referral_code.trim().toUpperCase() : '';
      const localRef = readReferralCode();
      const chosenRef = serverRef || urlRef || localRef;
      setReferralCode(chosenRef);
      setReferralAuto(Boolean(chosenRef && (serverRef || urlRef || localRef)));
      if (serverRef || urlRef) saveReferralCode(serverRef || urlRef);

      const saved = readBuyerContact();
      setEmail(loaded?.customer_email || saved.email || '');
      setName(loaded?.customer_name || saved.name || '');
      setPhone(loaded?.customer_phone || saved.phone || '');
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Could not load your cart.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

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

  const updateContact = (field: 'email' | 'name' | 'phone', value: string) => {
    const next = { email, name, phone, [field]: value };
    setEmail(next.email);
    setName(next.name);
    setPhone(next.phone);
    saveBuyerContact(next);
  };

  const updateQuantity = async (index: number, newQty: number) => {
    if (!cart) return;
    const items: CartItem[] = cart.items.map((item, i) =>
      i === index ? { ...item, quantity: Math.max(1, Math.floor(Number(newQty) || 1)) } : item
    );
    await postCart({ action: 'update', items, couponCode: cart.coupon_code });
  };

  const removeItem = async (item: CartItem) => {
    await postCart({
      action: 'remove',
      listingId: item.listing_id,
      addons: item.addons ?? [],
      customData: item.custom_data ?? {},
    });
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
          text: `Coupon ${code} applied — you saved ${formatMoney(Number(updated.discount) || 0)}.`,
        });
        setCoupon(code);
      } else {
        setMessage(null);
      }
    }
  };

  const removeCoupon = async () => {
    setCoupon('');
    await postCart({ action: 'coupon', couponCode: '' });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart || !cart.items.length) return;
    const cleanEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setMessage({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    saveBuyerContact({ email: cleanEmail, name: name.trim(), phone: phone.trim() });
    const cleanRef = referralCode.trim().toUpperCase();
    saveReferralCode(cleanRef);
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/marketplace/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'contact',
          customerEmail: cleanEmail,
          customerName: name.trim(),
          customerPhone: phone.trim(),
        }),
      });
      if (res.ok) {
        const contactData = await res.json().catch(() => null);
        if (contactData?.cart) setCart(contactData.cart);
      }

      const checkoutRes = await fetch('/api/marketplace/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartId: cart.id,
          affiliate_code: cleanRef || undefined,
          customer: {
            email: cleanEmail,
            name: name.trim(),
            phone: phone.trim(),
            custom_fields: {
              ...(notes.trim() ? { notes: notes.trim() } : {}),
              ...(question.trim() ? { question: question.trim() } : {}),
            },
          },
        }),
      });
      const data = await checkoutRes.json();
      if (!checkoutRes.ok) throw new Error(data.error || 'Checkout failed');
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
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-16">
        <div className="h-36 rounded-3xl bg-card ring-1 ring-line animate-pulse" />
        <div className="mt-6 grid lg:grid-cols-[1.5fr_1fr] gap-6">
          <div className="h-72 rounded-3xl bg-card ring-1 ring-line animate-pulse" />
          <div className="h-96 rounded-3xl bg-card ring-1 ring-line animate-pulse" />
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 md:py-24">
        <div className="rounded-3xl bg-card p-10 text-center ring-1 ring-line shadow-card">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-3xl" aria-hidden>🛒</span>
          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight">Your cart is empty</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Purchases now go straight to checkout from each product or package page. Browse the marketplace to choose a product or package and buy now.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/marketplace" className="rounded-xl bg-gradient-cta px-5 py-2.5 text-sm font-bold text-white shadow-card transition hover:opacity-90">
              Browse Marketplace
            </Link>
            <Link href="/track-order" className="rounded-xl bg-paper px-5 py-2.5 text-sm font-bold ring-1 ring-line transition hover:ring-accent/40">
              Track an order
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const subtotal = Number(cart.subtotal) || 0;
  const discount = Number(cart.discount) || 0;
  const total = Math.max(0, Number(cart.total ?? subtotal - discount) || 0);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-accent">Secure checkout</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight md:text-4xl">Your Cart</h1>
          <p className="mt-2 text-sm text-muted">Review your items, apply any coupon or referral code, then continue to Paystack.</p>
        </div>
        <Link href="/marketplace" className="text-sm font-bold text-accent hover:underline">← Continue shopping</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <section className="space-y-4" aria-label="Cart items">
          {cart.items.map((item, i) => {
            const answers = answerEntries(item.custom_data);
            return (
              <article key={`${item.listing_id}-${i}`} className="rounded-2xl bg-card p-5 ring-1 ring-line shadow-card">
                <div className="flex gap-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-paper ring-1 ring-line">
                    {item.listing_image ? (
                      <img src={item.listing_image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl text-muted" aria-hidden>📦</div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display font-bold leading-snug">
                          {item.listing_slug ? (
                            <Link href={`/marketplace/${item.listing_slug}`} className="hover:text-accent transition-colors">
                              {item.listing_title ?? 'Item'}
                            </Link>
                          ) : (item.listing_title ?? 'Item')}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">{formatMoney(Number(item.unit_price) || 0)} each</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item)}
                        disabled={busy}
                        className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-danger transition hover:bg-red-50 disabled:opacity-50"
                        aria-label={`Remove ${item.listing_title ?? 'item'}`}
                      >
                        Remove
                      </button>
                    </div>

                    {Array.isArray(item.addons_detail) && item.addons_detail.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.addons_detail.map((addon) => (
                          <span key={addon.id} className="rounded-full bg-accent/8 px-2.5 py-1 text-[11px] font-semibold text-accent ring-1 ring-accent/15">
                            + {addon.title}{addon.price ? ` · ${formatMoney(Number(addon.price) || 0)}` : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    {answers.length > 0 && (
                      <dl className="mt-3 space-y-1.5 rounded-xl bg-paper p-3 text-xs ring-1 ring-line">
                        {answers.map(([key, value]) => (
                          <div key={key} className="grid gap-0.5 sm:grid-cols-[130px_1fr] sm:gap-2">
                            <dt className="font-semibold text-muted">{humanizeKey(key)}</dt>
                            <dd className="break-words text-ink">
                              {/^\/api\/image\/|^https?:\/\//.test(value) && /\\.(jpe?g|png|webp|gif|avif|mp4|webm|mov|ogg|pdf|zip|docx?|xlsx?|pptx?)(\\?|$)/i.test(value) ? (
                                <a href={value} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">View uploaded file ↗</a>
                              ) : value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                    Qty
                    <input
                      type="number"
                      min="1"
                      value={item.quantity ?? 1}
                      onChange={(e) => void updateQuantity(i, Number(e.target.value))}
                      disabled={busy}
                      className="w-20 rounded-lg bg-paper px-3 py-1.5 text-sm font-bold text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                    />
                  </label>
                  <p className="font-display text-lg font-bold text-ink">
                    {formatMoney(Number(item.line_total ?? ((Number(item.unit_price) || 0) * (item.quantity ?? 1))) || 0)}
                  </p>
                </div>
              </article>
            );
          })}
        </section>

        <aside className="space-y-4">
          <form onSubmit={handleCheckout} className="rounded-2xl bg-card p-5 ring-1 ring-line shadow-card space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold">Order summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
                {discount > 0 && (
                  <div className="flex justify-between text-success"><span>Discount {cart.coupon_code ? `(${cart.coupon_code})` : ''}</span><span>−{formatMoney(discount)}</span></div>
                )}
                <div className="flex justify-between border-t border-line pt-3 font-display text-xl font-bold">
                  <span>Total</span><span className="text-accent">{formatMoney(total)}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <label htmlFor="coupon" className={labelCls}>Coupon code</label>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  placeholder="e.g. LAUNCH20"
                  className={`${inputCls} font-mono uppercase`}
                />
                <button type="button" onClick={applyCoupon} disabled={busy || !coupon.trim()} className="shrink-0 rounded-xl bg-ink px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-40">
                  Apply
                </button>
                {cart.coupon_code && (
                  <button type="button" onClick={removeCoupon} disabled={busy} className="shrink-0 rounded-xl bg-paper px-3 py-2 text-xs font-bold ring-1 ring-line transition hover:ring-accent/40 disabled:opacity-40">
                    Remove
                  </button>
                )}
              </div>
              {cart.coupon_code && <p className="mt-2 text-xs font-semibold text-success">✓ {cart.coupon_code} is applied</p>}
            </div>

            <div className="border-t border-line pt-4">
              <label htmlFor="referral" className={labelCls}>Referral code</label>
              <div className="relative">
                <input
                  id="referral"
                  value={referralCode}
                  onChange={(e) => {
                    const next = e.target.value.toUpperCase();
                    setReferralCode(next);
                    setReferralAuto(false);
                    saveReferralCode(next);
                  }}
                  placeholder="Referral code (auto-filled from link)"
                  className={`${inputCls} pr-20 font-mono uppercase`}
                />
                {referralCode && (
                  <button
                    type="button"
                    onClick={() => { setReferralCode(''); setReferralAuto(false); saveReferralCode(''); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-bold text-muted hover:text-ink"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-muted">
                {referralAuto && referralCode
                  ? `Auto-applied ${referralCode} from your referral link.`
                  : 'Open a referral link and this fills automatically. You can also type a code.'}
              </p>
            </div>

            <div className="border-t border-line pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display font-bold">Contact details</h3>
                <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-success">Saved for you</span>
              </div>
              <p className="mb-3 text-xs text-muted">Your details carry over from the product form, so you do not need to type them again.</p>
              <div className="space-y-2.5">
                <input type="email" value={email} onChange={(e) => updateContact('email', e.target.value)} placeholder="Email address *" required className={inputCls} aria-label="Email address" />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input type="text" value={name} onChange={(e) => updateContact('name', e.target.value)} placeholder="Full name" className={inputCls} aria-label="Full name" />
                  <input type="tel" value={phone} onChange={(e) => updateContact('phone', e.target.value)} placeholder="Phone number" className={inputCls} aria-label="Phone number" />
                </div>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Order notes (optional)" rows={2} className={inputCls} aria-label="Order notes" />
                <textarea value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Question for the seller (optional)" rows={2} className={inputCls} aria-label="Question for the seller" />
              </div>
            </div>

            <button type="submit" disabled={busy} className="w-full rounded-xl bg-gradient-cta px-5 py-3.5 text-sm font-bold text-white shadow-card transition hover:opacity-90 disabled:opacity-50">
              {busy ? 'Preparing secure checkout…' : `Check out · ${formatMoney(total)}`}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted">
              <span aria-hidden>🔒</span> Secure Paystack payment · instant order tracking
            </p>
          </form>

          {message && (
            <div
              role={message.type === 'error' ? 'alert' : 'status'}
              className={`rounded-xl p-3.5 text-sm font-medium ring-1 ${
                message.type === 'error'
                  ? 'bg-red-50 text-red-700 ring-red-200'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="rounded-2xl bg-card p-4 text-xs text-muted ring-1 ring-line">
            <p className="font-bold text-ink">Need help with your order?</p>
            <p className="mt-1">Keep your tracking ID after payment — it shows your items, submitted answers, delivery files and timeline.</p>
            <Link href="/track-order" className="mt-2 inline-block font-bold text-accent hover:underline">Track an order →</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
