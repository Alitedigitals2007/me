'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';
import { readBuyerContact, readReferralCode, saveBuyerContact, saveReferralCode } from '@/lib/buyer-contact';
import type {
  DomainHostingItem,
  DomainHostingServiceType,
  ListingPackage,
  ListingTypeConfig,
  MarketplaceListing,
  MarketplaceRequiredField,
} from '@/lib/types';

const inputCls =
  'w-full rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink ring-1 ring-line outline-none transition focus:ring-2 focus:ring-accent/50';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted';

interface PreviewLine {
  line_key: string;
  listing_id: number;
  component_type: string;
  component_name: string;
  description?: string;
  package_name?: string | null;
  features?: string[];
  quantity: number;
  unit_price: number;
  total_price: number;
  billing_interval: string;
  commission_eligible?: boolean;
}

interface ServerPreview {
  ok: boolean;
  lines: PreviewLine[];
  subtotal: number;
  discount: number;
  total: number;
  coupon_code: string | null;
  coupon_error?: string | null;
  coupon?: { code: string; description: string; discount: number; eligible_amount: number } | null;
}

interface SelectionPayload {
  listing_id: number;
  quantity: number;
  package_id: string | null;
  addons: string[];
  domain_id: number | null;
  domain_service_type: DomainHostingServiceType;
  hosting_id: number | null;
  hosting_service_type: DomainHostingServiceType;
  custom_data: Record<string, unknown>;
  negotiation_id?: string | null;
}

const BILLING_SHORT: Record<string, string> = {
  'one-time': 'one-time',
  monthly: '/month',
  quarterly: '/quarter',
  yearly: '/year',
  weekly: '/week',
  daily: '/day',
};

