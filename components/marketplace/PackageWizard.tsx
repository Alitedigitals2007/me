'use client';

import { useState, useCallback } from 'react';
import { formatMoney } from '@/lib/utils';
import type { MarketplaceListing, MarketplaceAddon, MarketplaceRequiredField } from '@/lib/types';

interface PackageWizardProps {
  listing: MarketplaceListing;
  onComplete: (config: {
    listingId: number;
    quantity: number;
    addons: string[];
    customData: Record<string, string>;
    total: number;
  }) => void;
  className?: string;
}

type Addon = MarketplaceAddon;
type Field = MarketplaceRequiredField;

export default function PackageWizard({
  listing,
  onComplete,
  className,
}: PackageWizardProps) {
  const addons: Addon[] = Array.isArray(listing.addons) ? listing.addons : [];
  const fields: Field[] = Array.isArray(listing.required_fields) ? listing.required_fields : [];

  const [step, setStep] = useState(1);
  const [quantity, setQuantity] = useState(Math.max(1, listing.quantity_settings?.min ?? 1));
  const [selectedAddons, setSelectedAddons] = useState<string[]>(
    addons.filter((a) => a.required).map((a) => a.id)
  );
  const [customData, setCustomData] = useState<Record<string, string>>({});
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const uploadFile = async (field: Field, file: File): Promise<string> => {
    setUploadingField(field.key);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', field.type === 'image' || field.type === 'video' ? field.type : 'file');
      const res = await fetch('/api/marketplace/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed');
      return String(data.url);
    } finally {
      setUploadingField(null);
    }
  };

  const maxQty = listing.quantity_settings?.max ?? 99;
  const minQty = listing.quantity_settings?.min ?? 1;
  const stepQty = listing.quantity_settings?.step ?? 1;

  const basePrice = Number(listing.discounted_price ?? listing.normal_price);
  const addonPrice = addons
    .filter((a) => selectedAddons.includes(a.id) || a.required)
    .reduce((s, a) => s + Number(a.price), 0);
  const unitTotal = (basePrice + addonPrice) * quantity;
  const total = unitTotal;

  const nextStep = () => setStep((s) => Math.min(s + 1, 3));
  const prevStep = () => setStep((s) => Math.max(s - 1, 1));

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validate required fields
    for (const field of fields) {
      if (field.required && !customData[field.key]?.trim()) {
        return;
      }
    }
    setLoading(true);
    try {
      onComplete({
        listingId: listing.id,
        quantity,
        addons: selectedAddons,
        customData,
        total,
      });
    } finally {
      setLoading(false);
    }
  };

  const stepLabel = (n: number) => {
    switch (n) {
      case 1: return 'Choose Options';
      case 2: return 'Your Details';
      case 3: return 'Review & Add';
      default: return 'Review';
    }
  };

  const isStepValid = () => {
    if (step === 2) {
      for (const field of fields) {
        if (field.required && !customData[field.key]?.trim()) return false;
      }
    }
    return true;
  };

  return (
    <div className={`rounded-3xl bg-card ring-1 ring-line shadow-card p-6 md:p-8 ${className || ''}`}>
      <div className="mb-6">
        <h2 className="font-display font-extrabold text-2xl md:text-3xl text-ink">
          {listing.title}
        </h2>
        <p className="text-muted text-sm mt-1">
          {listing.short_description?.slice(0, 120)}…
        </p>
      </div>

      {/* Progress steps */}
      <div className="flex gap-2 mb-6">
        {[1, 2, 3].map((n) => (
          <div key={n} className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
              step >= n ? 'bg-accent text-white' : 'bg-paper text-muted ring-1 ring-line'
            }`}>{n}</div>
            {n < 3 && <div className={`h-0.5 flex-1 ${step > n ? 'bg-accent' : 'bg-line'}`} />}
            <span className={`text-xs font-semibold ${step === n ? 'text-accent' : 'text-muted'}`}>
              {stepLabel(n)}
            </span>
          </div>
        ))}
      </div>

      {/* Step content */}
      <div className="space-y-6">
        {/* Step 1: Choose Options */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted mb-2">Quantity</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(minQty, q - stepQty))}
                  disabled={quantity <= minQty}
                  className="w-10 h-10 rounded-lg bg-paper ring-1 ring-line text-accent font-bold hover:bg-accent/10 disabled:opacity-50"
                >
                  −
                </button>
                <input
                  type="number"
                  min={minQty}
                  max={maxQty}
                  step={stepQty}
                  value={quantity}
                  onChange={(e) => {
                    const v = Math.max(minQty, Math.min(maxQty, Number(e.target.value) || minQty));
                    setQuantity(v - (v % stepQty) + (v % stepQty === 0 ? 0 : stepQty));
                  }}
                  className="w-20 h-10 text-center text-lg font-bold bg-paper ring-1 ring-line rounded-xl outline-none focus:ring-2 focus:ring-accent/50"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + stepQty))}
                  disabled={quantity >= maxQty}
                  className="w-10 h-10 rounded-lg bg-paper ring-1 ring-line text-accent font-bold hover:bg-accent/10 disabled:opacity-50"
                >
                  +
                </button>
                <span className="text-xs text-muted ml-auto">
                  {listing.stock === null ? 'Unlimited' : `${listing.stock} available`}
                </span>
              </div>
            </div>

            {addons.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-muted mb-3">Add-ons</p>
                <div className="space-y-2">
                  {addons.map((a) => {
                    const isSelected = selectedAddons.includes(a.id) || a.required;
                    return (
                      <label
                        key={a.id}
                        onClick={() => !a.required && toggleAddon(a.id)}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition-all border-2 ${
                          isSelected
                            ? 'bg-accent/5 text-accent border-accent'
                            : 'bg-paper border-line text-ink hover:border-accent/40'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-ink">{a.title}</div>
                          {a.price > 0 && (
                            <div className="text-xs text-muted">+ {formatMoney(a.price)}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {a.required && (
                            <span className="text-[10px] font-bold uppercase tracking-wide bg-accent/10 text-accent px-2 py-0.5 rounded">
                              Required
                            </span>
                          )}
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => !a.required && toggleAddon(a.id)}
                            disabled={a.required}
                            className={`w-5 h-5 rounded ${
                              isSelected ? 'bg-accent border-accent' : 'bg-paper border-line'
                            }`}
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-between border-t border-line pt-3 font-display font-bold text-lg">
              <span>Package Total</span>
              <span className="text-accent">{formatMoney(total)}</span>
            </div>
          </div>
        )}

        {/* Step 2: Your Details */}
        {step === 2 && fields.length > 0 && (
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted mb-2">
              Fill in the details needed for your order:
            </p>
            <div className="space-y-3">
              {fields.map((field) => {
                const value = customData[field.key] || '';
                const isRequired = field.required;
                return (
                  <div key={field.key} className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wide text-muted">
                      {field.label} {isRequired && <span className="text-accent">*</span>}
                    </label>
                    {field.type === 'select' && field.options ? (
                      <select
                        value={value}
                        onChange={(e) =>
                          setCustomData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        required={isRequired}
                        className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50 text-sm"
                      >
                        <option value="">Select…</option>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'radio' && field.options ? (
                      <div className="space-y-1.5" role="radiogroup" aria-label={field.label}>
                        {field.options.map((opt) => (
                          <label key={opt} className="flex items-center gap-2 rounded-lg bg-paper p-2 ring-1 ring-line cursor-pointer">
                            <input
                              type="radio"
                              name={field.key}
                              value={opt}
                              checked={value === opt}
                              onChange={() =>
                                setCustomData((prev) => ({ ...prev, [field.key]: opt }))
                              }
                              required={isRequired}
                              className="accent-accent"
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    ) : field.type === 'checkbox' ? (
                      <label className="flex items-center gap-2 rounded-lg bg-paper p-2 ring-1 ring-line cursor-pointer">
                        <input
                          type="checkbox"
                          checked={value === 'Yes'}
                          onChange={(e) =>
                            setCustomData((prev) => ({
                              ...prev,
                              [field.key]: e.target.checked ? 'Yes' : '',
                            }))
                          }
                          required={isRequired}
                          className="accent-accent"
                        />
                        {field.label}
                      </label>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        value={value}
                        onChange={(e) =>
                          setCustomData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        required={isRequired}
                        rows={3}
                        className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50 text-sm"
                      />
                    ) : field.type === 'file' || field.type === 'image' || field.type === 'video' ? (
                      <div className="space-y-1.5">
                        <input
                          type="file"
                          accept={
                            field.type === 'image'
                              ? 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif'
                              : field.type === 'video'
                                ? 'video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v'
                                : undefined
                          }
                          required={isRequired && !value}
                          disabled={uploadingField === field.key}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const url = await uploadFile(field, file);
                              setCustomData((prev) => ({ ...prev, [field.key]: url }));
                            } catch (err) {
                              setCustomData((prev) => ({ ...prev, [field.key]: '' }));
                            }
                          }}
                          className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-accent"
                        />
                        <p className="text-[11px] text-muted">
                          {field.type === 'image'
                            ? 'Images up to 10MB (JPG, PNG, WebP, GIF, AVIF, BMP, HEIC; no SVG).'
                            : field.type === 'video'
                              ? 'Videos up to 25MB (MP4, WebM, MOV, OGG).'
                              : 'Images (no SVG), videos, PDFs, ZIP, EPUB or Office documents.'}
                        </p>
                        {uploadingField === field.key && <p className="text-xs font-semibold text-accent">Uploading…</p>}
                        {value && (
                          <div className="rounded-xl bg-paper p-2.5 ring-1 ring-line">
                            {/\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)(\?|$)/i.test(value) ? (
                              <img src={value} alt="Preview" className="max-h-48 w-auto rounded-lg object-contain" />
                            ) : /\.(mp4|m4v|webm|mov|ogv|ogg)(\?|$)/i.test(value) ? (
                              <video src={value} controls playsInline preload="metadata" className="max-h-64 w-full rounded-lg bg-black" />
                            ) : null}
                            <p className="mt-2 flex items-center gap-2 text-xs text-success">
                              ✓ Uploaded
                              <a href={value} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Open file ↗</a>
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <input
                        type={
                          field.type === 'phone'
                            ? 'tel'
                            : field.type === 'date'
                              ? 'date'
                              : field.type === 'number'
                                ? 'number'
                                : field.type === 'email'
                                  ? 'email'
                                  : 'text'
                        }
                        value={value}
                        onChange={(e) =>
                          setCustomData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        required={isRequired}
                        placeholder={field.type === 'date' ? '' : field.label}
                        className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50 text-sm"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {step === 2 && fields.length === 0 && (
          <div className="text-center py-10">
            <p className="text-muted">No additional details needed for this item.</p>
          </div>
        )}

        {/* Step 3: Review & Add */}
        {step === 3 && (
          <div className="bg-paper rounded-xl p-5 ring-1 ring-line">
            <h3 className="font-display font-bold text-lg mb-4">Review Your Order</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Item</span>
                <span className="font-semibold">{listing.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Quantity</span>
                <span className="font-semibold">{quantity}</span>
              </div>
              {selectedAddons.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Add-ons</span>
                  <span className="font-semibold">
                    {addons
                      .filter((a) => selectedAddons.includes(a.id))
                      .map((a) => a.title)
                      .join(', ')}
                  </span>
                </div>
              )}
              {Object.entries(customData).length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Details</span>
                  <span className="font-semibold">
                    {Object.entries(customData)
                      .filter(([, v]) => v.trim())
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(', ')}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-3 font-display font-bold text-xl">
                <span>Total</span>
                <span className="text-accent">{formatMoney(total)}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                onClick={prevStep}
                disabled={loading}
                className="flex-1 rounded-xl px-5 py-2.5 text-sm font-bold text-muted ring-1 ring-line hover:bg-paper transition disabled:opacity-50"
              >
                ← Edit
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || !isStepValid()}
                className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-bold transition-all disabled:opacity-50 ${
                  loading ? 'bg-line text-muted' : 'bg-gradient-cta text-white hover:opacity-90'
                }`}
              >
                {loading ? 'Adding…' : `Add to Cart · ${formatMoney(total)}`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      {step > 1 && step < 3 && (
        <div className="mt-8 flex justify-between">
          <button
            onClick={prevStep}
            className="rounded-xl px-5 py-2.5 text-sm font-bold text-muted ring-1 ring-line hover:bg-paper"
          >
            ← Back
          </button>
          <button
            onClick={nextStep}
            disabled={!isStepValid()}
            className="rounded-xl px-5 py-2.5 text-sm font-bold bg-gradient-cta text-white hover:opacity-90 disabled:opacity-50"
          >
            Continue →
          </button>
        </div>
      )}
      {step === 3 && (
        <div className="mt-8 flex justify-end">
          <button
            onClick={prevStep}
            className="rounded-xl px-5 py-2.5 text-sm font-bold text-muted ring-1 ring-line hover:bg-paper mr-3"
          >
            ← Edit
          </button>
        </div>
      )}
    </div>
  );
}
