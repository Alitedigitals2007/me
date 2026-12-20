'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';
import type { MarketplaceListing } from '@/lib/types';

type WebsiteListing = MarketplaceListing & {
  subcategory_slug?: string | null;
  subcategory_name?: string | null;
};

const HOSTING_SLUG = 'hosting-plans';
const DOMAIN_SLUG = 'domain-registration';
const ADDON_SLUG = 'website-addons';

function unitPrice(listing: WebsiteListing) {
  return Number(listing.discounted_price ?? listing.normal_price) || 0;
}

export default function WebsiteConfigurator({ listings }: { listings: WebsiteListing[] }) {
  const extras = new Set([HOSTING_SLUG, DOMAIN_SLUG, ADDON_SLUG]);
  const packageListings = listings.filter((l) => !extras.has(l.subcategory_slug ?? ''));
  const hostingListings = listings.filter((l) => l.subcategory_slug === HOSTING_SLUG);
  const domainListings = listings.filter((l) => l.subcategory_slug === DOMAIN_SLUG);
  const addonListings = listings.filter((l) => l.subcategory_slug === ADDON_SLUG);

  const types = useMemo(() => {
    const map = new Map<string, { slug: string; name: string }>();
    for (const l of packageListings) {
      const slug = l.subcategory_slug || 'custom-websites';
      if (!map.has(slug)) map.set(slug, { slug, name: l.subcategory_name || 'Custom Websites' });
    }
    return [...map.values()];
  }, [packageListings]);

  const [websiteType, setWebsiteType] = useState('');
  const [packageId, setPackageId] = useState<number | null>(null);
  const [hostingId, setHostingId] = useState<number | null>(null);
  const [domainChoice, setDomainChoice] = useState<'none' | 'existing' | number>('none');
  const [existingDomain, setExistingDomain] = useState('');
  const [preferredDomain, setPreferredDomain] = useState('');
  const [addonIds, setAddonIds] = useState<number[]>([]);
  const [projectName, setProjectName] = useState('');
  const [projectDetails, setProjectDetails] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredPackages = websiteType
    ? packageListings.filter((l) => (l.subcategory_slug || 'custom-websites') === websiteType)
    : packageListings;

  const selectedPackage = packageListings.find((l) => l.id === packageId) ?? null;
  const selectedHosting = hostingListings.find((l) => l.id === hostingId) ?? null;
  const selectedDomain = typeof domainChoice === 'number' ? domainListings.find((l) => l.id === domainChoice) ?? null : null;
  const selectedAddons = addonListings.filter((l) => addonIds.includes(l.id));

  const lineItems: { listing: WebsiteListing; label: string; detail?: string }[] = [];
  if (selectedPackage) lineItems.push({ listing: selectedPackage, label: selectedPackage.title, detail: 'Website package' });
  if (selectedHosting) lineItems.push({ listing: selectedHosting, label: selectedHosting.title, detail: 'Hosting plan' });
  if (selectedDomain) lineItems.push({ listing: selectedDomain, label: selectedDomain.title, detail: 'Domain registration' });
  for (const a of selectedAddons) lineItems.push({ listing: a, label: a.title, detail: 'Add-on / optional service' });

  const total = lineItems.reduce((sum, item) => sum + unitPrice(item.listing), 0);
  const hostingOrDomainTotal = lineItems
    .filter((i) => [HOSTING_SLUG, DOMAIN_SLUG].includes(i.listing.subcategory_slug ?? ''))
    .reduce((s, i) => s + unitPrice(i.listing), 0);

  const toggleAddon = (id: number) => {
    setAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async () => {
    setError(null);
    if (!selectedPackage) {
      setError('Please choose a website package to continue.');
      return;
    }
    if (!contactName.trim() || !contactEmail.trim()) {
      setError('Please enter your name and email address.');
      return;
    }
    if (!projectDetails.trim()) {
      setError('Please tell us a little about your project.');
      return;
    }
    setBusy(true);
    try {
      const configSummary = {
        website_type: types.find((t) => t.slug === websiteType)?.name ?? '',
        package: selectedPackage.title,
        hosting: selectedHosting?.title ?? 'None selected',
        domain: selectedDomain?.title ?? (domainChoice === 'existing' ? `Existing: ${existingDomain}` : preferredDomain ? `Preferred: ${preferredDomain}` : 'None'),
        addons: selectedAddons.map((a) => a.title),
        project_name: projectName,
        contact_name: contactName,
        contact_email: contactEmail,
        contact_phone: contactPhone,
        project_details: projectDetails,
      };

      const addItem = async (listing: WebsiteListing, quantity: number, extra?: Record<string, unknown>) => {
        const res = await fetch('/api/marketplace/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add',
            listingId: listing.id,
            quantity,
            addons: [],
            customData: extra ?? {},
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Could not add ${listing.title} to cart`);
      };

      await addItem(selectedPackage, 1, configSummary);
      if (selectedHosting) await addItem(selectedHosting, 1, { for_project: projectName });
      if (selectedDomain) await addItem(selectedDomain, 1, { domain_preference: preferredDomain });
      for (const a of selectedAddons) await addItem(a, 1, { for_project: projectName });

      window.location.href = '/marketplace/cart';
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build your package.');
      setBusy(false);
    }
  };

  if (!listings.length) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-amber-100">
        <p className="text-4xl mb-3">🌐</p>
        <h2 className="font-display font-bold text-xl">Website packages are being updated</h2>
        <p className="mt-2 text-muted">No website packages are published right now. Browse the marketplace or request a quote.</p>
        <div className="mt-4 flex justify-center gap-3">
          <Link href="/marketplace?category=website-solutions" className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-white">Browse Websites</Link>
          <Link href="/contact" className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-amber-700 ring-1 ring-amber-200">Request a quote</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-8 items-start">
      <div className="space-y-6">
        {/* Step 1 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">1. Website type</h2>
          <p className="text-sm text-muted mt-1">What kind of website do you need?</p>
          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            {types.map((t) => (
              <button
                type="button"
                key={t.slug}
                onClick={() => { setWebsiteType(t.slug); setPackageId(null); }}
                className={`rounded-xl px-4 py-3 text-left text-sm font-semibold ring-1 transition-colors ${websiteType === t.slug ? 'bg-amber-50 ring-amber-400 text-amber-800' : 'bg-white ring-amber-100 hover:ring-amber-300'}`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </section>

        {/* Step 2 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">2. Website package</h2>
          <p className="text-sm text-muted mt-1">Choose a package that fits your needs.</p>
          <div className="mt-4 space-y-3">
            {filteredPackages.map((l) => (
              <label key={l.id} className={`flex items-start gap-3 rounded-xl p-4 ring-1 cursor-pointer transition-colors ${packageId === l.id ? 'bg-amber-50 ring-amber-400' : 'bg-white ring-amber-100 hover:ring-amber-300'}`}>
                <input type="radio" name="package" checked={packageId === l.id} onChange={() => setPackageId(l.id)} className="mt-1 accent-amber-500" />
                <div className="flex-1">
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold">{l.title}</span>
                    <span className="font-display font-bold text-amber-600 whitespace-nowrap">{unitPrice(l) > 0 ? formatMoney(unitPrice(l)) : 'Request a quote'}</span>
                  </div>
                  {l.short_description && <p className="text-sm text-muted mt-1">{l.short_description}</p>}
                </div>
              </label>
            ))}
            {!filteredPackages.length && <p className="text-sm text-muted">No packages in this type yet — choose another type or contact us for a custom quote.</p>}
          </div>
        </section>

        {/* Step 3 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">3. Hosting plan <span className="text-sm font-normal text-muted">(optional)</span></h2>
          <div className="mt-4 space-y-3">
            <label className={`flex items-center gap-3 rounded-xl p-3 ring-1 cursor-pointer ${hostingId === null ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
              <input type="radio" name="hosting" checked={hostingId === null} onChange={() => setHostingId(null)} className="accent-amber-500" />
              <span className="text-sm font-medium">No hosting for now / I&apos;ll provide my own</span>
            </label>
            {hostingListings.map((l) => (
              <label key={l.id} className={`flex items-center justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${hostingId === l.id ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
                <span className="flex items-center gap-3">
                  <input type="radio" name="hosting" checked={hostingId === l.id} onChange={() => setHostingId(l.id)} className="accent-amber-500" />
                  <span>
                    <span className="text-sm font-semibold block">{l.title}</span>
                    {l.short_description && <span className="text-xs text-muted">{l.short_description}</span>}
                  </span>
                </span>
                <span className="font-semibold text-amber-700 text-sm whitespace-nowrap">{unitPrice(l) > 0 ? formatMoney(unitPrice(l)) : 'Quote'}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted mt-3">Hosting fees are shown separately and are excluded from affiliate commissions.</p>
        </section>

        {/* Step 4 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">4. Domain option</h2>
          <div className="mt-4 space-y-3">
            <label className={`flex items-center gap-3 rounded-xl p-3 ring-1 cursor-pointer ${domainChoice === 'none' ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
              <input type="radio" name="domain" checked={domainChoice === 'none'} onChange={() => setDomainChoice('none')} className="accent-amber-500" />
              <span className="text-sm font-medium">No domain now</span>
            </label>
            <label className={`flex items-center gap-3 rounded-xl p-3 ring-1 cursor-pointer ${domainChoice === 'existing' ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
              <input type="radio" name="domain" checked={domainChoice === 'existing'} onChange={() => setDomainChoice('existing')} className="accent-amber-500" />
              <span className="text-sm font-medium">I already have a domain</span>
            </label>
            {domainChoice === 'existing' && (
              <input value={existingDomain} onChange={(e) => setExistingDomain(e.target.value)} placeholder="e.g. myschool.edu.ng" className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            )}
            {domainListings.map((l) => (
              <label key={l.id} className={`flex items-center justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${domainChoice === l.id ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
                <span className="flex items-center gap-3">
                  <input type="radio" name="domain" checked={domainChoice === l.id} onChange={() => setDomainChoice(l.id)} className="accent-amber-500" />
                  <span className="text-sm font-semibold">{l.title}</span>
                </span>
                <span className="font-semibold text-amber-700 text-sm whitespace-nowrap">{unitPrice(l) > 0 ? formatMoney(unitPrice(l)) : 'Quote'}</span>
              </label>
            ))}
            <div>
              <label className="block text-sm font-medium mb-1">Preferred domain name (optional)</label>
              <input value={preferredDomain} onChange={(e) => setPreferredDomain(e.target.value)} placeholder="e.g. yourbrand.com" className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
          </div>
        </section>

        {/* Step 5 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">5. Additional packages & optional services</h2>
          <div className="mt-4 space-y-3">
            {addonListings.map((l) => (
              <label key={l.id} className={`flex items-center justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${addonIds.includes(l.id) ? 'bg-amber-50 ring-amber-400' : 'ring-amber-100'}`}>
                <span className="flex items-start gap-3">
                  <input type="checkbox" checked={addonIds.includes(l.id)} onChange={() => toggleAddon(l.id)} className="mt-1 accent-amber-500" />
                  <span>
                    <span className="text-sm font-semibold block">{l.title}</span>
                    {l.short_description && <span className="text-xs text-muted">{l.short_description}</span>}
                  </span>
                </span>
                <span className="font-semibold text-amber-700 text-sm whitespace-nowrap">{unitPrice(l) > 0 ? formatMoney(unitPrice(l)) : 'Quote'}</span>
              </label>
            ))}
            {!addonListings.length && <p className="text-sm text-muted">No optional add-ons are published right now.</p>}
          </div>
        </section>

        {/* Step 6 */}
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100 space-y-3">
          <h2 className="font-display font-bold text-xl">6. Project details & contact</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Your name <span className="text-amber-500">*</span></label>
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email <span className="text-amber-500">*</span></label>
              <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone / WhatsApp</label>
              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Project / organisation name</label>
              <input value={projectName} onChange={(e) => setProjectName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Project details <span className="text-amber-500">*</span></label>
            <textarea value={projectDetails} onChange={(e) => setProjectDetails(e.target.value)} rows={4} placeholder="Tell us about your goals, pages you need, content, features, launch timeline…" className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
          </div>
        </section>
      </div>

      {/* Quote panel */}
      <aside className="lg:sticky lg:top-24">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-amber-100 shadow-lg">
          <h2 className="font-display font-bold text-xl">Your itemised quote</h2>
          {lineItems.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Your selections will appear here with a clear price breakdown.</p>
          ) : (
            <ul className="mt-4 space-y-3 text-sm">
              {lineItems.map((item, i) => (
                <li key={`${item.listing.id}-${i}`} className="flex justify-between gap-3">
                  <span>
                    <span className="font-medium block">{item.label}</span>
                    <span className="text-xs text-muted">{item.detail}</span>
                  </span>
                  <span className="font-semibold whitespace-nowrap">{unitPrice(item.listing) > 0 ? formatMoney(unitPrice(item.listing)) : 'Quote'}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-amber-100 pt-3 space-y-1 text-sm">
            {hostingOrDomainTotal > 0 && (
              <p className="text-xs text-muted">Includes hosting/domain: {formatMoney(hostingOrDomainTotal)} (non-commissionable)</p>
            )}
            <div className="flex justify-between text-lg font-bold">
              <span>Estimated total</span>
              <span className="text-amber-600">{formatMoney(total)}</span>
            </div>
          </div>
          {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 py-3.5 text-base font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Building your package…' : 'Add to cart & review'}
          </button>
          <p className="mt-2 text-xs text-muted text-center">
            You can apply an eligible coupon and complete payment at checkout.
          </p>
        </div>
      </aside>
    </div>
  );
}
