import type { Metadata } from 'next';
import Link from 'next/link';
import { getRateCardServices } from '@/lib/marketplace';
import { formatMoney, siteUrl } from '@/lib/utils';
import PrintButton from '@/components/marketplace/PrintButton';
import type { ListingTypeConfig, MarketplaceListing } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Services Rate Card | ALITE',
  description: 'Transparent rates for ALITE services — websites, advertising, academic support, digital products and courses.',
};

type RateCardListing = MarketplaceListing & {
  category_name?: string | null;
  category_slug?: string | null;
  subcategory_name?: string | null;
  subcategory_slug?: string | null;
  effective_price?: number | string | null;
  is_on_offer?: boolean | null;
};

function adOptionsOf(listing: RateCardListing) {
  if (listing.listing_type !== 'advertising') return [];
  const cfg = (listing.type_config ?? {}) as ListingTypeConfig;
  if (!Array.isArray(cfg.ad_types)) return [];
  return cfg.ad_types.filter((t) => t && Array.isArray(t.durations) && t.durations.length > 0);
}

function priceSummary(listing: RateCardListing): { main: string; note: string | null } {
  const adTypes = adOptionsOf(listing);
  const adPrices = adTypes
    .flatMap((t) => t.durations.map((d) => Number(d.price)))
    .filter((n) => Number.isFinite(n) && n >= 0);
  if (adTypes.length && adPrices.length) {
    const min = Math.min(...adPrices);
    const max = Math.max(...adPrices);
    return {
      main: min !== max ? `From ${formatMoney(min)}` : formatMoney(min),
      note: `Priced by ad type & duration (${adTypes.length} type${adTypes.length === 1 ? '' : 's'})`,
    };
  }

  const normal = Number(listing.normal_price) || 0;
  const tiers = Array.isArray(listing.price_tiers) ? listing.price_tiers : [];
  if (normal <= 0 && !tiers.length) return { main: 'Request a quote', note: null };

  const validTiers = tiers.map((t) => Number(t.price)).filter((n) => Number.isFinite(n) && n > 0);
  if (validTiers.length) {
    const min = Math.min(...validTiers);
    const max = Math.max(...validTiers);
    if (min !== max) {
      return {
        main: `${formatMoney(min)} – ${formatMoney(max)}`,
        note: `Quantity-based pricing (${tiers.length} tiers)`,
      };
    }
    return { main: `From ${formatMoney(min)}`, note: 'Quantity-based pricing' };
  }

  const discounted = listing.discounted_price;
  const hasDiscount = discounted !== null && discounted !== undefined && Number(discounted) < normal;
  if (hasDiscount) {
    return {
      main: formatMoney(Number(discounted)),
      note: `was ${formatMoney(normal)}`,
    };
  }
  return { main: formatMoney(normal), note: null };
}

