'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import type { MarketplaceListing } from '@/lib/types';
import { formatMoney } from '@/lib/utils';
import { readBuyerContact, saveBuyerContact } from '@/lib/buyer-contact';
import NegotiationClient from '@/components/marketplace/NegotiationClient';

interface ListingDetailProps {
  listing: MarketplaceListing;
  related: MarketplaceListing[];
}

export default function ListingDetail({ listing, related }: ListingDetailProps) {
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedAddons, setSelectedAddons] = useState<string[]>(() =>
    (listing.addons ?? []).filter((a) => a.required).map((a) => a.id)
  );
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [addedToCart, setAddedToCart] = useState(false);
  const [negotiationAccepted, setNegotiationAccepted] = useState(false);
  const [cartMessage, setCartMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  const priceTiers = [...(Array.isArray(listing.price_tiers) ? listing.price_tiers : [])].sort((a, b) => Number(a.min) - Number(b.min));
  const basePrice = listing.discounted_price ?? listing.normal_price;
  const unitPriceForQty = (q: number) => {
    if (priceTiers.length) {
      const tier = priceTiers.find((t) => q >= Number(t.min) && (t.max === null || t.max === undefined || q <= Number(t.max)));
      if (tier) return Number(tier.price);
    }
    return Number(basePrice);
  };
  const effectivePrice = unitPriceForQty(quantity);
  const hasDiscount = effectivePrice < listing.normal_price;
  const discountPct = hasDiscount ? Math.round((1 - effectivePrice / listing.normal_price) * 100) : 0;
  const minQty = listing.quantity_settings?.min ?? 1;
  const maxQty = listing.quantity_settings?.max ?? (listing.stock ?? 99);
  const stepQty = listing.quantity_settings?.step ?? 1;
  const inStock = listing.stock === null || listing.stock > 0;
  const availableStock = listing.stock ?? maxQty;
  const deliveryConfig = (listing.delivery_config ?? {}) as Record<string, unknown>;
  const shortDescription = listing.short_description?.trim() ||
    `Get ${listing.title} from ALITE Marketplace${listing.category_name ? ` in ${listing.category_name}` : ''}. Review the pricing, options and delivery details, then add it to your cart.`;
  const fullDescription = listing.full_description?.trim() ||
    `${listing.title} is available through ALITE Marketplace. Choose your quantity and any available add-ons above, submit the information needed for delivery, and complete checkout securely. Order details and delivery updates will be available on your order tracking page.`;

  // Initialize custom fields and reuse previously saved buyer contact details.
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
    setCustomFields(initial);
  }, [listing.required_fields]);

  const handleAddonToggle = (addonId: string) => {
    setSelectedAddons((prev) => (prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]));
  };

  const handleCustomFieldChange = (key: string, value: string) => {
    setCustomFields((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'email' || key === 'name' || key === 'phone') {
        saveBuyerContact({ email: next.email ?? '', name: next.name ?? '', phone: next.phone ?? '' });
      }
      return next;
    });
    setAddedToCart(false);
  };

  const handleQuestionFile = async (key: string, fileList: FileList | null, kind: 'image' | 'video' | 'file' = 'file') => {
    const file = fileList?.[0];
    if (!file) return;
    setUploadingField(key);
    setCartMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      const res = await fetch('/api/marketplace/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setCustomFields((prev) => ({ ...prev, [key]: String(data.url) }));
    } catch (err) {
      setCartMessage({ type: 'error', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploadingField(null);
    }
  };

  const calculateTotal = () => {
    let total = unitPriceForQty(quantity) * quantity;
    for (const addon of listing.addons ?? []) {
      const included = addon.required || selectedAddons.includes(addon.id);
      if (included) total += Number(addon.price) * quantity;
    }
    return total;
  };

  const handleAddToCart = async () => {
    // Validate required fields
    for (const field of listing.required_fields ?? []) {
      if (field.required && !customFields[field.key]?.trim()) {
        setCartMessage({ type: 'error', text: `Please fill in: ${field.label}` });
        return;
      }
    }

    if (!inStock) {
      setCartMessage({ type: 'error', text: 'Out of stock' });
      return;
    }

    if (quantity > availableStock) {
      setCartMessage({ type: 'error', text: `Only ${availableStock} available` });
      return;
    }

    // Negotiation enforcement: if listing requires negotiation, must be accepted first
    if (listing.negotiation_enabled && !negotiationAccepted) {
      setCartMessage({ type: 'error', text: 'Please negotiate with admin first before adding to cart.' });
      return;
    }

    if (!customFields.email?.trim()) {
      setCartMessage({ type: 'error', text: 'Please enter your email address for the receipt.' });
      return;
    }

    setLoading(true);
    setCartMessage(null);
    try {
      saveBuyerContact({
        email: customFields.email ?? '',
        name: customFields.name ?? '',
        phone: customFields.phone ?? '',
      });
      const res = await fetch('/api/marketplace/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          listingId: listing.id,
          quantity,
          addons: selectedAddons,
          customData: customFields,
          customerEmail: customFields.email,
          customerName: customFields.name || '',
          customerPhone: customFields.phone || '',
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
          <div className="relative overflow-hidden rounded-2xl bg-amber-50">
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
                          i === activeImage ? 'bg-amber-500 w-6' : 'bg-white/70 hover:bg-white w-2'
                        }`}
                        aria-label={`View image ${i + 1}`}
                        aria-pressed={i === activeImage}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="w-full aspect-[16/10] flex items-center justify-center bg-gradient-to-br from-amber-100 to-cyan-100">
                <span className="font-display font-bold text-6xl text-amber-200">📦</span>
              </div>
            )}
            {listing.featured && (
              <span className="absolute top-4 left-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                Featured
              </span>
            )}
            {listing.is_on_offer && (
              <span className="absolute top-4 right-4 bg-amber-500 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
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
                  className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100 transition-colors"
                >
                  {listing.category_name ?? listing.category_slug}
                </Link>
              )}
              {listing.listing_type && (
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200">
                  {listing.listing_type}
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-3xl md:text-4xl lg:text-5xl leading-tight tracking-tight">
              {listing.title}
            </h1>
            {hasDiscount && (
              <div className="mt-3 flex items-center gap-3">
                <span className="font-display font-bold text-3xl text-amber-600">{formatMoney(effectivePrice)}</span>
                <span className="text-xl text-muted line-through">{formatMoney(listing.normal_price)}</span>
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  -{discountPct}%
                </span>
              </div>
            )}
          </div>

          {/* Short Description */}
          <p className="text-lg text-muted leading-relaxed border-t border-amber-100 pt-6">
            {shortDescription}
          </p>

          {/* Full Description */}
          <div className="prose max-w-none">
            <div className="whitespace-pre-wrap leading-relaxed">{fullDescription}</div>
          </div>

          {/* Links & attachments */}
          {((listing.links && listing.links.length > 0) || (listing.attachments && listing.attachments.length > 0)) && (
            <div className="rounded-xl bg-white p-6 ring-1 ring-amber-100 space-y-4">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-amber-600">🔗</span> Links &amp; resources
              </h3>
              {listing.links && listing.links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {listing.links.map((l) => (
                    <a
                      key={`${l.url}-${l.label}`}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 transition-colors"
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
                        className="flex items-center justify-between gap-3 rounded-lg bg-amber-50/60 px-4 py-2.5 text-sm font-semibold text-ink ring-1 ring-amber-100 hover:ring-amber-300 transition-all"
                      >
                        <span className="min-w-0 truncate">📎 {a.name}</span>
                        <span className="shrink-0 text-xs font-bold text-amber-700">Download</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Instructions */}
          {listing.instructions && (
            <div className="rounded-xl bg-amber-50 p-6 ring-1 ring-amber-100">
              <h3 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
                <span className="text-amber-600">📋</span> Instructions
              </h3>
              <div className="whitespace-pre-wrap text-muted">{listing.instructions}</div>
            </div>
          )}

          {/* Delivery Info */}
          <div className="rounded-xl bg-white p-6 ring-1 ring-amber-100">
            <h3 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
              <span className="text-cyan-600">🚀</span> Delivery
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
          <div className="rounded-2xl bg-white ring-1 ring-amber-100 p-6 shadow-lg">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-muted">Unit price</span>
                <div className="flex items-baseline gap-2">
                  {hasDiscount && <span className="text-muted line-through">{formatMoney(listing.normal_price)}</span>}
                  <span className="font-display font-bold text-2xl text-amber-600">{formatMoney(effectivePrice)}</span>
                </div>
              </div>

              {/* Quantity Selector */}
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Quantity</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button" onClick={() => setQuantity((q) => Math.max(minQty, q - stepQty))}
                    disabled={quantity <= minQty}
                    className="w-10 h-10 rounded-lg bg-amber-50 ring-1 ring-amber-200 text-amber-600 font-bold hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.max(minQty, Math.min(maxQty, parseInt(e.target.value) || minQty));
                      setQuantity(val - (val % stepQty) + (val % stepQty === 0 ? 0 : stepQty));
                    }}
                    className="w-20 h-10 text-center text-lg font-bold bg-white ring-1 ring-amber-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400"
                    min={minQty}
                    max={maxQty}
                    step={stepQty}
                  />
                  <button
                    type="button" onClick={() => setQuantity((q) => Math.min(maxQty, q + stepQty))}
                    disabled={quantity >= maxQty}
                    className="w-10 h-10 rounded-lg bg-amber-50 ring-1 ring-amber-200 text-amber-600 font-bold hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    +
                  </button>
                  <span className="text-sm text-muted ml-auto">Available: {inStock ? availableStock : 0}</span>
                </div>
              </div>

              {/* Quantity-based price tiers */}
              {priceTiers.length > 0 && (
                <div className="border-t border-amber-100 pt-4">
                  <h4 className="font-semibold text-ink mb-2">Quantity pricing</h4>
                  <div className="overflow-hidden rounded-lg ring-1 ring-amber-100">
                    <table className="w-full text-sm">
                      <thead className="bg-amber-50 text-amber-800">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Quantity</th>
                          <th className="text-right px-3 py-2 font-semibold">Price per unit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {priceTiers.map((tier, i) => {
                          const active = quantity >= Number(tier.min) && (tier.max === null || tier.max === undefined || quantity <= Number(tier.max));
                          return (
                            <tr key={i} className={`${active ? 'bg-amber-50 font-semibold' : ''} ${i > 0 ? 'border-t border-amber-100' : ''}`}>
                              <td className="px-3 py-2">{tier.min}{tier.max === null || tier.max === undefined ? '+' : `–${tier.max}`}</td>
                              <td className="px-3 py-2 text-right text-amber-700">{formatMoney(Number(tier.price))}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-muted mt-2">Price per unit at quantity {quantity}: <span className="font-semibold text-amber-700">{formatMoney(effectivePrice)}</span></p>
                </div>
              )}

              {/* Addons */}
              {!!listing.addons?.length && (
                <div className="border-t border-amber-100 pt-4 space-y-3">
                  <h4 className="font-semibold text-ink">Add-ons</h4>
                  {listing.addons.map((addon) => (
                    <label key={addon.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-amber-50 ring-1 ring-amber-100 hover:ring-amber-300 transition-colors cursor-pointer">
                      <div>
                        <span className="font-medium">{addon.title}</span>
                        {addon.required && <span className="ml-2 text-xs text-amber-600 font-bold">Required</span>}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-display font-bold text-amber-600">{formatMoney(addon.price)}</span>
                        <input
                          type="checkbox"
                          checked={addon.required || selectedAddons.includes(addon.id)}
                          onChange={() => handleAddonToggle(addon.id)}
                          disabled={addon.required}
                          className="w-5 h-5 accent-amber-500"
                        />
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Customer Details */}
              <div className="border-t border-amber-100 pt-4 space-y-3">
                <h4 className="font-semibold text-ink">Your Details</h4>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1">
                    Email <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={customFields.email || ''}
                    onChange={(e) => handleCustomFieldChange('email', e.target.value)}
                    required
                    placeholder="you@example.com" autoComplete="email"
                    className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-ink mb-1">Name</label>
                    <input
                      type="text"
                      value={customFields.name || ''}
                      onChange={(e) => handleCustomFieldChange('name', e.target.value)}
                      placeholder="Your name" autoComplete="name"
                      className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-ink mb-1">Phone</label>
                    <input
                      type="tel"
                      value={customFields.phone || ''}
                      onChange={(e) => handleCustomFieldChange('phone', e.target.value)}
                      placeholder="080..." autoComplete="tel"
                      className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* Required Fields */}
              {!!listing.required_fields?.length && (
                <div className="border-t border-amber-100 pt-4 space-y-3">
                  <h4 className="font-semibold text-ink">Required Information</h4>
                  {listing.required_fields.map((field) => {
                    const value = customFields[field.key] || '';
                    const baseInput = "w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400";
                    return (
                      <div key={field.key}>
                        <label className="block text-sm font-medium text-ink mb-1">
                          {field.label} {field.required && <span className="text-amber-500">*</span>}
                        </label>
                        {field.type === 'select' && field.options ? (
                          <select
                            value={value}
                            onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                            required={field.required}
                            className={baseInput}
                          >
                            <option value="">Select…</option>
                            {field.options.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : field.type === 'radio' && field.options ? (
                          <div className="space-y-1.5" role="radiogroup" aria-label={field.label}>
                            {field.options.map((opt) => (
                              <label key={opt} className="flex items-center gap-2 rounded-lg bg-amber-50/50 px-3 py-2 text-sm ring-1 ring-amber-100 cursor-pointer">
                                <input
                                  type="radio"
                                  name={field.key}
                                  value={opt}
                                  checked={value === opt}
                                  onChange={() => handleCustomFieldChange(field.key, opt)}
                                  required={field.required}
                                  className="accent-amber-500"
                                />
                                {opt}
                              </label>
                            ))}
                          </div>
                        ) : field.type === 'checkbox' ? (
                          <label className="flex items-center gap-2 rounded-lg bg-amber-50/50 px-3 py-2 text-sm ring-1 ring-amber-100 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={value === 'Yes'}
                              onChange={(e) => handleCustomFieldChange(field.key, e.target.checked ? 'Yes' : '')}
                              required={field.required}
                              className="accent-amber-500"
                            />
                            {field.label}
                          </label>
                        ) : field.type === 'textarea' ? (
                          <textarea
                            value={value}
                            onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                            required={field.required}
                            rows={3}
                            className={baseInput}
                          />
                        ) : field.type === 'file' || field.type === 'image' || field.type === 'video' ? (
                          <div className="space-y-2">
                            <input
                              type="file"
                              accept={field.type === 'image' ? 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif' : field.type === 'video' ? 'video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v' : undefined}
                              required={field.required && !value}
                              disabled={uploadingField === field.key}
                              onChange={(e) => { const files = e.target.files; void handleQuestionFile(field.key, files, field.type === 'image' || field.type === 'video' ? field.type : 'file'); }}
                              className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-accent"
                            />
                            <p className="text-[11px] text-muted">
                              {field.type === 'image' ? 'Images up to 10MB (JPG, PNG, WebP, GIF, AVIF, BMP, HEIC; no SVG).' : field.type === 'video' ? 'Videos up to 25MB (MP4, WebM, MOV, OGG).' : 'Images (no SVG), videos, PDFs, ZIP, EPUB or Office documents.'}
                            </p>
                            {uploadingField === field.key && <p className="text-xs font-semibold text-accent">Uploading…</p>}
                            {value && (
                              <div className="rounded-xl bg-paper p-2.5 ring-1 ring-line">
                                {field.type === 'image' || /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)(\?|$)/i.test(value) ? (
                                  <img src={value} alt={`Uploaded preview for ${field.label}`} className="max-h-48 w-full rounded-lg object-contain" />
                                ) : field.type === 'video' || /\.(mp4|m4v|webm|mov|ogv|ogg)(\?|$)/i.test(value) ? (
                                  <video src={value} controls playsInline preload="metadata" className="max-h-64 w-full rounded-lg bg-black" />
                                ) : null}
                                <p className="mt-2 flex items-center gap-2 text-xs text-success">
                                  ✓ Uploaded
                                  <a href={value} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Open file</a>
                                </p>
                              </div>
                            )}
                          </div>
                        ) : (
                          <input
                            type={field.type === 'phone' ? 'tel' : field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'}
                            value={value}
                            onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                            required={field.required}
                            placeholder={field.type === 'date' ? '' : field.label}
                            className={baseInput}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Total */}
              <div className="border-t border-amber-200 pt-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-amber-600">{formatMoney(calculateTotal())}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                {listing.negotiation_enabled ? (
                  <>
                    <NegotiationClient
                      listingId={listing.id}
                      listingTitle={listing.title}
                      listingPrice={effectivePrice}
                      onNegotiationAccepted={() => setNegotiationAccepted(true)}
                    />
                    {negotiationAccepted && (
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        disabled={loading || !inStock}
                        className="w-full py-3.5 rounded-xl text-base font-bold bg-gradient-cta text-white disabled:opacity-50 hover:opacity-90 transition-all shadow-card"
                      >
                        {loading ? 'Adding…' : addedToCart ? 'Add Another to Cart' : 'Add to Cart at Agreed Price'}
                      </button>
                    )}
                    {!negotiationAccepted && (
                      <p className="text-center text-xs text-muted">
                        Negotiate your price with the admin before adding to cart.
                      </p>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={loading || !inStock}
                    className="w-full py-3.5 rounded-xl text-base font-bold bg-gradient-cta text-white disabled:opacity-50 hover:opacity-90 transition-all shadow-card"
                  >
                    {loading ? 'Adding…' : addedToCart ? 'Add Another to Cart' : 'Add to Cart'}
                  </button>
                )}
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

              {cartMessage && (
                <div className={`mt-3 p-3 rounded-lg text-sm font-medium ${
                  cartMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                }`}>
                  {cartMessage.text}
                </div>
              )}

              {/* Trust Signals */}
              <div className="mt-6 pt-6 border-t border-amber-100 space-y-3">
                <div className="flex items-center gap-3 text-sm text-muted">
                  <span className="text-amber-500">🔒</span>
                  <span>Secure Paystack checkout</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted">
                  <span className="text-emerald-500">⚡</span>
                  <span>Instant digital delivery</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted">
                  <span className="text-cyan-500">🛡️</span>
                  <span>30-day access guarantee</span>
                </div>
              </div>
            </div>
          </div>

          {/* Related Listings */}
          {related.length > 0 && (
            <div className="rounded-2xl bg-white ring-1 ring-amber-100 p-6">
              <h3 className="font-display font-bold text-lg mb-4">You may also like</h3>
              <div className="space-y-3">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/marketplace/${item.slug}`}
                    className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 hover:bg-amber-100 transition-colors"
                  >
                    <img src={item.images[0] ?? '/placeholder.svg'} alt="" className="w-12 h-12 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{item.title}</p>
                      <p className="font-display font-bold text-sm text-amber-600">{formatMoney(item.discounted_price ?? item.normal_price)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
        </Reveal>
      </div>
    </div>
  );
}