'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import type { MarketplaceListing } from '@/lib/types';
import { formatMoney } from '@/lib/utils';
import { readBuyerContact, saveBuyerContact } from '@/lib/buyer-contact';
import NegotiationClient from '@/components/marketplace/NegotiationClient';
import PackageWizard from '@/components/marketplace/PackageWizard';

interface ListingDetailProps {
  listing: MarketplaceListing;
  related: MarketplaceListing[];
}

export default function ListingDetail({ listing, related }: ListingDetailProps) {
  const [activeImage, setActiveImage] = useState(0);
  const [addedToCart, setAddedToCart] = useState(false);
  const [negotiationAccepted, setNegotiationAccepted] = useState(false);
  const [cartMessage, setCartMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const priceTiers = [...(Array.isArray(listing.price_tiers) ? listing.price_tiers : [])].sort((a, b) => Number(a.min) - Number(b.min));
  const basePrice = listing.discounted_price ?? listing.normal_price;
  const unitPriceForQty = (q: number) => {
    if (priceTiers.length) {
      const tier = priceTiers.find((t) => q >= Number(t.min) && (t.max === null || t.max === undefined || q <= Number(t.max)));
      if (tier) return Number(tier.price);
    }
    return Number(basePrice);
  };
  const effectivePrice = unitPriceForQty(1);
  const hasDiscount = effectivePrice < listing.normal_price;
  const discountPct = hasDiscount ? Math.round((1 - effectivePrice / listing.normal_price) * 100) : 0;
  const inStock = listing.stock === null || listing.stock > 0;
  const availableStock = listing.stock ?? 99;
  const deliveryConfig = (listing.delivery_config ?? {}) as Record<string, unknown>;
  const shortDescription = listing.short_description?.trim() ||
    `Get ${listing.title} from ALITE Marketplace${listing.category_name ? ` in ${listing.category_name}` : ''}. Review the pricing, options and delivery details, then add it to your cart.`;
  const fullDescription = listing.full_description?.trim() ||
    `${listing.title} is available through ALITE Marketplace. Choose your quantity and any available add-ons above, submit the information needed for delivery, and complete checkout securely. Order details and delivery updates will be available on your order tracking page.`;

  // Initialize saved buyer contact details
  useEffect(() => {
    const existing = readBuyerContact();
    const initial: Record<string, string> = {
      email: existing.email,
      name: existing.name,
      phone: existing.phone,
    };
    for (const field of listing.required_fields ?? []) {
      if (!(field.key in initial)) initial[field.key] = '';
    }
    // Seed custom data via localStorage is handled inside PackageWizard
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _initial = initial;
  }, [listing.required_fields]);

  const handleWizardComplete = async (config: {
    listingId: number;
    quantity: number;
    addons: string[];
    customData: Record<string, string>;
    total: number;
  }) => {
    // Negotiation enforcement
    if (listing.negotiation_enabled && !negotiationAccepted) {
      setCartMessage({ type: 'error', text: 'Please negotiate with admin first before adding to cart.' });
      return;
    }

    if (!inStock) {
      setCartMessage({ type: 'error', text: 'Out of stock' });
      return;
    }

    if (config.quantity > availableStock) {
      setCartMessage({ type: 'error', text: `Only ${availableStock} available` });
      return;
    }

    // Save buyer contact details from custom data
    saveBuyerContact({
      email: config.customData.email ?? '',
      name: config.customData.name ?? '',
      phone: config.customData.phone ?? '',
    });

    setLoading(true);
    setCartMessage(null);
    try {
      const res = await fetch('/api/marketplace/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          listingId: config.listingId,
          quantity: config.quantity,
          addons: config.addons,
          customData: config.customData,
          customerEmail: config.customData.email,
          customerName: config.customData.name || '',
          customerPhone: config.customData.phone || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add to cart');
      setAddedToCart(true);
      setCartMessage({ type: 'success', text: 'Added to cart. Apply your coupon or referral code in the cart, then check out.' });
    } catch (error) {
      setCartMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to add to cart' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16">
      {/* Breadcrumb */}
      <Reveal className="mb-8">
        <nav className="flex items-center gap-2 text-sm text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-ink transition-colors">Home</Link>
          <span>/</span>
          <Link href="/marketplace" className="hover:text-ink transition-colors">Marketplace</Link>
          <span>/</span>
          {listing.category_slug && (
            <>
              <Link href={`/marketplace?category=${listing.category_slug}`} className="hover:text-ink transition-colors">
                {listing.category_name ?? listing.category_slug}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-ink truncate max-w-xs" aria-current="page">{listing.title}</span>
        </nav>
      </Reveal>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-10 lg:gap-14">
        {/* Gallery & Info */}
        <Reveal className="space-y-6">
          {/* Image Gallery */}
          <div className="relative overflow-hidden rounded-2xl bg-paper">
            {listing.images.length > 0 ? (
              <>
                <img
                  src={listing.images[activeImage] ?? listing.images[0]}
                  alt={`${listing.title} — image ${Math.min(activeImage + 1, listing.images.length)}`}
                  className="w-full aspect-[16/10] object-cover"
                />
                {listing.images.length > 1 && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                    {listing.images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActiveImage(i)}
                        className={`h-2 rounded-full transition-all ${
                          i === activeImage ? 'bg-accent w-6' : 'bg-white/70 hover:bg-white w-2'
                        }`}
                        aria-label={`View image ${i + 1}`}
                        aria-pressed={i === activeImage}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="w-full aspect-[16/10] flex items-center justify-center bg-gradient-to-br from-paper to-cyan-accent/10">
                <span className="font-display font-bold text-6xl text-muted">📦</span>
              </div>
            )}
            {listing.featured && (
              <span className="absolute top-4 left-4 bg-gradient-to-r from-accent to-accent-2 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                Featured
              </span>
            )}
            {listing.is_on_offer && (
              <span className="absolute top-4 right-4 bg-accent text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                Special Offer
              </span>
            )}
            {listing.status === 'published' && (
              <span className="absolute bottom-4 left-4 bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                Live
              </span>
            )}
          </div>

          {/* Title & Meta */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {listing.category_slug && (
                <Link
                  href={`/marketplace?category=${listing.category_slug}`}
                  className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-paper text-accent ring-1 ring-line hover:bg-accent/5 transition-colors"
                >
                  {listing.category_name ?? listing.category_slug}
                </Link>
              )}
              {listing.listing_type && (
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-cyan-accent/10 text-cyan-accent ring-1 ring-cyan-accent/20">
                  {listing.listing_type}
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-3xl md:text-4xl lg:text-5xl leading-tight tracking-tight">
              {listing.title}
            </h1>
            {hasDiscount && (
              <div className="mt-3 flex items-center gap-3">
                <span className="font-display font-bold text-3xl text-accent">{formatMoney(effectivePrice)}</span>
                <span className="text-xl text-muted line-through">{formatMoney(listing.normal_price)}</span>
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  -{discountPct}%
                </span>
              </div>
            )}
          </div>

          {/* Short Description */}
          <p className="text-lg text-muted leading-relaxed border-t border-line pt-6">
            {shortDescription}
          </p>

          {/* Full Description */}
          <div className="prose max-w-none">
            <div className="whitespace-pre-wrap leading-relaxed">{fullDescription}</div>
          </div>

          {/* Links & attachments */}
          {((listing.links && listing.links.length > 0) || (listing.attachments && listing.attachments.length > 0)) && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-4">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-accent">🔗</span> Links &amp; resources
              </h3>
              {listing.links && listing.links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {listing.links.map((l) => (
                    <a
                      key={`${l.url}-${l.label}`}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink ring-1 ring-line hover:bg-accent/5 transition-colors"
                    >
                      {l.label} <span aria-hidden>↗</span>
                    </a>
                  ))}
                </div>
              )}
              {listing.attachments && listing.attachments.length > 0 && (
                <ul className="space-y-2">
                  {listing.attachments.map((a) => (
                    <li key={`${a.url}-${a.name}`}>
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-3 rounded-lg bg-paper/60 px-4 py-2.5 text-sm font-semibold text-ink ring-1 ring-line hover:ring-accent/30 transition-all"
                      >
                        <span className="min-w-0 truncate">📎 {a.name}</span>
                        <span className="shrink-0 text-xs font-bold text-accent">Download</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Instructions */}
          {listing.instructions && (
            <div className="rounded-xl bg-paper p-6 ring-1 ring-line">
              <h3 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
                <span className="text-accent">📋</span> Instructions
              </h3>
              <div className="whitespace-pre-wrap text-muted">{listing.instructions}</div>
            </div>
          )}

          {/* Delivery Info */}
          <div className="rounded-xl bg-card p-6 ring-1 ring-line">
            <h3 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
              <span className="text-cyan-accent">🚀</span> Delivery
            </h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Method</dt>
                <dd className="font-semibold capitalize">{listing.delivery_method.replace('_', ' ')}</dd>
              </div>
              {typeof deliveryConfig.instructions === 'string' && deliveryConfig.instructions && (
                <div className="flex justify-between">
                  <dt className="text-muted">Notes</dt>
                  <dd className="font-semibold">{String(deliveryConfig.instructions)}</dd>
                </div>
              )}
              {deliveryConfig.expiry_days != null && (
                <div className="flex justify-between">
                  <dt className="text-muted">Access expires</dt>
                  <dd className="font-semibold">{String(deliveryConfig.expiry_days)} days</dd>
                </div>
              )}
            </dl>
          </div>
        </Reveal>

        {/* Purchase Sidebar */}
        <Reveal delay={0.15}>
          <div className="sticky top-24 space-y-6">
            {/* Price Card */}
            <div className="rounded-2xl bg-card ring-1 ring-line p-6 shadow-card">
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-muted">Unit price</span>
                  <div className="flex items-baseline gap-2">
                    {hasDiscount && <span className="text-muted line-through">{formatMoney(listing.normal_price)}</span>}
                    <span className="font-display font-bold text-2xl text-accent">{formatMoney(effectivePrice)}</span>
                  </div>
                </div>

                {/* Quantity-based price tiers */}
                {priceTiers.length > 0 && (
                  <div className="border-t border-line pt-4">
                    <h4 className="font-semibold text-ink mb-2">Quantity pricing</h4>
                    <div className="overflow-hidden rounded-lg ring-1 ring-line">
                      <table className="w-full text-sm">
                        <thead className="bg-paper text-ink">
                          <tr>
                            <th className="text-left px-3 py-2 font-semibold">Quantity</th>
                            <th className="text-right px-3 py-2 font-semibold">Price per unit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {priceTiers.map((tier, i) => {
                            const active = 1 >= Number(tier.min) && (tier.max === null || tier.max === undefined || 1 <= Number(tier.max));
                            return (
                              <tr key={i} className={`${active ? 'bg-accent/5 font-semibold' : ''} ${i > 0 ? 'border-t border-line' : ''}`}>
                                <td className="px-3 py-2">{tier.min}{tier.max === null || tier.max === undefined ? '+' : `–${tier.max}`}</td>
                                <td className="px-3 py-2 text-right text-accent">{formatMoney(Number(tier.price))}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Negotiation (if enabled) */}
            {listing.negotiation_enabled && (
              <div className="border-t border-line pt-6 space-y-3">
                <NegotiationClient
                  listingId={listing.id}
                  listingTitle={listing.title}
                  listingPrice={effectivePrice}
                  onNegotiationAccepted={() => setNegotiationAccepted(true)}
                />
                {!negotiationAccepted && (
                  <p className="text-center text-xs text-muted">
                    Negotiate your price with the admin before adding to cart.
                  </p>
                )}
              </div>
            )}

            {/* Package Wizard (default add-to-cart flow for all products) */}
            <div className="border-t border-line pt-6">
              <PackageWizard
                listing={listing}
                onComplete={handleWizardComplete}
              />
            </div>

            {cartMessage && (
              <div className={`mt-3 p-3 rounded-lg text-sm font-medium ${
                cartMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-red-50 text-red-700 ring-1 ring-red-200'
              }`}>
                {cartMessage.text}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <Link
                href={addedToCart ? '/marketplace/cart' : '/marketplace/cart'}
                className={`block w-full py-3.5 rounded-xl text-base font-semibold text-center ring-1 transition-colors ${addedToCart ? 'bg-success text-white ring-success hover:opacity-90' : 'bg-card text-accent ring-line hover:ring-accent/40'}`}
              >
                {addedToCart ? 'Proceed to Cart & Checkout →' : 'View Cart'}
              </Link>
              <p className="text-center text-xs text-muted">
                Coupons and referral codes are applied in your cart before secure Paystack checkout.
              </p>
            </div>

            {/* Trust Signals */}
            <div className="mt-6 pt-6 border-t border-line space-y-3">
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-accent">🔒</span>
                <span>Secure Paystack checkout</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-emerald-500">⚡</span>
                <span>Instant digital delivery</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-cyan-accent">🛡️</span>
                <span>30-day access guarantee</span>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Related Listings */}
        {related.length > 0 && (
          <div className="rounded-2xl bg-card ring-1 ring-line p-6">
            <h3 className="font-display font-bold text-lg mb-4">You may also like</h3>
            <div className="space-y-3">
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={`/marketplace/${item.slug}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-paper hover:bg-accent/5 transition-colors"
                >
                  <img src={item.images[0] ?? '/placeholder.svg'} alt="" className="w-12 h-12 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{item.title}</p>
                    <p className="font-display font-bold text-sm text-accent">{formatMoney(item.discounted_price ?? item.normal_price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