export default async function RateCardPage() {
  let services: RateCardListing[] = [];
  let loadError = false;
  try {
    services = (await getRateCardServices()) as RateCardListing[];
  } catch (e) {
    console.error('rate card load', e);
    loadError = true;
  }

  const groups = new Map<string, RateCardListing[]>();
  for (const s of services) {
    const key = s.category_name || 'Other Services';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }

  const printedOn = new Date().toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:py-16 print:max-w-none print:px-0 print:py-0">
      {/* Print-only header */}
      <div className="hidden print:block mb-6 border-b-2 border-black pb-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em]">ALITE</p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">Services Rate Card</h1>
          </div>
          <div className="text-right text-[11px] leading-relaxed">
            <p className="font-semibold">Printed: {printedOn}</p>
            <p>WhatsApp: 0915 468 1851</p>
            <p>{siteUrl().replace(/^https?:\/\//, '')}</p>
          </div>
        </div>
        <p className="mt-2 text-[11px]">
          Clear, up-to-date rates for websites, advertising, academic support, digital products and courses.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600">ALITE Services</p>
          <h1 className="mt-2 font-display text-3xl md:text-5xl font-extrabold tracking-tight">Services Rate Card</h1>
          <p className="mt-3 max-w-2xl text-muted">
            Clear, up-to-date rates for websites, advertising, academic support, digital products and courses.
            Need something custom? Request a quote and we&apos;ll respond with a tailored price.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <PrintButton />
          <Link href="/marketplace" className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-sm font-bold text-white">
            Browse Marketplace
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="mt-8 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          The rate card is temporarily unavailable. Please try again shortly or contact us for a quote.
        </div>
      )}

      {!loadError && services.length === 0 && (
        <div className="mt-10 rounded-2xl bg-white p-10 text-center ring-1 ring-amber-100">
          <p className="text-4xl mb-3">📋</p>
          <h2 className="font-display font-bold text-xl">Rate card coming soon</h2>
          <p className="mt-2 text-muted">No public rates have been published yet. Contact us for a tailored quote.</p>
          <Link href="/contact" className="mt-4 inline-block rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-white">
            Request a quote
          </Link>
        </div>
      )}

      <div className="mt-10 space-y-12 print:mt-4 print:space-y-6">
        {[...groups.entries()].map(([category, items]) => (
          <section key={category}>
            <div className="flex items-end justify-between gap-3 border-b-2 border-amber-200 pb-3">
              <h2 className="font-display font-bold text-2xl tracking-tight">{category}</h2>
              <span className="text-xs font-semibold uppercase tracking-widest text-muted">
                {items.length} service{items.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-2 print:mt-3 print:gap-3">
              {items.map((item) => {
                const { main, note } = priceSummary(item);
                const custom = main === 'Request a quote';
                const addons = Array.isArray(item.addons) ? item.addons : [];
                const tiers = Array.isArray(item.price_tiers) ? item.price_tiers : [];
                const adTypes = adOptionsOf(item);
                const hasOffer = item.is_on_offer || (item.discounted_price != null && Number(item.discounted_price) < Number(item.normal_price));
                return (
                  <article key={item.id} className="flex flex-col rounded-2xl bg-white p-6 ring-1 ring-amber-100 hover:ring-amber-300 transition-colors break-inside-avoid">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          {item.subcategory_name && (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-700 ring-1 ring-amber-200">
                              {item.subcategory_name}
                            </span>
                          )}
                          {item.featured && (
                            <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cyan-700 ring-1 ring-cyan-200">
                              Featured
                            </span>
                          )}
                          {hasOffer && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-700 ring-1 ring-emerald-200">
                              Offer
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 font-display font-bold text-lg leading-snug">{item.title}</h3>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-display font-extrabold ${custom ? 'text-base text-cyan-700' : 'text-xl text-amber-600'}`}>{main}</p>
                        {note && <p className="text-xs text-muted">{note}</p>}
                      </div>
                    </div>

                    {(item.short_description || item.rate_card_note) && (
                      <p className="mt-3 text-sm text-muted leading-relaxed">
                        {item.rate_card_note || item.short_description}
                      </p>
                    )}

                    {tiers.length > 0 && (
                      <div className="mt-4 overflow-hidden rounded-lg ring-1 ring-amber-100">
                        <table className="w-full text-xs">
                          <thead className="bg-amber-50 text-amber-800">
                            <tr>
                              <th className="px-3 py-1.5 text-left font-semibold">Quantity</th>
                              <th className="px-3 py-1.5 text-right font-semibold">Rate per unit</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tiers.map((t, i) => (
                              <tr key={i} className={i > 0 ? 'border-t border-amber-100' : ''}>
                                <td className="px-3 py-1.5">{t.min}{t.max === null || t.max === undefined ? '+' : `–${t.max}`}</td>
                                <td className="px-3 py-1.5 text-right font-semibold text-amber-700">
                                  {Number(t.price) > 0 ? formatMoney(Number(t.price)) : 'Request a quote'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {adTypes.length > 0 && (
                      <div className="mt-4 space-y-2">
                        {adTypes.map((t) => (
                          <div key={t.id} className="overflow-hidden rounded-lg ring-1 ring-amber-100">
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 px-3 py-1.5">
                              <span className="text-xs font-bold text-amber-800">{t.name}</span>
                              {t.description && <span className="text-[11px] text-amber-700/80">{t.description}</span>}
                            </div>
                            <table className="w-full text-xs">
                              <tbody>
                                {t.durations.map((d, i) => (
                                  <tr key={`${t.id}-${d.days}`} className={i > 0 ? 'border-t border-amber-100' : ''}>
                                    <td className="px-3 py-1.5">{d.label || `${d.days} day${Number(d.days) === 1 ? '' : 's'}`}</td>
                                    <td className="px-3 py-1.5 text-right font-semibold text-amber-700">{formatMoney(Number(d.price) || 0)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </div>
                    )}

                    {addons.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-bold uppercase tracking-widest text-muted mb-1.5">Optional add-ons</p>
                        <ul className="space-y-1 text-sm">
                          {addons.map((a) => (
                            <li key={a.id} className="flex justify-between gap-3">
                              <span>{a.title}{a.required ? ' (required)' : ''}</span>
                              <span className="font-semibold text-amber-700">{formatMoney(Number(a.price))}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="mt-auto pt-5 flex flex-wrap gap-2 print:hidden">
                      <Link
                        href={`/marketplace/${item.slug}`}
                        className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-sm font-bold text-white"
                      >
                        {custom ? 'Discuss requirements' : 'Order now'}
                      </Link>
                      {custom && (
                        <Link href={`/contact?service=${encodeURIComponent(item.slug)}`} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-50">
                          Request a quote
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-14 rounded-2xl bg-gradient-to-r from-amber-50 to-cyan-50 p-6 ring-1 ring-amber-100 text-center print:hidden">
        <h2 className="font-display font-bold text-xl">Need a custom package?</h2>
        <p className="mt-1 text-sm text-muted">Tell us what you need and we&apos;ll put together a tailored quote.</p>
        <Link href="/contact" className="mt-4 inline-flex rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-white">
          Contact ALITE
        </Link>
      </div>

      {/* Print-only footer */}
      <div className="hidden print:block mt-6 border-t border-black pt-2 text-[10px] leading-relaxed">
        <p>
          ALITE Services Rate Card — printed {printedOn}. Prices may change without notice; confirm current rates on
          the marketplace or via WhatsApp 0915 468 1851 before payment.
        </p>
      </div>
    </div>
  );
}
