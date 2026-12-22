'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { AdminCategory, AdminListing } from './MarketplaceAdmin';
import type { DomainHostingItem, ListingTypeConfig } from '@/lib/types';
import { minAdTypePrice, normalizeListingType, type CanonicalListingType } from '@/lib/marketplace-input';
import { formatMoney } from '@/lib/utils';
import {
  AddonBuilder,
  AddonDraft,
  addonDraftsFromListing,
  addonsPayload,
  BILLING_LABELS,
  inputCls,
  labelCls,
  LISTING_TYPE_CARDS,
  PackageBuilder,
  PackageDraft,
  packageDraftsFromListing,
  packagePayload,
  QuestionBuilder,
  QuestionDraft,
  questionDraftsFromListing,
  questionsPayload,
  removeBtn,
  tinyBtn,
  TypeSpecificFields,
} from './ListingBuilderParts';

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}

interface LinkDraft {
  label: string;
  url: string;
}

interface StoredFile {
  name: string;
  url: string;
  size?: number;
  type?: string;
}

type TierDraft = { min: string; max: string; price: string };

export default function ProductSetupWizard({
  listing = null,
  categories,
  inventory,
  onCancel,
  onSaved,
}: {
  listing?: AdminListing | null;
  categories: AdminCategory[];
  inventory: DomainHostingItem[];
  onCancel: () => void;
  onSaved: (msg: string) => void;
}) {
  const initialType: CanonicalListingType = normalizeListingType(listing?.listing_type, 'simple_product');
  const [step, setStep] = useState<number>(listing ? 1 : 0);
  const [listingType, setListingType] = useState<CanonicalListingType>(initialType);

  const initCfg = (listing?.delivery_config ?? {}) as Record<string, unknown>;
  const initTypeConfig = (listing?.type_config ?? {}) as ListingTypeConfig;

  const [title, setTitle] = useState(listing?.title ?? '');
  const [slug, setSlug] = useState(listing?.slug ?? '');
  const [sku, setSku] = useState(listing?.sku ?? '');
  const [categoryId, setCategoryId] = useState(listing?.category_id ? String(listing.category_id) : '');
  const [subcategoryId, setSubcategoryId] = useState(listing?.subcategory_id ? String(listing.subcategory_id) : '');
  const [shortDesc, setShortDesc] = useState(listing?.short_description ?? '');
  const [fullDesc, setFullDesc] = useState(listing?.full_description ?? '');
  const [images, setImages] = useState<string[]>(listing?.images ?? []);
  const [imageUrl, setImageUrl] = useState('');
  const [basePrice, setBasePrice] = useState(listing ? String(listing.normal_price || '') : '');
  const [stock, setStock] = useState(listing?.stock != null ? String(listing.stock) : '');
  const [qtyMin, setQtyMin] = useState(String((listing?.quantity_settings as { min?: number } | undefined)?.min ?? 1));
  const [qtyMax, setQtyMax] = useState((listing?.quantity_settings as { max?: number | null } | undefined)?.max != null ? String((listing?.quantity_settings as { max?: number | null }).max) : '');
  const [qtyStep, setQtyStep] = useState(String((listing?.quantity_settings as { step?: number } | undefined)?.step ?? 1));
  const [quoteRequired, setQuoteRequired] = useState(listing?.quote_required ?? false);
  const [couponEligible, setCouponEligible] = useState(listing?.coupon_eligible ?? true);
  const [negotiationEnabled, setNegotiationEnabled] = useState(listing?.negotiation_enabled ?? false);
  const [tiers, setTiers] = useState<TierDraft[]>(
    (listing?.price_tiers ?? []).map((t) => ({ min: String(t.min), max: t.max != null ? String(t.max) : '', price: String(t.price) }))
  );
  const [typeConfig, setTypeConfig] = useState<ListingTypeConfig>(initTypeConfig);

  const [packages, setPackages] = useState<PackageDraft[]>(() => {
    const existing = packageDraftsFromListing(listing?.packages);
    if (existing.length) return existing;
    return [];
  });
  const [addons, setAddons] = useState<AddonDraft[]>(() => addonDraftsFromListing(listing?.addons ?? []));
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => questionDraftsFromListing(listing?.required_fields ?? []));

  const [deliveryMethod, setDeliveryMethod] = useState(String(listing?.delivery_method ?? 'manual'));
  const [deliveryLink, setDeliveryLink] = useState(typeof initCfg.link === 'string' ? initCfg.link : '');
  const [deliveryFiles, setDeliveryFiles] = useState<StoredFile[]>(
    Array.isArray(initCfg.files) ? (initCfg.files as StoredFile[]) : []
  );
  const [expiryDays, setExpiryDays] = useState(initCfg.expiry_days != null ? String(initCfg.expiry_days) : '');
  const [maxDownloads, setMaxDownloads] = useState(initCfg.max_downloads != null ? String(initCfg.max_downloads) : '');
  const [instructions, setInstructions] = useState(listing?.instructions ?? '');
  const [links, setLinks] = useState<LinkDraft[]>(listing?.links ?? []);

  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedInfo, setSavedInfo] = useState<{ status: string; title: string; slug: string } | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const deliveryInputRef = useRef<HTMLInputElement>(null);

  const roots = categories.filter((c) => !c.parent_id);
  const subcats = categories.filter((c) => c.parent_id === Number(categoryId));
  const selectedCategory = categories.find((c) => c.id === Number(subcategoryId || categoryId));
  const selectedRoot = categories.find((c) => c.id === Number(categoryId));
  const catSlug = selectedCategory?.slug ?? '';
  const rootSlug = selectedRoot?.slug ?? '';
  const isNonCommissionableCategory = ['hosting-plans', 'domain-registration'].includes(catSlug) || ['hosting-plans', 'domain-registration'].includes(rootSlug);

  const fileQuestionKeys = useMemo(
    () => questions.filter((q) => q.type === 'file' && (q.key || q.label)).map((q) => q.key || slugify(q.label).replace(/-/g, '_')),
    [questions]
  );

  const defaultPackage = packages.find((p) => p.is_default) ?? packages[0];
  const adMinPrice = listingType === 'advertising' ? minAdTypePrice(typeConfig) : null;
  const displayPrice =
    listingType === 'advertising'
      ? adMinPrice ?? (Number(basePrice) || 0)
      : packages.length > 0
        ? Number(defaultPackage?.price) || 0
        : Number(basePrice) || 0;

  function advertisingConfigError(): string | null {
    if (listingType !== 'advertising') return null;
    const adTypes = Array.isArray(typeConfig.ad_types) ? typeConfig.ad_types : [];
    const named = adTypes.filter((t) => t && String(t.name ?? '').trim());
    if (!named.length) return 'Add at least one advertising type.';
    if (!named.some((t) => Array.isArray(t.durations) && t.durations.length > 0)) {
      return 'Add at least one duration price for your advertising types.';
    }
    for (const t of named) {
      for (const d of t.durations ?? []) {
        if (!Number.isFinite(Number(d.days)) || Number(d.days) < 1) {
          return `Enter a valid number of days for "${t.name}".`;
        }
        if (!Number.isFinite(Number(d.price)) || Number(d.price) < 0) {
          return `Enter a valid price for the ${d.days}-day duration of "${t.name}".`;
        }
      }
    }
    return null;
  }

  async function uploadFiles(files: FileList | null, kind: 'image' | 'delivery') {
    if (!files || !files.length) return;
    setError(null);
    setUploadingKind(kind);
    try {
      const list = Array.from(files);
      const uploaded: StoredFile[] = [];
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        setUploadProgress(`${kind === 'image' ? 'Uploading image' : 'Uploading file'} ${i + 1} of ${list.length} (${file.name})…`);
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', kind === 'image' ? 'marketplace' : 'deliveries');
        fd.append('kind', kind === 'image' ? 'image' : 'file');
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Upload failed: ${file.name}`);
        if (kind === 'image') {
          setImages((prev) => [...prev, String(data.url)]);
        } else {
          uploaded.push({ name: file.name, url: String(data.url), size: file.size, type: file.type });
        }
        setUploadProgress(`${i + 1} of ${list.length} uploaded ✓`);
      }
      if (kind === 'delivery' && uploaded.length) {
        setDeliveryFiles((prev) => [...prev, ...uploaded]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploadingKind(null);
      setUploadProgress(null);
    }
  }

  function validateStep1(): string | null {
    if (!title.trim()) return 'Enter a product name.';
    if (!categoryId) return 'Choose a category.';
    if (!shortDesc.trim()) return 'Enter a short product description.';
    if (!fullDesc.trim() || fullDesc.trim().length < 30) return 'Add product details of at least 30 characters.';
    if (!images.length) return 'Upload at least one product image.';
    if (!quoteRequired && listingType !== 'configurable_package' && listingType !== 'advertising') {
      if (basePrice !== '' && (!Number.isFinite(Number(basePrice)) || Number(basePrice) < 0)) {
        return 'Enter a valid price or mark as quote required.';
      }
    }
    const adErr = advertisingConfigError();
    if (adErr) return adErr;
    return null;
  }

  function validatePackagesStep(): string | null {
    if (listingType === 'configurable_package' && packagePayload(packages).length === 0) {
      return 'Add at least one package for a configurable package.';
    }
    for (const p of packages) {
      if (!p.name.trim()) return 'Give every package a name.';
      if (p.price === '' || !Number.isFinite(Number(p.price)) || Number(p.price) < 0) {
        return `Enter a valid price for package "${p.name || 'unnamed'}".`;
      }
    }
    if (!quoteRequired && listingType !== 'configurable_package' && listingType !== 'advertising' && packages.length === 0) {
      if (basePrice === '' || !Number.isFinite(Number(basePrice)) || Number(basePrice) < 0) {
        return 'Enter a valid base price, add a package, or mark the listing as quote required.';
      }
    }
    return null;
  }

  function goToStep(next: number) {
    setError(null);
    if (next > step) {
      if (step === 1) {
        const err = validateStep1();
        if (err) { setError(err); return; }
      }
      if (step === 2) {
        const err = validatePackagesStep();
        if (err) { setError(err); return; }
      }
    }
    setStep(next);
  }

  async function submitChosenStatus(status: 'draft' | 'published') {
    setError(null);
    if (step <= 1) {
      const err = validateStep1();
      if (err) { setError(err); return; }
    }
    const pkgErr = validatePackagesStep();
    if (pkgErr) { setError(pkgErr); return; }

    const pkgPayload = packagePayload(packages);
    const addonPayload = addonsPayload(addons);
    const questionPayload = questionsPayload(questions);
    const adErr = advertisingConfigError();
    if (adErr) { setError(adErr); return; }
    const adPrice = listingType === 'advertising' ? minAdTypePrice(typeConfig) : null;
    const fallbackPrice =
      listingType === 'advertising'
        ? adPrice ?? 0
        : pkgPayload.length
          ? Number((pkgPayload.find((p) => p.is_default) ?? pkgPayload[0]).price) || 0
          : quoteRequired ? 0 : Number(basePrice) || 0;

    const deliveryConfig: Record<string, unknown> = {
      ...(deliveryLink.trim() ? { link: deliveryLink.trim() } : {}),
      ...(deliveryFiles.length ? { files: deliveryFiles } : {}),
      ...(expiryDays !== '' && Number.isFinite(Number(expiryDays)) ? { expiry_days: Number(expiryDays) } : {}),
      ...(maxDownloads !== '' && Number.isFinite(Number(maxDownloads)) ? { max_downloads: Number(maxDownloads) } : {}),
    };

    const parsedTiers = tiers
      .filter((t) => t.min !== '' && t.price !== '')
      .map((t) => ({ min: Number(t.min), max: t.max === '' ? null : Number(t.max), price: Number(t.price) }))
      .filter((t) => Number.isFinite(t.min) && t.min > 0 && Number.isFinite(t.price) && t.price >= 0);

    const payload: Record<string, unknown> = {
      title: title.trim(),
      slug: slug.trim() || slugify(title),
      sku: sku.trim() || null,
      listing_type: listingType,
      status,
      category_id: Number(categoryId),
      subcategory_id: subcategoryId ? Number(subcategoryId) : null,
      short_description: shortDesc.trim(),
      full_description: fullDesc.trim(),
      images,
      normal_price: fallbackPrice,
      discounted_price: null,
      cost: null,
      stock: stock === '' ? null : Math.floor(Number(stock)),
      quantity_settings: {
        min: Math.max(1, Math.floor(Number(qtyMin) || 1)),
        max: qtyMax === '' ? null : Math.floor(Number(qtyMax)),
        step: Math.max(1, Math.floor(Number(qtyStep) || 1)),
      },
      addons: addonPayload,
      required_fields: questionPayload,
      packages: pkgPayload,
      type_config: typeConfig,
      quote_required: quoteRequired,
      coupon_eligible: couponEligible,
      billing_interval: 'one-time',
      price_tiers: parsedTiers,
      delivery_method: deliveryMethod,
      delivery_config: deliveryConfig,
      instructions: instructions.trim(),
      attachments: [],
      links: links.map((l) => ({ label: l.label.trim() || l.url.trim(), url: l.url.trim() })).filter((l) => /^(https?:\/\/|\/)/.test(l.url)),
      featured: false,
      offer: false,
      show_on_rate_card: true,
      rate_card_note: '',
      commission_eligible: !isNonCommissionableCategory,
      commission_rate: null,
      sort_order: 0,
      negotiation_enabled: negotiationEnabled,
    };

    setBusy(true);
    try {
      const res = await fetch(listing ? `/api/marketplace/listings/${listing.id}` : '/api/marketplace/listings', {
        method: listing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save this product.');
      const saved = data.listing ?? {};
      setSavedInfo({
        status,
        title: title.trim(),
        slug: String(saved.slug ?? payload.slug),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this product.');
    } finally {
      setBusy(false);
    }
  }

  if (savedInfo) {
    const published = savedInfo.status === 'published';
    return (
      <div className="rounded-2xl bg-card p-8 ring-1 ring-line text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success/10 text-3xl" aria-hidden>
          {published ? '🎉' : '💾'}
        </div>
        <h3 className="font-display text-2xl font-extrabold tracking-tight">
          {published ? 'Product published successfully' : 'Draft saved successfully'}
        </h3>
        <p className="mx-auto max-w-md text-sm text-muted">
          <span className="font-semibold text-ink">{savedInfo.title}</span>{' '}
          {published
            ? 'is now live on the marketplace and ready for customers to configure and buy.'
            : 'has been saved as a draft. Publish it whenever you are ready.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {published && (
            <Link href={`/marketplace/${savedInfo.slug}`} target="_blank" className="rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-white hover:opacity-90">
              View product ↗
            </Link>
          )}
          <button
            type="button"
            onClick={() => onSaved(published ? 'Product published successfully' : 'Draft saved successfully')}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  const steps = [
    { n: 1, label: 'Product details' },
    { n: 2, label: 'Package configuration' },
    { n: 3, label: 'Review' },
    { n: 4, label: 'Publish' },
  ];

  return (
    <div className="rounded-2xl bg-paper ring-1 ring-accent/30 p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-extrabold tracking-tight">
            {step === 0 ? 'Add New Listing' : listing ? `Edit product: ${listing.title}` : 'Create your product'}
          </h3>
          <p className="mt-1 text-xs text-muted">
            {step === 0
              ? 'Choose a listing type first — only the fields relevant to that type will be shown.'
              : 'Set up your product, configure its packages, review and publish.'}
          </p>
        </div>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-muted hover:text-ink">Close</button>
      </div>

      {step > 0 && (
        <ol className="flex flex-wrap items-center gap-2">
          {steps.map((s, i) => {
            const active = step === s.n;
            const done = step > s.n;
            return (
              <li key={s.n} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { if (s.n < step) goToStep(s.n); }}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active ? 'bg-accent text-white' : done ? 'bg-success/10 text-success' : 'bg-card text-muted ring-1 ring-line'
                  }`}
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-black/10 text-[10px]">{done ? '✓' : s.n}</span>
                  {s.label}
                </button>
                {i < steps.length - 1 && <span className="text-muted">→</span>}
              </li>
            );
          })}
        </ol>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>
      )}

      {/* Step 0: choose listing type */}
      {step === 0 && (
        <div className="space-y-4">
          <h4 className="font-display text-lg font-bold">What are you listing?</h4>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LISTING_TYPE_CARDS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => { setListingType(t.value); setStep(1); }}
                className={`rounded-2xl bg-card p-4 text-left ring-1 transition hover:-translate-y-0.5 hover:ring-accent/60 ${
                  listingType === t.value ? 'ring-accent' : 'ring-line'
                }`}
              >
                <span className="text-2xl" aria-hidden>{t.icon}</span>
                <p className="mt-2 font-display font-bold">{t.label}</p>
                <p className="mt-1 text-xs text-muted">{t.hint}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Product details */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display font-bold">{listing ? 'Product details' : 'Create your product'}</h4>
              <span className="rounded-full bg-accent/10 px-3 py-1 text-[11px] font-bold text-accent">
                {LISTING_TYPE_CARDS.find((t) => t.value === listingType)?.label}
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls}>Product name *</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Association Website Solutions" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>SKU / identifier</label>
                <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. AWS-001" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Category *</label>
                <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubcategoryId(''); }} className={inputCls}>
                  <option value="">— Choose category —</option>
                  {roots.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Subcategory</label>
                <select value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} disabled={!categoryId} className={inputCls}>
                  <option value="">— None —</option>
                  {subcats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Slug (auto from name if blank)</label>
                <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(title) || 'product-url'} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Short product description *</label>
                <textarea rows={2} value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>Full product description *</label>
                <textarea rows={4} value={fullDesc} onChange={(e) => setFullDesc(e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>

          {/* Media / images */}
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-muted">Product image / media</p>
                <p className="text-[11px] text-muted">Upload JPG, PNG, WebP, GIF or AVIF images.</p>
              </div>
              <button
                type="button"
                disabled={uploadingKind !== null}
                onClick={() => imageInputRef.current?.click()}
                className={tinyBtn}
              >
                {uploadingKind === 'image' ? uploadProgress || 'Uploading…' : '+ Add image'}
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => { const files = e.target.files; void uploadFiles(files, 'image').then(() => { if (imageInputRef.current) imageInputRef.current.value = ''; }); }}
              />
            </div>
            {images.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {images.map((url, i) => (
                  <div key={`${url}-${i}`} className="relative overflow-hidden rounded-lg ring-1 ring-line bg-paper">
                    <img src={url} alt="" className="h-20 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((arr) => arr.filter((_, j) => j !== i))}
                      className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-[10px] font-bold text-white hover:bg-red-600"
                      aria-label="Remove image"
                    >✕</button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">No images uploaded yet.</p>
            )}
            <div className="flex gap-2">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="or paste an image URL" className={inputCls} />
              <button
                type="button"
                onClick={() => { const v = imageUrl.trim(); if (v) { setImages((arr) => [...arr, v]); setImageUrl(''); } }}
                className={tinyBtn}
              >Add</button>
            </div>
          </div>

          {/* Pricing & stock */}
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <p className="text-xs font-black uppercase tracking-wider text-muted">Pricing, stock &amp; quantity</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {listingType !== 'configurable_package' && listingType !== 'advertising' && (
                <div>
                  <label className={labelCls}>Base price (₦) {!quoteRequired && packages.length === 0 ? '*' : ''}</label>
                  <input type="number" min="0" step="0.01" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} disabled={quoteRequired} className={inputCls} />
                </div>
              )}
              <div>
                <label className={labelCls}>Stock (empty = unlimited)</label>
                <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Min quantity</label>
                <input type="number" min="1" value={qtyMin} onChange={(e) => setQtyMin(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Max quantity (blank = unlimited)</label>
                <input type="number" min="1" value={qtyMax} onChange={(e) => setQtyMax(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Quantity step</label>
                <input type="number" min="1" value={qtyStep} onChange={(e) => setQtyStep(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-semibold">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={quoteRequired} onChange={(e) => setQuoteRequired(e.target.checked)} className="accent-accent" />
                Quote required (enquiry only — no direct checkout)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={couponEligible} onChange={(e) => setCouponEligible(e.target.checked)} className="accent-accent" />
                Coupon / offer eligible
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={negotiationEnabled} onChange={(e) => setNegotiationEnabled(e.target.checked)} className="accent-accent" />
                Let buyers propose a price (optional — admin may create a coupon)
              </label>
            </div>
            {negotiationEnabled && (
              <p className="text-[11px] text-muted">
                Buyers can send a price proposal and follow up on WhatsApp 09154681851. Proposals never change checkout price on their own — create a coupon from the proposal under Negotiations if you want to offer a discount.
              </p>
            )}
            {listingType === 'configurable_package' && (
              <p className="text-[11px] text-muted">Package prices are set in the next step. The listing display price uses the default package price.</p>
            )}
            {listingType === 'advertising' && (
              <p className="text-[11px] text-muted">
                Advertising prices are set per ad type and duration below. The listing display price uses the lowest duration price
                {adMinPrice != null ? ` (${formatMoney(adMinPrice)})` : ''}.
              </p>
            )}
            {listingType === 'quantity_service' && (
              <div className="rounded-lg bg-paper ring-1 ring-line p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Quantity pricing tiers (optional)</p>
                  <button type="button" onClick={() => setTiers((t) => [...t, { min: '', max: '', price: '' }])} className={tinyBtn}>+ Add tier</button>
                </div>
                {tiers.length === 0 && <p className="text-[11px] text-muted">The base price per {typeConfig.pricing_model === 'per_unit' ? 'unit' : 'person'} applies to every quantity.</p>}
                {tiers.map((t, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                    <div>
                      <label className={labelCls}>Min qty</label>
                      <input type="number" min="1" value={t.min} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, min: e.target.value } : x))} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Max qty (blank = ∞)</label>
                      <input type="number" min="1" value={t.max} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, max: e.target.value } : x))} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Price per unit (₦)</label>
                      <input type="number" min="0" step="0.01" value={t.price} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} className={inputCls} />
                    </div>
                    <button type="button" onClick={() => setTiers((arr) => arr.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {listingType !== 'configurable_package' && (
            <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
              <p className="text-xs font-black uppercase tracking-wider text-muted">
                {LISTING_TYPE_CARDS.find((t) => t.value === listingType)?.label} details
              </p>
              <TypeSpecificFields listingType={listingType} value={typeConfig} onChange={setTypeConfig} inventory={inventory} />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="rounded-lg bg-card px-4 py-2 text-sm font-semibold ring-1 ring-line">Cancel</button>
            <button type="button" onClick={() => goToStep(2)} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white hover:opacity-90">
              Continue to package configuration →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Package configuration */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-4">
            <PackageBuilder
              packages={packages}
              onChange={setPackages}
              inventory={inventory}
              addons={addons}
              required={listingType === 'configurable_package'}
              title={listingType === 'configurable_package' ? 'Package configuration' : 'Package configuration (optional)'}
              hint={
                listingType === 'configurable_package'
                  ? 'Add one or more packages (e.g. Premium, Elite, Exclusive), set prices, billing intervals, features and the default package.'
                  : 'Add packages if customers should choose between options. Each package can have its own price, billing interval and features.'
              }
            />
            {listingType === 'configurable_package' && (
              <TypeSpecificFields listingType={listingType} value={typeConfig} onChange={setTypeConfig} inventory={inventory} />
            )}
          </div>

          <details open className="rounded-xl bg-card/70 p-4 ring-1 ring-line">
            <summary className="cursor-pointer text-xs font-black uppercase tracking-wider text-muted">Add-ons &amp; optional services</summary>
            <div className="mt-3">
              <AddonBuilder addons={addons} onChange={setAddons} />
            </div>
          </details>

          <details open className="rounded-xl bg-card/70 p-4 ring-1 ring-line">
            <summary className="cursor-pointer text-xs font-black uppercase tracking-wider text-muted">Custom checkout questions</summary>
            <div className="mt-3">
              <QuestionBuilder questions={questions} onChange={setQuestions} fileQuestionKeys={fileQuestionKeys} />
            </div>
          </details>

          <details open className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <summary className="cursor-pointer text-xs font-black uppercase tracking-wider text-muted">Delivery, files &amp; links</summary>
            <div className="mt-3 grid sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Delivery method</label>
                <select value={deliveryMethod} onChange={(e) => setDeliveryMethod(e.target.value)} className={inputCls}>
                  <option value="manual">Manual / instructions</option>
                  <option value="link">Access link</option>
                  <option value="file">Uploaded file(s)</option>
                  <option value="external">External link</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Access expiry (days, optional)</label>
                <input type="number" min="1" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Max downloads (optional)</label>
                <input type="number" min="1" value={maxDownloads} onChange={(e) => setMaxDownloads(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setLinks((arr) => [...arr, { label: '', url: '' }])} className={tinyBtn}>+ Add link</button>
              <button
                type="button"
                disabled={uploadingKind !== null}
                onClick={() => deliveryInputRef.current?.click()}
                className={tinyBtn}
              >
                {uploadingKind === 'delivery' ? uploadProgress || 'Uploading…' : '+ Add files'}
              </button>
              <input
                ref={deliveryInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => { const files = e.target.files; void uploadFiles(files, 'delivery').then(() => { if (deliveryInputRef.current) deliveryInputRef.current.value = ''; }); }}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Access / external link (optional)</label>
                <input value={deliveryLink} onChange={(e) => setDeliveryLink(e.target.value)} placeholder="https://…" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Delivery instructions</label>
                <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={inputCls} />
              </div>
            </div>
            {deliveryFiles.length > 0 && (
              <ul className="space-y-1.5">
                {deliveryFiles.map((f, i) => (
                  <li key={`${f.url}-${i}`} className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-2 text-xs ring-1 ring-line">
                    <span className="min-w-0 flex-1 truncate font-semibold">{f.name} <span className="font-normal text-muted">({f.url.startsWith('/api/') ? 'uploaded' : 'external'})</span></span>
                    <button type="button" onClick={() => setDeliveryFiles((arr) => arr.filter((_, j) => j !== i))} className="font-bold text-red-600">Remove</button>
                  </li>
                ))}
              </ul>
            )}
            {links.length > 0 && (
              <div className="space-y-2">
                {links.map((l, i) => (
                  <div key={i} className="grid sm:grid-cols-[1fr_1.5fr_auto] gap-2 items-end">
                    <div>
                      <label className={labelCls}>Link title / label</label>
                      <input value={l.label} onChange={(e) => setLinks((arr) => arr.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} placeholder="e.g. Course preview" className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>URL</label>
                      <input value={l.url} onChange={(e) => setLinks((arr) => arr.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} placeholder="https://…" className={inputCls} />
                    </div>
                    <button type="button" onClick={() => setLinks((arr) => arr.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
                  </div>
                ))}
              </div>
            )}
            {uploadProgress && <p className="text-xs font-semibold text-accent">{uploadProgress}</p>}
          </details>

          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => goToStep(1)} className="rounded-lg bg-card px-4 py-2 text-sm font-semibold ring-1 ring-line">← Back</button>
            <button type="button" onClick={() => goToStep(3)} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white hover:opacity-90">
              Continue to review →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-muted">Review your product</p>
                <h4 className="font-display text-xl font-extrabold">{title || 'Untitled product'}</h4>
                <p className="text-xs text-muted">
                  {LISTING_TYPE_CARDS.find((t) => t.value === listingType)?.label} · {selectedRoot?.name ?? 'No category'}{selectedCategory && selectedCategory.id !== selectedRoot?.id ? ` / ${selectedCategory.name}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => goToStep(1)} className={tinyBtn}>Edit details</button>
            </div>
            <p className="text-sm text-muted whitespace-pre-wrap">{shortDesc}</p>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-paper p-3 ring-1 ring-line">
                <p className="font-bold text-muted uppercase tracking-wider text-[10px]">Price</p>
                <p className="mt-1 font-display text-lg font-bold text-accent">{formatMoney(displayPrice)}</p>
                <p className="text-muted">
                  {listingType === 'advertising'
                    ? `${(typeConfig.ad_types ?? []).filter((t) => t.durations?.length).length} ad type(s) · duration pricing`
                    : packages.length
                      ? `${packages.length} package${packages.length === 1 ? '' : 's'}`
                      : 'Base price'}
                </p>
              </div>
              <div className="rounded-lg bg-paper p-3 ring-1 ring-line">
                <p className="font-bold text-muted uppercase tracking-wider text-[10px]">Add-ons &amp; questions</p>
                <p className="mt-1 font-semibold">{addonsPayload(addons).length} add-on(s) · {questionsPayload(questions).length} question(s)</p>
                <p className="text-muted">Delivery: {deliveryMethod}</p>
              </div>
              <div className="rounded-lg bg-paper p-3 ring-1 ring-line">
                <p className="font-bold text-muted uppercase tracking-wider text-[10px]">Media &amp; files</p>
                <p className="mt-1 font-semibold">{images.length} image(s) · {deliveryFiles.length} file(s) · {links.filter((l) => l.url).length} link(s)</p>
                <p className="text-muted">{quoteRequired ? 'Quote required' : couponEligible ? 'Coupon eligible' : 'Coupons excluded'}</p>
              </div>
            </div>
            {images[0] && <img src={images[0]} alt="" className="h-28 w-auto rounded-lg object-cover ring-1 ring-line" />}
          </div>

          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-muted">Packages ({packages.length})</p>
              <button type="button" onClick={() => goToStep(2)} className={tinyBtn}>Edit / add packages</button>
            </div>
            {packages.length === 0 ? (
              <p className="text-xs text-muted">No packages — customers will purchase using the base price.</p>
            ) : (
              <div className="space-y-2">
                {packages.map((p, i) => (
                  <div key={p.id} className="rounded-xl bg-paper p-3 ring-1 ring-line">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {p.name || 'Unnamed package'}{' '}
                          {p.is_default && <span className="ml-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">Default</span>}
                        </p>
                        <p className="text-xs text-muted">{formatMoney(Number(p.price) || 0)} · {BILLING_LABELS[p.billing_interval] || p.billing_interval}</p>
                        {p.description && <p className="mt-1 text-xs text-muted">{p.description}</p>}
                        {p.features.trim() && (
                          <ul className="mt-1.5 list-disc pl-4 text-xs text-muted space-y-0.5">
                            {p.features.split(/\r?\n|,/).map((f) => f.trim()).filter(Boolean).map((f, j) => <li key={j}>{f}</li>)}
                          </ul>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => { if (i === 0) return; const n = [...packages]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setPackages(n); }} disabled={i === 0} className={tinyBtn} aria-label="Move package up">↑</button>
                        <button type="button" onClick={() => { if (i === packages.length - 1) return; const n = [...packages]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setPackages(n); }} disabled={i === packages.length - 1} className={tinyBtn} aria-label="Move package down">↓</button>
                        <button type="button" onClick={() => goToStep(2)} className={tinyBtn}>Edit</button>
                        <button type="button" onClick={() => setPackages(packages.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => goToStep(2)} className="rounded-lg bg-card px-4 py-2 text-sm font-semibold ring-1 ring-line">← Back</button>
            <button type="button" onClick={() => goToStep(4)} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white hover:opacity-90">
              Review and publish →
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Publish / Save */}
      {step === 4 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-card/70 p-4 ring-1 ring-line space-y-3">
            <h4 className="font-display text-lg font-bold">Review and publish</h4>
            <p className="text-sm text-muted">
              Choose whether to save <span className="font-semibold text-ink">{title || 'this product'}</span> as a private draft or publish it live so customers can buy it now.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitChosenStatus('published')}
                className="rounded-2xl bg-accent p-4 text-left text-white ring-1 ring-accent transition hover:opacity-95 disabled:opacity-50"
              >
                <p className="font-display font-bold">Publish live</p>
                <p className="mt-1 text-xs text-white/85">Make the product visible on the marketplace immediately.</p>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitChosenStatus('draft')}
                className="rounded-2xl bg-paper p-4 text-left ring-1 ring-line transition hover:ring-accent/50 disabled:opacity-50"
              >
                <p className="font-display font-bold">Save as draft</p>
                <p className="mt-1 text-xs text-muted">Keep it hidden while you finish preparing it.</p>
              </button>
            </div>
            {busy && <p className="text-xs font-semibold text-accent">Saving your product…</p>}
          </div>
          <div className="flex justify-between gap-2">
            <button type="button" onClick={() => goToStep(3)} disabled={busy} className="rounded-lg bg-card px-4 py-2 text-sm font-semibold ring-1 ring-line">← Back</button>
            {listing && (
              <button type="button" disabled={busy} onClick={() => void submitChosenStatus(listing.status === 'published' ? 'published' : 'draft')} className="rounded-lg bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
                {busy ? 'Saving…' : 'Save changes'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