function inventoryPrice(item: DomainHostingItem | null | undefined, serviceType: DomainHostingServiceType): number {
  if (!item) return 0;
  const fallback = Number(item.price) || 0;
  const raw = serviceType === 'renewal' ? item.renewal_price : item.new_price;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function ServiceTypeChooser({
  kind,
  serviceType,
  onChange,
  newPrice,
  renewalPrice,
  billingInterval,
}: {
  kind: 'domain' | 'hosting';
  serviceType: DomainHostingServiceType;
  onChange: (type: DomainHostingServiceType) => void;
  newPrice: number;
  renewalPrice: number;
  billingInterval: string;
}) {
  return (
    <div className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">
        {kind === 'domain' ? 'Domain' : 'Hosting'} — new or renewal?
      </p>
      <div className="grid sm:grid-cols-2 gap-2">
        {(['new', 'renewal'] as const).map((t) => {
          const active = serviceType === t;
          return (
            <label
              key={t}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 ring-1 transition ${
                active ? 'bg-accent/5 ring-accent' : 'bg-card ring-line hover:ring-accent/40'
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`${kind}_service_type`}
                  checked={active}
                  onChange={() => onChange(t)}
                  className="accent-accent"
                />
                <span className="text-sm font-semibold text-ink">{t === 'new' ? 'New' : 'Renewal'}</span>
              </span>
              <span className="text-right text-xs font-bold text-accent whitespace-nowrap">
                {formatMoney(t === 'new' ? newPrice : renewalPrice)}
                {billingInterval && billingInterval !== 'one-time' && (
                  <span className="block text-[10px] font-normal text-muted">
                    {BILLING_SHORT[billingInterval] || billingInterval}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function uploadWithProgress(
  file: File,
  kind: 'image' | 'video' | 'file',
  onProgress: (percent: number) => void
): Promise<{ url: string; name: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/marketplace/upload');
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onProgress(100);
          resolve({ url: String(data.url), name: String(data.name || file.name) });
        } else {
          reject(new Error(data.error || 'Upload failed'));
        }
      } catch {
        reject(new Error('Upload failed'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'));
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    xhr.send(fd);
  });
}

function QuestionFields({
  fields,
  values,
  onChange,
}: {
  fields: MarketplaceRequiredField[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const [uploading, setUploading] = useState<Record<string, number>>({});
  const [uploadError, setUploadError] = useState<Record<string, string>>({});

  if (!fields.length) return null;

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const value = values[field.key] ?? '';
        const required = !!field.required;
        const help = field.help_text;
        return (
          <div key={field.key} className="space-y-1.5">
            {field.type !== 'checkbox' && (
              <label className={labelCls}>
                {field.label} {required && <span className="text-accent">*</span>}
              </label>
            )}
            {field.type === 'select' && (
              <select
                value={value}
                onChange={(e) => onChange(field.key, e.target.value)}
                required={required}
                className={inputCls}
              >
                <option value="">Select…</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}
            {field.type === 'radio' && (
              <div className="space-y-1.5" role="radiogroup" aria-label={field.label}>
                {(field.options ?? []).map((opt) => (
                  <label key={opt} className="flex items-center gap-2 rounded-xl bg-paper p-2.5 text-sm ring-1 ring-line cursor-pointer">
                    <input
                      type="radio"
                      name={`q_${field.key}`}
                      value={opt}
                      checked={value === opt}
                      onChange={() => onChange(field.key, opt)}
                      required={required}
                      className="accent-accent"
                    />
                    {opt}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'checkboxes' && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-ink">{field.label} {required && <span className="text-accent">*</span>}</p>
                {(field.options ?? []).map((opt) => {
                  const picked = value.split(',').map((v) => v.trim()).filter(Boolean);
                  const checked = picked.includes(opt);
                  return (
                    <label key={opt} className="flex items-center gap-2 rounded-xl bg-paper p-2.5 text-sm ring-1 ring-line cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...picked, opt]
                            : picked.filter((v) => v !== opt);
                          onChange(field.key, next.join(', '));
                        }}
                        className="accent-accent"
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            )}
            {field.type === 'checkbox' && (
              <label className="flex items-center gap-2 rounded-xl bg-paper p-2.5 text-sm font-semibold ring-1 ring-line cursor-pointer">
                <input
                  type="checkbox"
                  checked={value === 'Yes'}
                  onChange={(e) => onChange(field.key, e.target.checked ? 'Yes' : '')}
                  required={required}
                  className="accent-accent"
                />
                {field.label} {required && <span className="text-accent">*</span>}
              </label>
            )}
            {field.type === 'textarea' && (
              <textarea
                value={value}
                onChange={(e) => onChange(field.key, e.target.value)}
                required={required}
                rows={3}
                className={inputCls}
              />
            )}
            {['file', 'image', 'video'].includes(field.type) && (
              <div className="space-y-2">
                <input
                  type="file"
                  accept={
                    field.type === 'image'
                      ? 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif'
                      : field.type === 'video'
                        ? 'video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v'
                        : 'image/*,.pdf,.zip,.rar,.epub,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt'
                  }
                  disabled={uploading[field.key] !== undefined}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadError((prev) => ({ ...prev, [field.key]: '' }));
                    setUploading((prev) => ({ ...prev, [field.key]: 0 }));
                    try {
                      const kind = field.type === 'image' || field.type === 'video' ? field.type : 'file';
                      const uploaded = await uploadWithProgress(file, kind, (pct) => {
                        setUploading((prev) => ({ ...prev, [field.key]: pct }));
                      });
                      onChange(field.key, uploaded.url);
                    } catch (err) {
                      setUploadError((prev) => ({ ...prev, [field.key]: err instanceof Error ? err.message : 'Upload failed' }));
                      onChange(field.key, '');
                    } finally {
                      setUploading((prev) => {
                        const next = { ...prev };
                        delete next[field.key];
                        return next;
                      });
                    }
                  }}
                  className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-accent"
                />
                {uploading[field.key] !== undefined && (
                  <div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${uploading[field.key]}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-accent">Uploading… {uploading[field.key]}%</p>
                  </div>
                )}
                {uploadError[field.key] && <p className="text-xs font-semibold text-danger">{uploadError[field.key]}</p>}
                {value && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-paper p-2.5 text-xs ring-1 ring-line">
                    {field.type === 'image' ? (
                      <img src={value} alt="Uploaded preview" className="max-h-32 rounded-lg object-contain" />
                    ) : field.type === 'video' ? (
                      <video src={value} controls playsInline preload="metadata" className="max-h-44 w-full rounded-lg bg-black" />
                    ) : null}
                    <span className="font-semibold text-success">✓ Uploaded</span>
                    <a href={value} target="_blank" rel="noreferrer" className="font-bold text-accent underline">Open file ↗</a>
                    <button type="button" onClick={() => onChange(field.key, '')} className="ml-auto font-bold text-danger">Remove</button>
                  </div>
                )}
                {field.type === 'file' && !value && uploading[field.key] === undefined && (
                  <p className="text-[11px] text-muted">File uploads are securely stored and attached to your order.</p>
                )}
              </div>
            )}
            {['text', 'number', 'email', 'phone', 'date'].includes(field.type) && (
              <input
                type={field.type === 'phone' ? 'tel' : field.type}
                value={value}
                onChange={(e) => onChange(field.key, e.target.value)}
                required={required}
                placeholder={field.type === 'date' ? '' : field.label}
                min={field.validation?.min}
                max={field.validation?.max}
                step={field.type === 'number' ? 'any' : undefined}
                className={inputCls}
              />
            )}
            {help && <p className="text-[11px] text-muted">{help}</p>}
          </div>
        );
      })}
    </div>
  );
}

export default function PurchaseFlow({
  listing,
  inventory,
}: {
  listing: MarketplaceListing;
  inventory: DomainHostingItem[];
}) {
  const listingType = listing.listing_type;
  const isConfigurable = listingType === 'configurable_package';
  const isAdvertising = listingType === 'advertising';
  const packages: ListingPackage[] = Array.isArray(listing.packages) ? listing.packages : [];
  const typeConfig = (listing.type_config ?? {}) as ListingTypeConfig;
  const allAddons = Array.isArray(listing.addons) ? listing.addons : [];
  const questions = Array.isArray(listing.required_fields) ? listing.required_fields : [];
  const priceTiers = Array.isArray(listing.price_tiers) ? listing.price_tiers : [];
  const quoteOnly = listing.quote_required === true;
  const inStock = listing.stock === null || listing.stock > 0;
  const minQty = Math.max(1, Number(listing.quantity_settings?.min) || 1);
  const maxQty = listing.quantity_settings?.max ?? (listing.stock ?? 9999);
  const stepQty = Math.max(1, Number(listing.quantity_settings?.step) || 1);
  const adTypes = useMemo(
    () =>
      isAdvertising && Array.isArray(typeConfig.ad_types)
        ? typeConfig.ad_types.filter((t) => t && Array.isArray(t.durations) && t.durations.length > 0)
        : [],
    [isAdvertising, typeConfig.ad_types]
  );

  const defaultPkg = packages.find((p) => p.is_default) ?? packages[0] ?? null;
  const hasPackageChoice = !isAdvertising && packages.length > 0;
  const [selectedPackageId, setSelectedPackageId] = useState<string>(defaultPkg?.id ?? '');
  const [adTypeId, setAdTypeId] = useState<string>(() => adTypes[0]?.id ?? '');
  const [adDays, setAdDays] = useState<number>(() => adTypes[0]?.durations?.[0]?.days ?? 0);
  const [quantity, setQuantity] = useState<number>(minQty);
  const [selectedAddons, setSelectedAddons] = useState<string[]>(() =>
    allAddons.filter((a) => a.required).map((a) => a.id)
  );
  const [domainId, setDomainId] = useState<number | null>(null);
  const [domainServiceType, setDomainServiceType] = useState<DomainHostingServiceType>('new');
  const [hostingId, setHostingId] = useState<number | null>(null);
  const [hostingServiceType, setHostingServiceType] = useState<DomainHostingServiceType>('new');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [contact, setContact] = useState({ name: '', email: '', phone: '' });
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [step, setStep] = useState(1);
  const [preview, setPreview] = useState<ServerPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── Negotiation state ── */
  const [negStage, setNegStage] = useState<'idle' | 'pending' | 'coupon' | 'closed' | 'expired'>('idle');
  const [negProposedPrice, setNegProposedPrice] = useState(Number(listing.discounted_price ?? listing.normal_price) || 0);
  const [negMessage, setNegMessage] = useState('');
  const [negName, setNegName] = useState('');
  const [negEmail, setNegEmail] = useState('');
  const [negPhone, setNegPhone] = useState('');
  const [negLoading, setNegLoading] = useState(false);
  const [negotiation, setNegotiation] = useState<{ id: string; status: string; proposed_price: number; proposed_quantity: number; package_id?: string | null; coupon_code?: string | null } | null>(null);
  const [negCouponCode, setNegCouponCode] = useState('');
  const [negCopied, setNegCopied] = useState(false);
  const [negError, setNegError] = useState<string | null>(null);
  const negCouponAutoApplied = useRef(false);

  const selectedPackage = hasPackageChoice ? (packages.find((p) => p.id === selectedPackageId) ?? defaultPkg) : null;
  const selectedAdType = adTypes.find((t) => t.id === adTypeId) ?? adTypes[0] ?? null;
  const selectedAdDuration =
    selectedAdType?.durations.find((d) => Number(d.days) === Number(adDays)) ?? selectedAdType?.durations?.[0] ?? null;
  const selectedAdKey = selectedAdType && selectedAdDuration ? `${selectedAdType.id}:${selectedAdDuration.days}` : '';

  const chooseAdType = (id: string) => {
    setAdTypeId(id);
    const next = adTypes.find((t) => t.id === id);
    setAdDays(next?.durations?.[0]?.days ?? 0);
  };

  const allowedAddons = useMemo(() => {
    if (selectedPackage?.available_addon_ids?.length) {
      const allowed = new Set(selectedPackage.available_addon_ids);
      return allAddons.filter((a) => allowed.has(a.id));
    }
    return allAddons;
  }, [allAddons, selectedPackage]);

  useEffect(() => {
    setSelectedAddons((prev) => {
      const allowedIds = new Set(allowedAddons.map((a) => a.id));
      const required = allowedAddons.filter((a) => a.required).map((a) => a.id);
      return Array.from(new Set([...prev.filter((id) => allowedIds.has(id)), ...required]));
    });
  }, [allowedAddons]);

  const allowedDomains = useMemo(() => {
    if (!isConfigurable) return [];
    let ids = Array.isArray(typeConfig.domain_ids) ? typeConfig.domain_ids.map(Number) : [];
    if (selectedPackage?.available_domain_ids?.length) {
      ids = ids.length
        ? ids.filter((id) => selectedPackage.available_domain_ids!.includes(id))
        : selectedPackage.available_domain_ids.map(Number);
    }
    return inventory.filter((i) => i.kind === 'domain' && i.is_active && i.status === 'available' && ids.includes(i.id));
  }, [inventory, isConfigurable, selectedPackage, typeConfig.domain_ids]);

  const allowedHosting = useMemo(() => {
    if (!isConfigurable) return [];
    let ids = Array.isArray(typeConfig.hosting_ids) ? typeConfig.hosting_ids.map(Number) : [];
    if (selectedPackage?.available_hosting_ids?.length) {
      ids = ids.length
        ? ids.filter((id) => selectedPackage.available_hosting_ids!.includes(id))
        : selectedPackage.available_hosting_ids.map(Number);
    }
    return inventory.filter((i) => i.kind === 'hosting' && i.is_active && i.status === 'available' && ids.includes(i.id));
  }, [inventory, isConfigurable, selectedPackage, typeConfig.hosting_ids]);

  useEffect(() => {
    if (domainId !== null && !allowedDomains.some((d) => d.id === domainId)) setDomainId(null);
  }, [allowedDomains, domainId]);
  useEffect(() => {
    if (hostingId !== null && !allowedHosting.some((h) => h.id === hostingId)) setHostingId(null);
  }, [allowedHosting, hostingId]);

  const selectedDomain = domainId !== null ? (allowedDomains.find((d) => d.id === domainId) ?? null) : null;
  const selectedHosting = hostingId !== null ? (allowedHosting.find((h) => h.id === hostingId) ?? null) : null;
  const domainPrice = inventoryPrice(selectedDomain, domainServiceType);
  const hostingPrice = inventoryPrice(selectedHosting, hostingServiceType);

  useEffect(() => {
    const saved = readBuyerContact();
    setContact({
      email: saved.email || '',
      name: saved.name || '',
      phone: saved.phone || '',
    });
    setNegEmail((prev) => prev || saved.email || '');
    setNegName((prev) => prev || saved.name || '');
    setNegPhone((prev) => prev || saved.phone || '');
    setReferralCode(readReferralCode() || '');
  }, []);

  // Quantity selection is available for every listing type, including packages, configurable packages and courses.
  const effectiveQuantity = quantity;
  const showQuantity = true;
  const hasOptionStep = isConfigurable || packages.length > 0 || allAddons.length > 0 || showQuantity || !!listing.negotiation_enabled;

  useEffect(() => {
    if (!hasOptionStep && step === 1) setStep(isConfigurable ? 1 : 2);
  }, [hasOptionStep, isConfigurable, step]);

  // Changing package, quantity or ad selection starts a fresh proposal for the
  // new selection. Any coupon already created from an earlier proposal stays applied.
  useEffect(() => {
    setNegotiation(null);
    setNegStage('idle');
    setNegError(null);
    negCouponAutoApplied.current = false;
  }, [effectiveQuantity, selectedPackageId, selectedAdKey]);

  const selection = useMemo<SelectionPayload>(() => ({
    listing_id: listing.id,
    quantity: effectiveQuantity,
    package_id: hasPackageChoice ? (selectedPackage?.id ?? null) : null,
    addons: selectedAddons,
    domain_id: isConfigurable ? domainId : null,
    domain_service_type: domainServiceType,
    hosting_id: isConfigurable ? hostingId : null,
    hosting_service_type: hostingServiceType,
    custom_data: isAdvertising
      ? {
          ...answers,
          ad_type_id: selectedAdType?.id ?? '',
          ad_days: selectedAdDuration?.days ?? 0,
        }
      : answers,
  }), [listing.id, effectiveQuantity, hasPackageChoice, selectedPackage, selectedAddons, isConfigurable, domainId, domainServiceType, hostingId, hostingServiceType, answers, isAdvertising, selectedAdType?.id, selectedAdDuration?.days]);

  // Unit price for the current selection (package, ad duration, or base/tier price).
  const currentUnitPrice = useMemo(() => {
    if (isAdvertising) return selectedAdDuration ? Number(selectedAdDuration.price) || 0 : 0;
    if (selectedPackage) return Number(selectedPackage.price) || 0;
    if (priceTiers.length) {
      const tier = priceTiers.find(
        (t) => effectiveQuantity >= Number(t.min) && (t.max === null || t.max === undefined || effectiveQuantity <= Number(t.max))
      );
      if (tier) return Number(tier.price) || 0;
    }
    return Number(listing.discounted_price ?? listing.normal_price) || 0;
  }, [isAdvertising, selectedAdDuration, selectedPackage, priceTiers, effectiveQuantity, listing.discounted_price, listing.normal_price]);

  /* ── Negotiation: propose price ── */
  const proposeNegotiation = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setNegError(null);
    const email = (negEmail || contact.email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNegError('Enter a valid email address so we can match your negotiation.');
      return;
    }
    if (!Number.isFinite(Number(negProposedPrice)) || Number(negProposedPrice) < 0) {
      setNegError('Enter a valid proposed price.');
      return;
    }
    setNegLoading(true);
    try {
      const res = await fetch('/api/marketplace/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          customerEmail: email,
          customerName: negName || contact.name || undefined,
          customerPhone: negPhone || contact.phone || undefined,
          proposedPrice: Number(negProposedPrice),
          basePrice: currentUnitPrice,
          proposedQuantity: effectiveQuantity,
          customerMessage: negMessage || undefined,
          package_id: selectedPackage?.id ?? null,
          ad_type_id: isAdvertising ? (selectedAdType?.id ?? null) : null,
          ad_days: isAdvertising ? (selectedAdDuration?.days ?? null) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to start negotiation');
      setNegotiation(data.negotiation);
      setNegStage('pending');
      negCouponAutoApplied.current = false;
      // Keep checkout contact in sync so the admin's coupon matches the buyer.
      setContact((c) => ({
        email: c.email.trim() || email,
        name: c.name.trim() || negName || c.name,
        phone: c.phone.trim() || negPhone || c.phone,
      }));
    } catch (err) {
      setNegError(err instanceof Error ? err.message : 'Negotiation failed');
    } finally {
      setNegLoading(false);
    }
  }, [listing.id, contact.email, contact.name, contact.phone, negEmail, negName, negPhone, negProposedPrice, negMessage, effectiveQuantity, selectedPackage?.id, isAdvertising, selectedAdType?.id, selectedAdDuration?.days, currentUnitPrice]);

  /* ── Poll for proposal updates (admin may create a coupon) ── */
  useEffect(() => {
    const negId = negotiation?.id;
    const email = (negEmail || contact.email).trim().toLowerCase();
    if (!negId || !email) return;
    let stopped = false;
    const check = async () => {
      try {
        const res = await fetch(
          `/api/marketplace/negotiations?id=${encodeURIComponent(negId)}&email=${encodeURIComponent(email)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        const mine = data.negotiations?.[0];
        if (!mine || stopped) return;
        setNegotiation(mine);
        if (mine.coupon_code) {
          const createdCode = String(mine.coupon_code);
          setNegStage('coupon');
          setNegCouponCode(createdCode);
          if (!negCouponAutoApplied.current && !couponCode) {
            negCouponAutoApplied.current = true;
            setCouponInput(createdCode);
            setCouponCode(createdCode);
            setPreviewNonce((n) => n + 1);
          }
        } else if (mine.status === 'closed') {
          setNegStage('closed');
        } else if (mine.status === 'expired') {
          setNegStage('expired');
        } else {
          setNegStage('pending');
        }
      } catch {
        // ignore poll errors
      }
    };
    check();
    const interval = setInterval(check, 5000);
    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [contact.email, negEmail, negotiation?.id, couponCode]);

  // Server-priced preview (authoritative breakdown + coupon recalculation)
  useEffect(() => {
    if (quoteOnly) return;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await fetch('/api/marketplace/checkout/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selections: [{
              listing_id: selection.listing_id,
              quantity: selection.quantity,
              package_id: selection.package_id,
              addons: selection.addons,
              domain_id: selection.domain_id,
              domain_service_type: selection.domain_service_type,
              hosting_id: selection.hosting_id,
              hosting_service_type: selection.hosting_service_type,
              custom_data: selection.custom_data,
            }],
            coupon_code: couponCode || undefined,
            email: contact.email || undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setPreview(null);
          setPreviewError(data.error || 'Could not calculate price for this selection.');
        } else {
          setPreview(data as ServerPreview);
          setPreviewError(null);
        }
      } catch {
        setPreview(null);
        setPreviewError('Could not calculate price right now.');
      } finally {
        setPreviewLoading(false);
      }
    }, 280);
    return () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    };
  }, [
    quoteOnly,
    selection.listing_id,
    selection.quantity,
    selection.package_id,
    selection.addons,
    selection.domain_id,
    selection.domain_service_type,
    selection.hosting_id,
    selection.hosting_service_type,
    selection.custom_data,
    couponCode,
    contact.email,
    previewNonce,
  ]);

  // Local fallback estimate for immediate feedback before server preview arrives
  const localEstimate = useMemo(() => {
    const base = currentUnitPrice;
    const addonSum = allowedAddons
      .filter((a) => selectedAddons.includes(a.id) || a.required)
      .reduce((s, a) => s + (Number(a.price) || 0), 0);
    const baseTotal = base * effectiveQuantity;
    const addonTotal = addonSum * effectiveQuantity;
    const domain = isConfigurable ? domainPrice : 0;
    const hosting = isConfigurable ? hostingPrice : 0;
    return Math.round((baseTotal + addonTotal + domain + hosting) * 100) / 100;
  }, [currentUnitPrice, effectiveQuantity, allowedAddons, selectedAddons, isConfigurable, domainPrice, hostingPrice]);

  const displaySubtotal = preview?.subtotal ?? localEstimate;
  const displayDiscount = preview?.discount ?? 0;
  const displayTotal = preview ? preview.total : localEstimate;
  const previewLines = preview?.lines ?? [];

  const toggleAddon = (id: string) => {
    const addon = allowedAddons.find((a) => a.id === id);
    if (addon?.required) return;
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const validateQuestions = (): string | null => {
    for (const field of questions) {
      const value = (answers[field.key] ?? '').trim();
      if (field.required && !value) return `Please answer: ${field.label}`;
      if (!value) continue;
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `Enter a valid email for: ${field.label}`;
      if (field.type === 'number' && !Number.isFinite(Number(value))) return `Enter a valid number for: ${field.label}`;
      if (field.validation?.min !== undefined) {
        if (field.type === 'number' && Number(value) < field.validation.min) return `${field.label} must be at least ${field.validation.min}.`;
        if (field.type !== 'number' && value.length < field.validation.min) return `${field.label} must be at least ${field.validation.min} characters.`;
      }
      if (field.validation?.max !== undefined) {
        if (field.type === 'number' && Number(value) > field.validation.max) return `${field.label} must be at most ${field.validation.max}.`;
        if (field.type !== 'number' && value.length > field.validation.max) return `${field.label} must be at most ${field.validation.max} characters.`;
      }
    }
    return null;
  };

  const validateCustomer = (): string | null => {
    if (!contact.name.trim()) return 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) return 'Please enter a valid email address.';
    return validateQuestions();
  };

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    setCouponCode(code);
    setPreviewNonce((n) => n + 1);
    setInfo(null);
    setError(null);
  };

  const removeCoupon = () => {
    setCouponInput('');
    setCouponCode('');
    setPreviewNonce((n) => n + 1);
  };

  const applyNegCoupon = () => {
    if (!negCouponCode) return;
    setCouponInput(negCouponCode);
    setCouponCode(negCouponCode);
    setPreviewNonce((n) => n + 1);
    setInfo(null);
    setError(null);
  };

  const copyNegCoupon = async () => {
    if (!negCouponCode) return;
    try {
      await navigator.clipboard.writeText(negCouponCode);
      setNegCopied(true);
      setTimeout(() => setNegCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable; the code stays visible.
    }
  };

  const goNext = () => {
    setError(null);
    if (isAdvertising) {
      if (!adTypes.length) {
        setError('Advertising options are not configured for this listing yet.');
        return;
      }
      if (!selectedAdType || !selectedAdDuration) {
        setError('Choose an ad type and duration to continue.');
        return;
      }
    }
    if (isConfigurable) {
      if (step === 1 && !selectedPackage && !listing.normal_price) {
        setError('Please choose a package to continue.');
        return;
      }
      if (step === 2 && domainId === null && typeConfig.allow_no_domain === false) {
        setError('Please select a domain to continue.');
        return;
      }
      if (step === 3 && hostingId === null && typeConfig.allow_no_hosting === false) {
        setError('Please select a hosting option or confirm you already have hosting.');
        return;
      }
      setStep((s) => Math.min(5, s + 1));
      return;
    }
    // Non-configurable: step 1 options -> step 2 details & checkout
    setStep((s) => Math.min(2, s + 1));
  };

  const goBack = () => {
    setError(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const completePurchase = async () => {
    setError(null);
    if (!inStock) { setError('This item is currently out of stock.'); return; }
    if (isAdvertising && (!selectedAdType || !selectedAdDuration)) {
      setError('Choose an ad type and duration before paying.');
      return;
    }
    const customerErr = validateCustomer();
    if (customerErr) { setError(customerErr); return; }
    if (previewError) { setError(previewError); return; }
    if (isConfigurable) {
      if (domainId === null && typeConfig.allow_no_domain === false) { setError('Please select a domain.'); return; }
      if (hostingId === null && typeConfig.allow_no_hosting === false) { setError('Please select a hosting option.'); return; }
    }
    const cleanEmail = contact.email.trim().toLowerCase();
    const cleanName = contact.name.trim();
    const cleanPhone = contact.phone.trim();
    const cleanRef = referralCode.trim().toUpperCase();
    saveBuyerContact({ email: cleanEmail, name: cleanName, phone: cleanPhone });
    saveReferralCode(cleanRef);
    setBusy(true);
    try {
      const res = await fetch('/api/marketplace/checkout/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selections: [selection],
          coupon_code: couponCode || undefined,
          affiliate_code: cleanRef || undefined,
          customer: {
            email: cleanEmail,
            name: cleanName,
            phone: cleanPhone,
            custom_fields: {},
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Checkout failed. Please review your details.');
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else if (data.tracking_url) {
        window.location.href = data.tracking_url;
      } else {
        throw new Error('Unexpected checkout response. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
      setBusy(false);
    }
  };

  if (quoteOnly) {
    return (
      <div className="rounded-2xl bg-card p-6 ring-1 ring-line shadow-card space-y-3">
        <h3 className="font-display text-lg font-bold">Request a quote</h3>
        <p className="text-sm text-muted">
          This listing is priced per project. Send us your requirements and we&apos;ll prepare a custom quotation for you.
        </p>
        <Link
          href={`/contact?subject=${encodeURIComponent(`Quote request: ${listing.title}`)}`}
          className="block w-full rounded-xl bg-gradient-cta px-5 py-3 text-center text-sm font-bold text-white"
        >
          Request a quote
        </Link>
      </div>
    );
  }

  if (!inStock) {
    return (
      <div className="rounded-2xl bg-card p-6 ring-1 ring-line shadow-card">
        <p className="font-display text-lg font-bold">Out of stock</p>
        <p className="mt-1 text-sm text-muted">This item is not available for purchase right now.</p>
      </div>
    );
  }

  const totalSteps = isConfigurable ? 5 : 2;
  const stepLabels = isConfigurable
    ? ['Choose package', 'Select domain', 'Select hosting', 'Add-ons', 'Details & checkout']
    : ['Choose options', 'Details & checkout'];
  const finalStep = isConfigurable ? 5 : 2;

  return (
    <div className="rounded-2xl bg-card ring-1 ring-line shadow-card overflow-hidden">
      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">Buy now</p>
            <h2 className="font-display text-xl font-extrabold tracking-tight">Configure &amp; purchase</h2>
          </div>
          <span className="rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-muted ring-1 ring-line">
            Step {step} of {totalSteps}
          </span>
        </div>
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => { if (n < step) setStep(n); }}
              disabled={n > step}
              className={`h-1.5 flex-1 rounded-full transition ${n <= step ? 'bg-accent' : 'bg-line'}`}
              aria-label={`Step ${n}: ${stepLabels[n - 1]}`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs font-semibold text-muted">{stepLabels[step - 1]}</p>
      </div>

      <div className="p-5 space-y-5">
        {/* Step 1: package / options */}
        {step === 1 && (
          <div className="space-y-4">
            {isAdvertising && (
              <div className="space-y-4">
                {adTypes.length === 0 ? (
                  <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">
                    Advertising options are not configured for this listing yet.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      <p className={labelCls}>Choose ad type *</p>
                      {adTypes.map((t) => {
                        const selected = selectedAdType?.id === t.id;
                        const prices = t.durations.map((d) => Number(d.price) || 0);
                        const fromPrice = prices.length ? Math.min(...prices) : 0;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => chooseAdType(t.id)}
                            className={`w-full rounded-xl p-3.5 text-left ring-1 transition ${selected ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-ink">{t.name}</span>
                              <span className="font-display font-bold text-accent whitespace-nowrap">
                                from {formatMoney(fromPrice)}
                              </span>
                            </div>
                            {t.description && <p className="mt-1 text-xs text-muted">{t.description}</p>}
                          </button>
                        );
                      })}
                    </div>
                    {selectedAdType && (
                      <div className="space-y-2">
                        <p className={labelCls}>Choose duration (days) *</p>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {selectedAdType.durations.map((d) => {
                            const selected = Number(selectedAdDuration?.days) === Number(d.days);
                            const label = d.label || `${d.days} day${Number(d.days) === 1 ? '' : 's'}`;
                            return (
                              <button
                                key={d.days}
                                type="button"
                                onClick={() => setAdDays(Number(d.days))}
                                className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left ring-1 transition ${selected ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}
                              >
                                <span className="font-semibold text-ink">{label}</span>
                                <span className="font-display font-bold text-accent whitespace-nowrap">{formatMoney(Number(d.price) || 0)}</span>
                              </button>
                            );
                          })}
                        </div>
                        {selectedAdDuration && (
                          <p className="text-xs text-muted">
                            {selectedAdType.name} · {selectedAdDuration.label || `${selectedAdDuration.days} day${Number(selectedAdDuration.days) === 1 ? '' : 's'}`} ·{' '}
                            {formatMoney(Number(selectedAdDuration.price) || 0)} per ad
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
            {isConfigurable && (
              <div className="space-y-2">
                <p className={labelCls}>Choose a package *</p>
                {packages.length === 0 && (
                  <div className="rounded-xl bg-paper p-3.5 text-sm ring-1 ring-line">
                    <p className="font-semibold">{listing.title}</p>
                    <p className="mt-0.5 font-display font-bold text-accent">{formatMoney(currentUnitPrice)}</p>
                  </div>
                )}
                {packages.map((p) => {
                  const selected = selectedPackage?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPackageId(p.id)}
                      className={`w-full rounded-xl p-3.5 text-left ring-1 transition ${selected ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {p.name}
                          {p.is_default && <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">Default</span>}
                        </span>
                        <span className="font-display font-bold text-accent whitespace-nowrap">
                          {formatMoney(Number(p.price) || 0)}
                          <span className="ml-0.5 text-[10px] font-semibold text-muted">{BILLING_SHORT[p.billing_interval] || ''}</span>
                        </span>
                      </div>
                      {p.description && <p className="mt-1 text-xs text-muted">{p.description}</p>}
                      {Array.isArray(p.features) && p.features.length > 0 && (
                        <ul className="mt-2 space-y-0.5 text-xs text-muted">
                          {p.features.map((f, i) => <li key={i}>✓ {f}</li>)}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {!isConfigurable && hasPackageChoice && (
              <div className="space-y-2">
                <p className={labelCls}>Choose a package *</p>
                {packages.map((p) => {
                  const selected = selectedPackage?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPackageId(p.id)}
                      className={`w-full rounded-xl p-3.5 text-left ring-1 transition ${selected ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {p.name}
                          {p.is_default && <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">Default</span>}
                        </span>
                        <span className="font-display font-bold text-accent whitespace-nowrap">
                          {formatMoney(Number(p.price) || 0)}
                          <span className="ml-0.5 text-[10px] font-semibold text-muted">{BILLING_SHORT[p.billing_interval] || ''}</span>
                        </span>
                      </div>
                      {p.description && <p className="mt-1 text-xs text-muted">{p.description}</p>}
                      {Array.isArray(p.features) && p.features.length > 0 && (
                        <ul className="mt-2 space-y-0.5 text-xs text-muted">
                          {p.features.map((f, i) => <li key={i}>✓ {f}</li>)}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {showQuantity && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="purchase-quantity" className={labelCls}>
                    {listingType === 'quantity_service'
                      ? (typeConfig.participant_label || (typeConfig.pricing_model === 'per_unit' ? 'Quantity' : 'Number of people'))
                      : isAdvertising
                        ? 'Number of ads / placements'
                        : 'Quantity'}
                  </label>
                  <span className="text-[11px] text-muted">
                    {listing.stock === null ? 'Unlimited' : `${listing.stock} available`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(minQty, q - stepQty))}
                    disabled={quantity <= minQty}
                    className="h-10 w-10 rounded-xl bg-paper font-bold text-accent ring-1 ring-line disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >−</button>
                  <input
                    id="purchase-quantity"
                    type="number"
                    min={minQty}
                    max={maxQty}
                    step={stepQty}
                    value={quantity}
                    onChange={(e) => {
                      const raw = Math.floor(Number(e.target.value) || minQty);
                      const clamped = Math.max(minQty, Math.min(maxQty, raw));
                      setQuantity(clamped - (clamped % stepQty) + (clamped % stepQty === 0 ? 0 : stepQty));
                    }}
                    className="h-10 w-20 rounded-xl bg-paper text-center text-lg font-bold ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + stepQty))}
                    disabled={quantity >= maxQty}
                    className="h-10 w-10 rounded-xl bg-paper font-bold text-accent ring-1 ring-line disabled:opacity-40"
                    aria-label="Increase quantity"
                  >+</button>
                  {listingType === 'quantity_service' && (
                    <span className="ml-auto text-xs text-muted">
                      {formatMoney(currentUnitPrice)} per {typeConfig.pricing_model === 'per_unit' ? 'unit' : 'person'}
                    </span>
                  )}
                </div>
                {listingType === 'quantity_service' && (
                  <p className="mt-2 text-xs font-semibold text-accent">
                    Total = {quantity} × {formatMoney(currentUnitPrice)} = {formatMoney(displaySubtotal)}
                  </p>
                )}
                {listingType === 'quantity_service' && priceTiers.length > 0 && (
                  <div className="mt-2 overflow-hidden rounded-lg text-[11px] ring-1 ring-line">
                    {priceTiers.map((t, i) => (
                      <div key={i} className="flex justify-between bg-paper px-2.5 py-1.5 border-b border-line last:border-0">
                        <span>{t.min}{t.max === null || t.max === undefined ? '+' : `–${t.max}`} {typeConfig.pricing_model === 'per_unit' ? 'units' : 'people'}</span>
                        <span className="font-semibold">{formatMoney(Number(t.price))} each</span>
                      </div>
                    ))}
                  </div>
                )}
                {listingType === 'quantity_service' && typeConfig.allow_spreadsheet && (
                  <p className="mt-2 text-[11px] text-muted">
                    Have a large group? Upload a spreadsheet{typeConfig.accepted_types?.length ? ` (${typeConfig.accepted_types.join(', ')})` : ''} in the next step.
                    {typeConfig.required_columns?.length ? ` Required columns: ${typeConfig.required_columns.join(', ')}.` : ''}
                  </p>
                )}
              </div>
            )}

            {/* Add-ons: shown on step 1 for non-configurable, step 4 for configurable */}
            {!isConfigurable && allowedAddons.length > 0 && (
              <div className="space-y-2">
                <p className={labelCls}>Add-ons</p>
                {allowedAddons.map((a) => {
                  const checked = selectedAddons.includes(a.id) || !!a.required;
                  return (
                    <label
                      key={a.id}
                      className={`flex items-start justify-between gap-3 rounded-xl p-3 ring-1 transition ${checked ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line cursor-pointer hover:ring-accent/40'}`}
                    >
                      <span className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!!a.required}
                          onChange={() => toggleAddon(a.id)}
                          className="mt-0.5 accent-accent"
                        />
                        <span>
                          <span className="font-semibold text-ink">{a.title}{a.required ? ' (Required)' : ''}</span>
                          {a.description && <span className="block text-xs text-muted">{a.description}</span>}
                        </span>
                      </span>
                      <span className="text-xs font-bold text-accent whitespace-nowrap">
                        + {formatMoney(Number(a.price) || 0)}
                        {a.billing_interval && a.billing_interval !== 'one-time' ? BILLING_SHORT[a.billing_interval] || '' : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            {/* Optional price proposal (when enabled) */}
            {listing.negotiation_enabled && (
              <div className="rounded-xl bg-card ring-1 ring-line p-5 space-y-3">
                <h4 className="font-display font-bold text-lg">
                  Negotiate price <span className="text-sm font-semibold text-muted">(optional)</span>
                </h4>
                <p className="text-sm text-muted">
                  Current price: <span className="font-semibold text-ink">{formatMoney(currentUnitPrice)}</span>
                  {effectiveQuantity > 1 ? ` × ${effectiveQuantity} = ${formatMoney(currentUnitPrice * effectiveQuantity)}` : ''}.
                  You can skip this and pay the listed price, or send a proposal. If the admin approves a discount, they create a coupon code for you that is applied automatically at checkout.
                </p>

                {negCouponCode && negStage !== 'coupon' && (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    Coupon {negCouponCode} from your earlier proposal is {couponCode === negCouponCode ? 'applied' : 'available'} at checkout.
                  </p>
                )}

                {negStage === 'idle' && (
                  <>
                    <form onSubmit={proposeNegotiation} className="space-y-3">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Your proposed price per unit (₦)</label>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={negProposedPrice}
                            onChange={(e) => setNegProposedPrice(Number(e.target.value) || 0)}
                            required
                            className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                          />
                        </div>
                        <div className="flex items-end">
                          <button
                            type="submit"
                            disabled={negLoading}
                            className="rounded-xl px-5 py-2.5 text-sm font-bold bg-gradient-cta text-white disabled:opacity-50 hover:opacity-90"
                          >
                            {negLoading ? 'Sending…' : 'Send proposal'}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Message to admin (optional)</label>
                        <textarea
                          value={negMessage}
                          onChange={(e) => setNegMessage(e.target.value)}
                          rows={2}
                          placeholder="e.g. I need this for a school project, can you offer a discount?"
                          className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                        />
                      </div>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Your name</label>
                          <input
                            value={negName}
                            onChange={(e) => setNegName(e.target.value)}
                            placeholder="Your name"
                            className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Email *</label>
                          <input
                            type="email"
                            required
                            value={negEmail}
                            onChange={(e) => setNegEmail(e.target.value)}
                            placeholder="you@email.com"
                            className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Phone / WhatsApp</label>
                          <input
                            type="tel"
                            value={negPhone}
                            onChange={(e) => setNegPhone(e.target.value)}
                            placeholder="Your phone number"
                            className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                          />
                        </div>
                      </div>
                    </form>
                    {negError && <p className="text-xs text-red-600">{negError}</p>}
                    <p className="text-xs text-muted">
                      Prefer to talk first? WhatsApp admin at{' '}
                      <a href="https://wa.me/2349154681851" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">09154681851</a>.
                    </p>
                  </>
                )}

                {negStage === 'pending' && (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-bold text-accent animate-pulse">Proposal sent</span>
                      <span className="text-muted">
                        Proposed price: <span className="font-semibold">{formatMoney(negotiation?.proposed_price ?? negProposedPrice)}</span>
                        {Number(negotiation?.proposed_quantity ?? effectiveQuantity) > 1
                          ? ` × ${Number(negotiation?.proposed_quantity ?? effectiveQuantity)}`
                          : ''}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      The admin will review your proposal. If they create a coupon for you, it will appear here and apply automatically at checkout. You can continue and pay the listed price right now if you don't want to wait.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/2349154681851?text=${encodeURIComponent(
                          `Hello, I proposed ${formatMoney(negotiation?.proposed_price ?? negProposedPrice)} for "${listing.title}" (${negEmail || contact.email}). Please review my proposal.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold bg-[#25D366] text-white hover:opacity-90"
                      >
                        WhatsApp 09154681851
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setNegotiation(null);
                          setNegStage('idle');
                          setNegError(null);
                        }}
                        className="rounded-xl px-4 py-2 text-xs font-bold ring-1 ring-line hover:bg-paper"
                      >
                        Start a new proposal
                      </button>
                    </div>
                  </>
                )}

                {negStage === 'coupon' && negCouponCode && (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Coupon created</span>
                      <span className="text-muted">The admin created a coupon for your proposal.</span>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-base font-bold">{negCouponCode}</span>
                        <button
                          type="button"
                          onClick={() => void copyNegCoupon()}
                          className="rounded-lg bg-card px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200"
                        >
                          {negCopied ? 'Copied ✓' : 'Copy code'}
                        </button>
                      </div>
                      {couponCode === negCouponCode ? (
                        <p className="mt-1 text-xs">Applied automatically at checkout — the discount is shown in your price breakdown.</p>
                      ) : (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                          <span>Apply it to your checkout:</span>
                          <button
                            type="button"
                            onClick={applyNegCoupon}
                            className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white"
                          >
                            Apply {negCouponCode}
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      You can continue to checkout now, or WhatsApp admin at{' '}
                      <a href="https://wa.me/2349154681851" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">09154681851</a> if you have questions.
                    </p>
                  </>
                )}

                {(negStage === 'closed' || negStage === 'expired') && (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700">
                        {negStage === 'closed' ? 'Dismissed' : 'Expired'}
                      </span>
                      <span className="text-muted">
                        {negStage === 'closed' ? 'The admin dismissed this proposal.' : 'This proposal expired.'} You can still check out at the listed price.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNegotiation(null);
                          setNegStage('idle');
                          setNegError(null);
                        }}
                        className="rounded-xl px-4 py-2 text-xs font-bold ring-1 ring-line hover:bg-paper"
                      >
                        Propose another price
                      </button>
                      <a
                        href="https://wa.me/2349154681851"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl px-4 py-2 text-xs font-bold bg-[#25D366] text-white hover:opacity-90"
                      >
                        WhatsApp 09154681851
                      </a>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Configurable Package: Step 2 Domain */}
        {isConfigurable && step === 2 && (
          <div className="space-y-2">
            <p className={labelCls}>Select a domain</p>
            {allowedDomains.length === 0 && <p className="text-xs text-muted">No domains are available for this package right now.</p>}
            {allowedDomains.map((d) => (
              <label key={d.id} className={`flex items-start justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${domainId === d.id ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}>
                <span className="flex items-start gap-2.5">
                  <input type="radio" name="domain_choice" checked={domainId === d.id} onChange={() => setDomainId(d.id)} className="mt-1 accent-accent" />
                  <span>
                    <span className="block font-semibold text-ink">{d.name}</span>
                    {(d.description || d.notes) && <span className="block text-xs text-muted">{d.description || d.notes}</span>}
                  </span>
                </span>
                <span className="text-right text-xs font-bold text-accent whitespace-nowrap">
                  New {formatMoney(Number(d.new_price ?? d.price) || 0)}
                  <span className="block font-normal text-muted">Renewal {formatMoney(Number(d.renewal_price ?? d.price) || 0)}</span>
                  <span className="block text-[10px] font-normal text-muted">{d.billing_interval}</span>
                </span>
              </label>
            ))}
            {selectedDomain && (
              <ServiceTypeChooser
                kind="domain"
                serviceType={domainServiceType}
                onChange={setDomainServiceType}
                newPrice={Number(selectedDomain.new_price ?? selectedDomain.price) || 0}
                renewalPrice={Number(selectedDomain.renewal_price ?? selectedDomain.price) || 0}
                billingInterval={selectedDomain.billing_interval}
              />
            )}
            {typeConfig.allow_no_domain !== false && (
              <label className={`flex items-center justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${domainId === null ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}>
                <span className="flex items-center gap-2.5">
                  <input type="radio" name="domain_choice" checked={domainId === null} onChange={() => setDomainId(null)} className="accent-accent" />
                  <span className="text-sm font-medium">No domain for now</span>
                </span>
                <span className="text-xs font-semibold text-muted">₦0</span>
              </label>
            )}
          </div>
        )}

        {/* Configurable Package: Step 3 Hosting */}
        {isConfigurable && step === 3 && (
          <div className="space-y-2">
            <p className={labelCls}>Select hosting</p>
            {allowedHosting.length === 0 && <p className="text-xs text-muted">No hosting options are available for this package right now.</p>}
            {allowedHosting.map((h) => (
              <label key={h.id} className={`flex items-start justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${hostingId === h.id ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}>
                <span className="flex items-start gap-2.5">
                  <input type="radio" name="hosting_choice" checked={hostingId === h.id} onChange={() => setHostingId(h.id)} className="mt-1 accent-accent" />
                  <span>
                    <span className="block font-semibold text-ink">{h.name}</span>
                    {(h.description || h.notes) && <span className="block text-xs text-muted">{h.description || h.notes}</span>}
                  </span>
                </span>
                <span className="text-right text-xs font-bold text-accent whitespace-nowrap">
                  New {formatMoney(Number(h.new_price ?? h.price) || 0)}
                  <span className="block font-normal text-muted">Renewal {formatMoney(Number(h.renewal_price ?? h.price) || 0)}</span>
                  <span className="block text-[10px] font-normal text-muted">{h.billing_interval}</span>
                </span>
              </label>
            ))}
            {selectedHosting && (
              <ServiceTypeChooser
                kind="hosting"
                serviceType={hostingServiceType}
                onChange={setHostingServiceType}
                newPrice={Number(selectedHosting.new_price ?? selectedHosting.price) || 0}
                renewalPrice={Number(selectedHosting.renewal_price ?? selectedHosting.price) || 0}
                billingInterval={selectedHosting.billing_interval}
              />
            )}
            {typeConfig.allow_no_hosting !== false && (
              <label className={`flex items-center justify-between gap-3 rounded-xl p-3 ring-1 cursor-pointer ${hostingId === null ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line hover:ring-accent/40'}`}>
                <span className="flex items-center gap-2.5">
                  <input type="radio" name="hosting_choice" checked={hostingId === null} onChange={() => setHostingId(null)} className="accent-accent" />
                  <span className="text-sm font-medium">I already have hosting / no hosting for now</span>
                </span>
                <span className="text-xs font-semibold text-muted">₦0</span>
              </label>
            )}
            <p className="text-[11px] text-muted">Choose New or Renewal to see the price that applies to your selection.</p>
          </div>
        )}

        {/* Configurable Package: Step 4 Add-ons */}
        {isConfigurable && step === 4 && (
          <div className="space-y-2">
            <p className={labelCls}>Additional services &amp; add-ons</p>
            {allowedAddons.length === 0 && <p className="text-xs text-muted">No optional add-ons for this package.</p>}
            {allowedAddons.map((a) => {
              const checked = selectedAddons.includes(a.id) || !!a.required;
              return (
                <label
                  key={a.id}
                  className={`flex items-start justify-between gap-3 rounded-xl p-3 ring-1 transition ${checked ? 'bg-accent/5 ring-accent' : 'bg-paper ring-line cursor-pointer hover:ring-accent/40'}`}
                >
                  <span className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!!a.required}
                      onChange={() => toggleAddon(a.id)}
                      className="mt-0.5 accent-accent"
                    />
                    <span>
                      <span className="font-semibold text-ink">{a.title}{a.required ? ' (Required)' : ''}</span>
                      {a.description && <span className="block text-xs text-muted">{a.description}</span>}
                      {a.billing_interval && a.billing_interval !== 'one-time' && (
                        <span className="mt-0.5 inline-block rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold text-muted ring-1 ring-line">
                          {a.billing_interval}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-accent whitespace-nowrap">
                    + {formatMoney(Number(a.price) || 0)}
                    {a.billing_interval && a.billing_interval !== 'one-time' ? BILLING_SHORT[a.billing_interval] || '' : ''}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {/* Final Step: customer details & checkout */}
        {step === finalStep && (
          <div className="space-y-4">
            {isAdvertising && selectedAdType && selectedAdDuration && (
              <div className="rounded-xl bg-paper p-3.5 text-xs ring-1 ring-line space-y-1">
                <p><span className="font-semibold">Ad type:</span> {selectedAdType.name}</p>
                <p><span className="font-semibold">Duration:</span> {selectedAdDuration.label || `${selectedAdDuration.days} day${Number(selectedAdDuration.days) === 1 ? '' : 's'}`}</p>
                <p><span className="font-semibold">Quantity:</span> {effectiveQuantity} × {formatMoney(currentUnitPrice)}</p>
              </div>
            )}
            {isConfigurable && (
              <div className="rounded-xl bg-paper p-3.5 text-xs ring-1 ring-line space-y-1">
                <p><span className="font-semibold">Package:</span> {selectedPackage?.name || 'Standard'} · {formatMoney(Number(selectedPackage?.price ?? listing.normal_price) || 0)}</p>
                <p>
                  <span className="font-semibold">Domain:</span>{' '}
                  {selectedDomain
                    ? `${selectedDomain.name} · ${domainServiceType === 'renewal' ? 'Renewal' : 'New'} (${formatMoney(domainPrice)})`
                    : 'None'}
                </p>
                <p>
                  <span className="font-semibold">Hosting:</span>{' '}
                  {selectedHosting
                    ? `${selectedHosting.name} · ${hostingServiceType === 'renewal' ? 'Renewal' : 'New'} (${formatMoney(hostingPrice)})`
                    : 'None / customer-provided'}
                </p>
                <p><span className="font-semibold">Add-ons:</span> {selectedAddons.length ? allowedAddons.filter((a) => selectedAddons.includes(a.id)).map((a) => a.title).join(', ') : 'None'}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="font-display font-bold">Your details</p>
              <div>
                <label htmlFor="buyer-name" className={labelCls}>Full name *</label>
                <input
                  id="buyer-name"
                  value={contact.name}
                  onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                  placeholder="Your full name"
                  className={inputCls}
                  autoComplete="name"
                />
              </div>
              <div>
                <label htmlFor="buyer-email" className={labelCls}>Email address *</label>
                <input
                  id="buyer-email"
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
                  placeholder="you@example.com"
                  className={inputCls}
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="buyer-phone" className={labelCls}>Phone / WhatsApp</label>
                <input
                  id="buyer-phone"
                  type="tel"
                  value={contact.phone}
                  onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="Optional"
                  className={inputCls}
                  autoComplete="tel"
                />
              </div>
            </div>

            {questions.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="font-display font-bold mb-3">Order details</p>
                {listingType === 'quantity_service' && typeConfig.required_columns?.length ? (
                  <p className="mb-3 rounded-lg bg-paper p-2.5 text-[11px] text-muted ring-1 ring-line">
                    Accepted spreadsheet types: {(typeConfig.accepted_types?.length ? typeConfig.accepted_types : ['csv', 'xlsx', 'xls']).join(', ')}.
                    {typeConfig.required_columns.length > 0 ? ` Required columns: ${typeConfig.required_columns.join(', ')}.` : ''}
                  </p>
                ) : null}
                <QuestionFields fields={questions} values={answers} onChange={(key, value) => setAnswers((prev) => ({ ...prev, [key]: value }))} />
              </div>
            )}

            <div className="border-t border-line pt-4 space-y-2">
              <label htmlFor="coupon-code" className={labelCls}>Coupon code</label>
              <div className="flex gap-2">
                <input
                  id="coupon-code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="e.g. LAUNCH20"
                  className={`${inputCls} font-mono uppercase`}
                />
                {couponCode ? (
                  <button type="button" onClick={removeCoupon} className="shrink-0 rounded-xl bg-paper px-3 py-2 text-xs font-bold ring-1 ring-line">Remove</button>
                ) : (
                  <button type="button" onClick={applyCoupon} disabled={!couponInput.trim()} className="shrink-0 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Apply</button>
                )}
              </div>
              {preview?.coupon_code && !preview.coupon_error && (
                <p className="text-xs font-semibold text-success">✓ {preview.coupon_code} applied — you saved {formatMoney(displayDiscount)}</p>
              )}
              {preview?.coupon_error && <p className="text-xs font-semibold text-danger">{preview.coupon_error}</p>}
              {previewError && <p className="text-xs font-semibold text-danger">{previewError}</p>}
            </div>

            <div className="border-t border-line pt-4 space-y-2">
              <label htmlFor="referral-code-input" className={labelCls}>Referral code (optional)</label>
              <input
                id="referral-code-input"
                value={referralCode}
                onChange={(e) => { const v = e.target.value.toUpperCase(); setReferralCode(v); saveReferralCode(v); }}
                placeholder="Auto-filled from referral links"
                className={`${inputCls} font-mono uppercase`}
              />
            </div>

            <div className="border-t border-line pt-4">
              <p className="font-display font-bold mb-2">Price breakdown</p>
              {previewLines.length > 0 ? (
                <ul className="space-y-1.5 text-sm">
                  {previewLines.map((line) => (
                    <li key={line.line_key} className="flex justify-between gap-3">
                      <span>
                        <span className="font-medium">
                          {line.component_type === 'package' ? `${line.component_name}` : line.component_type === 'domain' || line.component_type === 'hosting' || line.component_type === 'addon' ? line.component_name : line.component_name || 'Item'}
                        </span>
                        <span className="block text-[11px] text-muted">
                          {isAdvertising && line.description ? `${line.description} · ` : ''}
                          {line.quantity > 1 ? `${line.quantity} × ${formatMoney(line.unit_price)}` : line.component_type === 'package' ? (selectedPackage?.name ?? 'Package') : line.component_type === 'item' ? listing.title : line.component_type}
                          {line.billing_interval && line.billing_interval !== 'one-time' ? ` · ${line.billing_interval}` : ''}
                        </span>
                      </span>
                      <span className="font-semibold whitespace-nowrap">{formatMoney(line.total_price)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><span>{selectedPackage?.name || listing.title}</span><span className="font-semibold">{formatMoney(localEstimate)}</span></div>
                </div>
              )}
              <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
                <div className="flex justify-between text-muted"><span>Subtotal</span><span>{formatMoney(displaySubtotal)}</span></div>
                {displayDiscount > 0 && <div className="flex justify-between text-success"><span>Discount</span><span>−{formatMoney(displayDiscount)}</span></div>}
                <div className="flex justify-between font-display text-lg font-bold"><span>Total</span><span className="text-accent">{formatMoney(displayTotal)}</span></div>
                {previewLoading && <p className="text-[11px] text-muted">Rechecking price…</p>}
              </div>
            </div>

            {listing.negotiation_enabled && (
              <div className="rounded-xl bg-paper p-3.5 text-xs ring-1 ring-line space-y-2">
                <p className="font-display text-sm font-bold">Price negotiation</p>
                {negCouponCode ? (
                  <>
                    <p className="font-semibold text-emerald-700">
                      ✓ Coupon {negCouponCode} from your price proposal
                    </p>
                    {couponCode === negCouponCode ? (
                      <p className="text-muted">
                        Applied below — you save {formatMoney(displayDiscount)}.
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-muted">
                          {couponCode ? `You currently have ${couponCode} applied.` : 'This coupon is ready to use.'}
                        </span>
                        <button
                          type="button"
                          onClick={applyNegCoupon}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:opacity-90"
                        >
                          Apply {negCouponCode}
                        </button>
                      </div>
                    )}
                  </>
                ) : negStage === 'pending' ? (
                  <>
                    <p className="text-muted">
                      Your proposal is with the admin. If they create a coupon for you, it will appear here and apply automatically. You can pay the listed price right now if you don&apos;t want to wait.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/2349154681851?text=${encodeURIComponent(
                          `Hello, I proposed ${formatMoney(negotiation?.proposed_price ?? negProposedPrice)} for "${listing.title}" (${negEmail || contact.email}). Please review my proposal.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-[#25D366] px-3 py-1.5 font-bold text-white hover:opacity-90"
                      >
                        WhatsApp 09154681851
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-muted">
                      Negotiation is optional. You can pay the listed price now, or propose a price before paying.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="rounded-lg bg-card px-3 py-1.5 font-bold ring-1 ring-line hover:ring-accent/40"
                      >
                        ← Propose a price
                      </button>
                      <a
                        href={`https://wa.me/2349154681851?text=${encodeURIComponent(
                          `Hello, I want to negotiate the price of "${listing.title}" before paying.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-[#25D366] px-3 py-1.5 font-bold text-white hover:opacity-90"
                      >
                        WhatsApp 09154681851
                      </a>
                    </div>
                  </>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>
            )}

            <button
              type="button"
              onClick={() => void completePurchase()}
              disabled={busy || previewLoading || !!previewError}
              className="w-full rounded-xl bg-gradient-cta px-5 py-3.5 text-sm font-bold text-white shadow-card transition hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Preparing secure checkout…' : `Complete purchase · ${formatMoney(displayTotal)}`}
            </button>
            <p className="text-center text-[11px] text-muted">
              Secure Paystack payment · No cart step · Order tracking included
            </p>
          </div>
        )}

        {error && step !== finalStep && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>
        )}
        {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">{info}</p>}
        {previewError && step !== finalStep && step >= 2 && (
          <p className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 ring-1 ring-red-200">{previewError}</p>
        )}

        {/* Navigation */}
        {step < finalStep && (
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            {step > 1 ? (
              <button type="button" onClick={goBack} className="rounded-xl bg-paper px-4 py-2.5 text-xs font-bold text-muted ring-1 ring-line hover:text-ink">
                ← Back
              </button>
            ) : <span />}
            <button
              type="button"
              onClick={goNext}
              disabled={!!previewError && step >= 2}
              className="rounded-xl bg-gradient-cta px-5 py-2.5 text-sm font-bold text-white shadow-card transition hover:opacity-90 disabled:opacity-50"
            >
              {isConfigurable && step < 4 ? 'Continue →' : step === 1 && !isConfigurable ? 'Proceed to checkout →' : 'Continue to details →'}
            </button>
          </div>
        )}
        {step === finalStep && step > 1 && hasOptionStep && (
          <div className="border-t border-line pt-4">
            <button type="button" onClick={goBack} disabled={busy} className="rounded-xl bg-paper px-4 py-2.5 text-xs font-bold text-muted ring-1 ring-line hover:text-ink disabled:opacity-50">
              ← Back to {stepLabels[step - 2]?.toLowerCase() || 'options'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
