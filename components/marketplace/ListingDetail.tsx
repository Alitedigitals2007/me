'use client';

import { useState } from 'react';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import type { DomainHostingItem, ListingTypeConfig, MarketplaceListing } from '@/lib/types';
import { formatMoney } from '@/lib/utils';
import PurchaseFlow from '@/components/marketplace/PurchaseFlow';

interface ListingDetailProps {
  listing: MarketplaceListing;
  related: MarketplaceListing[];
  inventory?: DomainHostingItem[];
}

const TYPE_LABELS: Record<string, string> = {
  course: 'Course',
  digital_product: 'Digital Product',
  configurable_package: 'Configurable Package',
  quantity_service: 'Quantity-Based Service',
  token: 'Token / Scratch Card',
  simple_product: 'Simple Product',
  advertising: 'Advertising',
  ad: 'Advertising',
  ads: 'Advertising',
  product: 'Simple Product',
  digital: 'Digital Product',
  physical: 'Simple Product',
  service: 'Quantity-Based Service',
  package: 'Configurable Package',
  other: 'Simple Product',
};

export default function ListingDetail({ listing, related, inventory = [] }: ListingDetailProps) {
  const [activeImage, setActiveImage] = useState(0);

  const packages = Array.isArray(listing.packages) ? listing.packages : [];
  const typeConfig = (listing.type_config ?? {}) as ListingTypeConfig;
  const isAdvertising = listing.listing_type === 'advertising';
  const adTypes =
    isAdvertising && Array.isArray(typeConfig.ad_types)
      ? typeConfig.ad_types.filter((t) => t && Array.isArray(t.durations) && t.durations.length > 0)
      : [];
  const adPrices = adTypes.flatMap((t) => t.durations.map((d) => Number(d.price) || 0));
  const adMinPrice = adPrices.length ? Math.min(...adPrices) : null;
  const adDurationTotal = adTypes.reduce((sum, t) => sum + t.durations.length, 0);
  const quoteRequired = listing.quote_required === true;
  const priceTiers = [...(Array.isArray(listing.price_tiers) ? listing.price_tiers : [])].sort((a, b) => Number(a.min) - Number(b.min));
  const defaultPkg = packages.find((p) => p.is_default) ?? packages[0] ?? null;
  const basePrice = defaultPkg
    ? Number(defaultPkg.price) || 0
    : isAdvertising && adMinPrice !== null
      ? adMinPrice
      : Number(listing.discounted_price ?? listing.normal_price) || 0;
  const hasDiscount = !defaultPkg && !isAdvertising && listing.discounted_price != null && Number(listing.discounted_price) < Number(listing.normal_price);
  const discountPct = hasDiscount ? Math.round((1 - Number(listing.discounted_price) / Number(listing.normal_price)) * 100) : 0;
  const deliveryConfig = (listing.delivery_config ?? {}) as Record<string, unknown>;
  const typeLabel = TYPE_LABELS[listing.listing_type] ?? listing.listing_type;

  const shortDescription = listing.short_description?.trim() ||
    `Get ${listing.title} from ALITE Marketplace${listing.category_name ? ` in ${listing.category_name}` : ''}. Review the pricing, options and delivery details, then complete your purchase securely.`;
  const fullDescription = listing.full_description?.trim() ||
    `${listing.title} is available through ALITE Marketplace. Choose your package and any available options, submit the information needed for delivery, and complete checkout securely. Order details and delivery updates will be available on your order tracking page.`;

  const allowedDomains = inventory.filter((i) => {
    if (i.kind !== 'domain' || !i.is_active || i.status !== 'available') return false;
    const ids = Array.isArray(typeConfig.domain_ids) ? typeConfig.domain_ids.map(Number) : [];
    return ids.includes(i.id);
  });
  const allowedHosting = inventory.filter((i) => {
    if (i.kind !== 'hosting' || !i.is_active || i.status !== 'available') return false;
    const ids = Array.isArray(typeConfig.hosting_ids) ? typeConfig.hosting_ids.map(Number) : [];
    return ids.includes(i.id);
  });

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

      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-10 lg:gap-14 items-start">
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
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-cyan-accent/10 text-cyan-accent ring-1 ring-cyan-accent/20">
                {typeLabel}
              </span>
              {listing.sku && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold text-muted bg-paper ring-1 ring-line">
                  SKU: {listing.sku}
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-3xl md:text-4xl lg:text-5xl leading-tight tracking-tight">
              {listing.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {quoteRequired ? (
                <span className="font-display font-bold text-2xl text-accent">Request a quote</span>
              ) : (
                <>
                  {(packages.length > 1 || (isAdvertising && adDurationTotal > 1)) && <span className="text-sm font-semibold text-muted">From</span>}
                  {hasDiscount && <span className="text-xl text-muted line-through">{formatMoney(listing.normal_price)}</span>}
                  <span className="font-display font-bold text-3xl text-accent">{formatMoney(basePrice)}</span>
                  {hasDiscount && (
                    <span className="px-3 py-1 rounded-full text-sm font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                      -{discountPct}%
                    </span>
                  )}
                  {defaultPkg && defaultPkg.billing_interval !== 'one-time' && (
                    <span className="text-sm font-semibold text-muted">/ {defaultPkg.billing_interval.replace('one-time', '')}</span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Short Description */}
          <p className="text-lg text-muted leading-relaxed border-t border-line pt-6">
            {shortDescription}
          </p>

          {/* Full Description */}
          <div className="prose max-w-none">
            <div className="whitespace-pre-wrap leading-relaxed">{fullDescription}</div>
          </div>

          {/* Type-specific details */}
          {listing.listing_type === 'course' && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-4">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-accent">🎓</span> Course details
              </h3>
              <dl className="grid sm:grid-cols-2 gap-3 text-sm">
                {typeConfig.duration && (
                  <div className="rounded-lg bg-paper p-3 ring-1 ring-line">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">Duration</dt>
                    <dd className="mt-1 font-semibold">{typeConfig.duration}</dd>
                  </div>
                )}
                <div className="rounded-lg bg-paper p-3 ring-1 ring-line">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">Delivery method</dt>
                  <dd className="mt-1 font-semibold">
                    {typeConfig.delivery_mode === 'link' ? 'External course link' : typeConfig.delivery_mode === 'both' ? 'Files and external links' : 'Downloadable course files'}
                  </dd>
                </div>
              </dl>
              {Array.isArray(typeConfig.learning_outcomes) && typeConfig.learning_outcomes.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">What you will learn</p>
                  <ul className="space-y-1.5 text-sm">
                    {typeConfig.learning_outcomes.map((o, i) => <li key={i} className="flex gap-2"><span className="text-accent">✓</span><span>{o}</span></li>)}
                  </ul>
                </div>
              )}
              {Array.isArray(typeConfig.requirements) && typeConfig.requirements.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Requirements</p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-muted">
                    {typeConfig.requirements.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {listing.listing_type === 'digital_product' && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-lg flex items-center gap-2">
                  <span className="text-accent">💾</span> Product details
                </h3>
                {typeConfig.version && (
                  <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-bold text-muted ring-1 ring-line">v{typeConfig.version}</span>
                )}
              </div>
              {Array.isArray(typeConfig.features) && typeConfig.features.length > 0 && (
                <ul className="space-y-1.5 text-sm">
                  {typeConfig.features.map((f, i) => <li key={i} className="flex gap-2"><span className="text-accent">✓</span><span>{f}</span></li>)}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {typeConfig.demo_url && (
                  <a href={typeConfig.demo_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-paper px-4 py-2 text-xs font-bold text-ink ring-1 ring-line hover:ring-accent/40">
                    Live preview ↗
                  </a>
                )}
                {typeConfig.documentation_url && (
                  <a href={typeConfig.documentation_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-paper px-4 py-2 text-xs font-bold text-ink ring-1 ring-line hover:ring-accent/40">
                    Documentation ↗
                  </a>
                )}
              </div>
              {typeConfig.installation_instructions && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted mb-1.5">Installation instructions</p>
                  <p className="whitespace-pre-wrap text-sm text-muted">{typeConfig.installation_instructions}</p>
                </div>
              )}
              <p className="text-xs text-muted">
                {typeConfig.delivery_mode === 'link' ? 'After payment you receive a secure download link.' : typeConfig.delivery_mode === 'both' ? 'After payment you receive secure download files and links.' : 'After payment you receive secure download files.'}
              </p>
            </div>
          )}

          {listing.listing_type === 'quantity_service' && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-3">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-accent">🧮</span> Pricing by quantity
              </h3>
              <p className="text-sm text-muted">
                {typeConfig.pricing_model === 'per_unit'
                  ? `Priced per unit at ${formatMoney(Number(listing.discounted_price ?? listing.normal_price) || 0)}.`
                  : `Priced per person at ${formatMoney(Number(listing.discounted_price ?? listing.normal_price) || 0)}. Total = quantity × price per person.`}
                {listing.quantity_settings?.min ? ` Minimum quantity: ${listing.quantity_settings.min}.` : ''}
                {listing.quantity_settings?.max ? ` Maximum quantity: ${listing.quantity_settings.max}.` : ''}
              </p>
              {priceTiers.length > 0 && (
                <div className="overflow-hidden rounded-lg ring-1 ring-line">
                  <table className="w-full text-sm">
                    <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-3 py-2">Quantity</th>
                        <th className="px-3 py-2 text-right">Price per {typeConfig.pricing_model === 'per_unit' ? 'unit' : 'person'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {priceTiers.map((t, i) => (
                        <tr key={i} className="border-t border-line">
                          <td className="px-3 py-2">{t.min}{t.max === null || t.max === undefined ? '+' : `–${t.max}`}</td>
                          <td className="px-3 py-2 text-right font-semibold text-accent">{formatMoney(Number(t.price))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(typeConfig.allow_spreadsheet || typeConfig.spreadsheet_required || (typeConfig.required_columns && typeConfig.required_columns.length > 0)) && (
                <p className="text-xs text-muted">
                  Spreadsheet uploads are supported for larger groups
                  {typeConfig.accepted_types?.length ? ` (${typeConfig.accepted_types.join(', ')})` : ''}.
                  {typeConfig.required_columns?.length ? ` Required columns: ${typeConfig.required_columns.join(', ')}.` : ''}
                </p>
              )}
            </div>
          )}

          {listing.listing_type === 'configurable_package' && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-2">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-accent">🧩</span> Configurable package
              </h3>
              <p className="text-sm text-muted">
                Choose your package, select a domain and hosting option, add any optional services, then fill in your details and complete your purchase.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-muted">
                {packages.length > 0 && <span className="rounded-full bg-paper px-2.5 py-1 ring-1 ring-line">{packages.length} package option{packages.length === 1 ? '' : 's'}</span>}
                {allowedDomains.length > 0 && <span className="rounded-full bg-paper px-2.5 py-1 ring-1 ring-line">{allowedDomains.length} domain option{allowedDomains.length === 1 ? '' : 's'}</span>}
                {allowedHosting.length > 0 && <span className="rounded-full bg-paper px-2.5 py-1 ring-1 ring-line">{allowedHosting.length} hosting option{allowedHosting.length === 1 ? '' : 's'}</span>}
                {(listing.addons?.length ?? 0) > 0 && <span className="rounded-full bg-paper px-2.5 py-1 ring-1 ring-line">{listing.addons.length} add-on{listing.addons.length === 1 ? '' : 's'}</span>}
              </div>
            </div>
          )}

          {isAdvertising && adTypes.length > 0 && (
            <div className="rounded-xl bg-card p-6 ring-1 ring-line space-y-4">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <span className="text-accent">📣</span> Advertising options
              </h3>
              <p className="text-sm text-muted">
                Choose an ad type and how many days to run it. Prices vary by ad type and duration.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {adTypes.map((t) => (
                  <div key={t.id} className="rounded-xl bg-paper p-4 ring-1 ring-line">
                    <p className="font-semibold text-ink">{t.name}</p>
                    {t.description && <p className="mt-1 text-xs text-muted">{t.description}</p>}
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {t.durations.map((d) => (
                        <li key={`${t.id}-${d.days}`} className="flex justify-between gap-3">
                          <span className="text-muted">{d.label || `${d.days} day${Number(d.days) === 1 ? '' : 's'}`}</span>
                          <span className="font-semibold text-accent whitespace-nowrap">{formatMoney(Number(d.price) || 0)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {typeConfig.delivery_note && (
            <div className="rounded-xl bg-paper p-5 ring-1 ring-line text-sm text-muted">
              <span className="font-semibold text-ink">Delivery: </span>{typeConfig.delivery_note}
            </div>
          )}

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
                        <span className="shrink-0 text-xs font-bold text-accent">Open</span>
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
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Notes</dt>
                  <dd className="font-semibold text-right">{String(deliveryConfig.instructions)}</dd>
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
                  <span className="text-muted">{packages.length ? 'Package price' : 'Price'}</span>
                  <div className="flex items-baseline gap-2">
                    {quoteRequired ? (
                      <span className="font-display font-bold text-xl text-accent">Request a quote</span>
                    ) : (
                      <>
                        {hasDiscount && <span className="text-muted line-through">{formatMoney(listing.normal_price)}</span>}
                        <span className="font-display font-bold text-2xl text-accent">{formatMoney(basePrice)}</span>
                      </>
                    )}
                  </div>
                </div>
                {!quoteRequired && (packages.length > 0 || defaultPkg?.billing_interval !== 'one-time') && (
                  <p className="text-xs text-muted">
                    {defaultPkg ? `${defaultPkg.name}${defaultPkg.billing_interval !== 'one-time' ? ` · billed ${defaultPkg.billing_interval}` : ''}` : 'Select options to see your total.'}
                  </p>
                )}
                {!quoteRequired && (
                  <p className="text-xs text-muted">Select a package, fill in your details, then complete your purchase — no cart needed.</p>
                )}
              </div>
            </div>

            {/* Direct purchase flow (no add-to-cart) */}
            <PurchaseFlow listing={listing} inventory={inventory} />

            {/* Trust Signals */}
            <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-accent">🔒</span>
                <span>Secure Paystack checkout</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-emerald-500">⚡</span>
                <span>Instant digital delivery after payment</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="text-cyan-accent">🛡️</span>
                <span>Protected delivery links &amp; order tracking</span>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Related Listings */}
        {related.length > 0 && (
          <div className="rounded-2xl bg-card ring-1 ring-line p-6">
            <h3 className="font-display font-bold text-lg mb-4">You may also like</h3>
            <div className="grid sm:grid-cols-2 gap-3">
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
