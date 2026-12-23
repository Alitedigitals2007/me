'use client';

import { useState } from 'react';
import type { AdDurationOption, AdTypeOption, DomainHostingItem, ListingTypeConfig } from '@/lib/types';
import { BILLING_INTERVALS, LISTING_QUESTION_TYPES, type CanonicalListingType, type BillingIntervalValue } from '@/lib/marketplace-input';

export const inputCls =
  'w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent';
export const labelCls = 'block text-xs font-semibold text-ink-soft mb-1';
export const tinyBtn =
  'rounded-lg bg-card px-3 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50';
export const removeBtn = 'rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200';

export const LISTING_TYPE_CARDS: { value: CanonicalListingType; label: string; icon: string; hint: string }[] = [
  { value: 'course', label: 'Course', icon: '🎓', hint: 'Duration, outcomes, requirements and course materials.' },
  { value: 'digital_product', label: 'Digital Product', icon: '💾', hint: 'Themes, plugins, templates, scripts and downloads.' },
  { value: 'configurable_package', label: 'Configurable Package', icon: '🧩', hint: 'Packages, domains, hosting and add-ons in one listing.' },
  { value: 'quantity_service', label: 'Quantity-Based Service', icon: '🧮', hint: 'Per-person or per-unit pricing with tiers and spreadsheets.' },
  { value: 'token', label: 'Token / Scratch Card', icon: '🎫', hint: 'NECO scratch cards, exam tokens and similar items.' },
  { value: 'simple_product', label: 'Simple Product', icon: '📦', hint: 'A straightforward product with a fixed price.' },
  { value: 'advertising', label: 'Advertising', icon: '📣', hint: 'Ad types with duration-based pricing (e.g. status ads for 1, 3 or 7 days).' },
];

export const QUESTION_TYPE_OPTIONS = LISTING_QUESTION_TYPES.map((t) => ({
  value: t,
  label:
    t === 'text' ? 'Short text'
    : t === 'textarea' ? 'Long text'
    : t === 'number' ? 'Number'
    : t === 'email' ? 'Email'
    : t === 'phone' ? 'Phone'
    : t === 'select' ? 'Dropdown'
    : t === 'radio' ? 'Radio buttons'
    : t === 'checkbox' ? 'Checkbox (single)'
    : t === 'checkboxes' ? 'Checkboxes (multiple)'
    : t === 'date' ? 'Date'
    : t === 'file' ? 'File upload'
    : t === 'image' ? 'Image upload'
    : t === 'video' ? 'Video upload'
    : t,
}));

export const BILLING_LABELS: Record<string, string> = {
  'one-time': 'One-time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
  weekly: 'Weekly',
  daily: 'Daily',
};

export interface PackageDraft {
  id: string;
  name: string;
  description: string;
  price: string;
  billing_interval: BillingIntervalValue;
  features: string;
  is_default: boolean;
  available_domain_ids: number[];
  available_hosting_ids: number[];
  available_addon_ids: string[];
}

export interface AddonDraft {
  id: string;
  title: string;
  description: string;
  price: string;
  billing_interval: BillingIntervalValue;
  required: boolean;
  commissionable: boolean;
}

export interface QuestionDraft {
  key: string;
  label: string;
  type: string;
  options: string;
  required: boolean;
  help_text: string;
  min: string;
  max: string;
  pattern: string;
}

function slugKey(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
}

export function newPackageDraft(isDefault: boolean, index: number): PackageDraft {
  return {
    id: `package_${Date.now()}_${index}`,
    name: '',
    description: '',
    price: '',
    billing_interval: 'one-time',
    features: '',
    is_default: isDefault,
    available_domain_ids: [],
    available_hosting_ids: [],
    available_addon_ids: [],
  };
}

export function packageDraftsFromListing(raw: unknown): PackageDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r, i) => {
    const p = (r ?? {}) as Record<string, unknown>;
    return {
      id: String(p.id ?? `package_${i + 1}`),
      name: String(p.name ?? ''),
      description: String(p.description ?? ''),
      price: p.price != null ? String(p.price) : '',
      billing_interval: (BILLING_INTERVALS as readonly string[]).includes(String(p.billing_interval))
        ? (String(p.billing_interval) as BillingIntervalValue)
        : 'one-time',
      features: Array.isArray(p.features) ? (p.features as unknown[]).map(String).join('\n') : String(p.features ?? ''),
      is_default: p.is_default === true,
      available_domain_ids: Array.isArray(p.available_domain_ids) ? (p.available_domain_ids as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0) : [],
      available_hosting_ids: Array.isArray(p.available_hosting_ids) ? (p.available_hosting_ids as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0) : [],
      available_addon_ids: Array.isArray(p.available_addon_ids) ? (p.available_addon_ids as unknown[]).map(String) : [],
    };
  });
}

export function packagePayload(drafts: PackageDraft[]) {
  const cleaned = drafts
    .map((p, i) => ({
      id: p.id || slugKey(p.name) || `package_${i + 1}`,
      name: p.name.trim(),
      description: p.description.trim(),
      price: Number(p.price) || 0,
      billing_interval: p.billing_interval,
      features: p.features.split(/\r?\n|,/).map((f) => f.trim()).filter(Boolean),
      is_default: p.is_default,
      sort_order: i,
      ...(p.available_domain_ids.length ? { available_domain_ids: p.available_domain_ids } : {}),
      ...(p.available_hosting_ids.length ? { available_hosting_ids: p.available_hosting_ids } : {}),
      ...(p.available_addon_ids.length ? { available_addon_ids: p.available_addon_ids } : {}),
    }))
    .filter((p) => p.name);
  if (cleaned.length && !cleaned.some((p) => p.is_default)) cleaned[0].is_default = true;
  return cleaned;
}

export function addonDraftsFromListing(raw: unknown): AddonDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r, i) => {
    const a = (r ?? {}) as Record<string, unknown>;
    return {
      id: String(a.id ?? `addon_${i + 1}`),
      title: String(a.title ?? ''),
      description: String(a.description ?? ''),
      price: a.price != null ? String(a.price) : '',
      billing_interval: (BILLING_INTERVALS as readonly string[]).includes(String(a.billing_interval))
        ? (String(a.billing_interval) as BillingIntervalValue)
        : 'one-time',
      required: a.required === true,
      commissionable: a.commissionable !== false,
    };
  });
}

export function addonDraftsFromPayload(raw: unknown): AddonDraft[] {
  return addonDraftsFromListing(raw);
}

export function addonsPayload(drafts: AddonDraft[]) {
  return drafts
    .map((a, i) => ({
      id: a.id || `${slugKey(a.title) || 'addon'}_${i + 1}`,
      title: a.title.trim(),
      description: a.description.trim(),
      price: Number(a.price) || 0,
      billing_interval: a.billing_interval,
      required: a.required,
      commissionable: a.commissionable,
    }))
    .filter((a) => a.title);
}

export function questionDraftsFromListing(raw: unknown): QuestionDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r, i) => {
    const q = (r ?? {}) as Record<string, unknown>;
    const validation = q.validation && typeof q.validation === 'object' ? (q.validation as Record<string, unknown>) : {};
    return {
      key: String(q.key ?? `question_${i + 1}`),
      label: String(q.label ?? ''),
      type: String(q.type ?? 'text'),
      options: Array.isArray(q.options) ? (q.options as unknown[]).map(String).join(', ') : String(q.options ?? ''),
      required: q.required === true,
      help_text: String(q.help_text ?? ''),
      min: validation.min != null ? String(validation.min) : '',
      max: validation.max != null ? String(validation.max) : '',
      pattern: String(validation.pattern ?? ''),
    };
  });
}

export function questionsPayload(drafts: QuestionDraft[]) {
  return drafts
    .map((q, i) => {
      const label = q.label.trim();
      if (!label) return null;
      const key = (q.key.trim() || slugKey(label) || `question_${i + 1}`).slice(0, 60);
      const validation: { min?: number; max?: number; pattern?: string } = {};
      if (q.min !== '' && Number.isFinite(Number(q.min))) validation.min = Number(q.min);
      if (q.max !== '' && Number.isFinite(Number(q.max))) validation.max = Number(q.max);
      if (q.pattern.trim()) validation.pattern = q.pattern.trim();
      return {
        key,
        label,
        type: q.type,
        required: q.required,
        help_text: q.help_text.trim() || undefined,
        validation: Object.keys(validation).length ? validation : undefined,
        order: i,
        ...(q.type === 'select' || q.type === 'radio' || q.type === 'checkboxes'
          ? { options: q.options.split(/[,\n]/).map((o) => o.trim()).filter(Boolean) }
          : {}),
      };
    })
    .filter((q): q is NonNullable<typeof q> => !!q);
}

/* ---------------------------- Package Builder ---------------------------- */

export function PackageBuilder({
  packages,
  onChange,
  inventory = [],
  addons = [],
  required = false,
  title = 'Packages',
  hint,
}: {
  packages: PackageDraft[];
  onChange: (next: PackageDraft[]) => void;
  inventory?: DomainHostingItem[];
  addons?: AddonDraft[];
  required?: boolean;
  title?: string;
  hint?: string;
}) {
  const domains = inventory.filter((i) => i.kind === 'domain' && i.is_active);
  const hosting = inventory.filter((i) => i.kind === 'hosting' && i.is_active);
  const update = (i: number, patch: Partial<PackageDraft>) =>
    onChange(packages.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= packages.length) return;
    const next = [...packages];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const setDefault = (i: number) => onChange(packages.map((p, j) => ({ ...p, is_default: j === i })));
  const add = () => onChange([...packages, newPackageDraft(packages.length === 0, packages.length)]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-muted">{title}</p>
          {hint && <p className="text-[11px] text-muted mt-0.5">{hint}</p>}
        </div>
        <button type="button" onClick={add} className={tinyBtn}>+ Add package</button>
      </div>
      {packages.length === 0 && (
        <p className="rounded-xl bg-paper p-3 text-xs text-muted ring-1 ring-line">
          {required ? 'Add at least one package before publishing.' : 'No packages yet. Add packages if customers should choose between options.'}
        </p>
      )}
      {packages.map((p, i) => (
        <div key={p.id} className={`rounded-xl bg-paper p-4 ring-1 space-y-3 ${p.is_default ? 'ring-accent/50' : 'ring-line'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-muted">Package {i + 1}</span>
              {p.is_default && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">Default</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={tinyBtn} aria-label="Move package up">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === packages.length - 1} className={tinyBtn} aria-label="Move package down">↓</button>
              {!p.is_default && (
                <button type="button" onClick={() => setDefault(i)} className={tinyBtn}>Set as default</button>
              )}
              <button type="button" onClick={() => onChange(packages.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Package name</label>
              <input value={p.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="e.g. Premium" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Price (₦)</label>
              <input type="number" min="0" step="0.01" value={p.price} onChange={(e) => update(i, { price: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Billing interval</label>
              <select value={p.billing_interval} onChange={(e) => update(i, { billing_interval: e.target.value as BillingIntervalValue })} className={inputCls}>
                {BILLING_INTERVALS.map((b) => <option key={b} value={b}>{BILLING_LABELS[b] || b}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Package description</label>
              <textarea rows={2} value={p.description} onChange={(e) => update(i, { description: e.target.value })} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Features included (one per line)</label>
              <textarea rows={3} value={p.features} onChange={(e) => update(i, { features: e.target.value })} placeholder={'Feature one\nFeature two'} className={inputCls} />
            </div>
          </div>
          {(domains.length > 0 || hosting.length > 0 || addons.length > 0) && (
            <details className="rounded-lg bg-card p-3 ring-1 ring-line">
              <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-muted">
                Options available with this package <span className="font-normal normal-case tracking-normal">(empty = all options enabled on the listing)</span>
              </summary>
              <div className="mt-3 grid sm:grid-cols-3 gap-3 text-xs">
                {domains.length > 0 && (
                  <div>
                    <p className="font-bold text-muted mb-1">Domains</p>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {domains.map((d) => (
                        <label key={d.id} className="flex items-start gap-1.5">
                          <input
                            type="checkbox"
                            checked={p.available_domain_ids.includes(d.id)}
                            onChange={(e) => update(i, {
                              available_domain_ids: e.target.checked
                                ? [...p.available_domain_ids, d.id]
                                : p.available_domain_ids.filter((id) => id !== d.id),
                            })}
                            className="mt-0.5 accent-accent"
                          />
                          <span>{d.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {hosting.length > 0 && (
                  <div>
                    <p className="font-bold text-muted mb-1">Hosting</p>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {hosting.map((h) => (
                        <label key={h.id} className="flex items-start gap-1.5">
                          <input
                            type="checkbox"
                            checked={p.available_hosting_ids.includes(h.id)}
                            onChange={(e) => update(i, {
                              available_hosting_ids: e.target.checked
                                ? [...p.available_hosting_ids, h.id]
                                : p.available_hosting_ids.filter((id) => id !== h.id),
                            })}
                            className="mt-0.5 accent-accent"
                          />
                          <span>{h.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {addons.length > 0 && (
                  <div>
                    <p className="font-bold text-muted mb-1">Add-ons</p>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {addons.filter((a) => a.title.trim()).map((a) => (
                        <label key={a.id} className="flex items-start gap-1.5">
                          <input
                            type="checkbox"
                            checked={p.available_addon_ids.includes(a.id)}
                            onChange={(e) => update(i, {
                              available_addon_ids: e.target.checked
                                ? [...p.available_addon_ids, a.id]
                                : p.available_addon_ids.filter((id) => id !== a.id),
                            })}
                            className="mt-0.5 accent-accent"
                          />
                          <span>{a.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------- Add-on Builder ---------------------------- */

export function AddonBuilder({ addons, onChange }: { addons: AddonDraft[]; onChange: (next: AddonDraft[]) => void }) {
  const update = (i: number, patch: Partial<AddonDraft>) => onChange(addons.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black uppercase tracking-wider text-muted">Add-ons &amp; optional services</p>
        <button
          type="button"
          onClick={() => onChange([...addons, {
            id: `addon_${Date.now()}_${addons.length}`,
            title: '', description: '', price: '', billing_interval: 'one-time', required: false, commissionable: true,
          }])}
          className={tinyBtn}
        >+ Add add-on</button>
      </div>
      {addons.length === 0 && <p className="text-xs text-muted">No add-ons yet — add optional services with their own price and billing type.</p>}
      {addons.map((a, i) => (
        <div key={a.id} className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
          <div className="grid sm:grid-cols-[1.5fr_1fr_1fr_auto] gap-2 items-end">
            <div>
              <label className={labelCls}>Add-on title *</label>
              <input value={a.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="e.g. Monthly maintenance" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Price (₦)</label>
              <input type="number" min="0" step="0.01" value={a.price} onChange={(e) => update(i, { price: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Billing type</label>
              <select value={a.billing_interval} onChange={(e) => update(i, { billing_interval: e.target.value as BillingIntervalValue })} className={inputCls}>
                {BILLING_INTERVALS.map((b) => <option key={b} value={b}>{BILLING_LABELS[b] || b}</option>)}
              </select>
            </div>
            <button type="button" onClick={() => onChange(addons.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <input value={a.description} onChange={(e) => update(i, { description: e.target.value })} placeholder="What does this add-on include?" className={inputCls} />
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={a.required} onChange={(e) => update(i, { required: e.target.checked })} className="accent-accent" /> Required
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={a.commissionable} onChange={(e) => update(i, { commissionable: e.target.checked })} className="accent-accent" /> Commissionable
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------- Question Builder ---------------------------- */

export function QuestionBuilder({
  questions,
  onChange,
  fileQuestionKeys,
}: {
  questions: QuestionDraft[];
  onChange: (next: QuestionDraft[]) => void;
  fileQuestionKeys?: string[];
}) {
  const update = (i: number, patch: Partial<QuestionDraft>) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black uppercase tracking-wider text-muted">Custom checkout questions</p>
        <button
          type="button"
          onClick={() => onChange([...questions, {
            key: '', label: '', type: 'text', options: '', required: false, help_text: '', min: '', max: '', pattern: '',
          }])}
          className={tinyBtn}
        >+ Add question</button>
      </div>
      {questions.length === 0 && <p className="text-xs text-muted">No custom questions yet. Answers are saved against the exact order item.</p>}
      {questions.map((q, i) => (
        <div key={i} className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
          <div className="grid sm:grid-cols-[1.4fr_1fr_1fr_auto] gap-2 items-end">
            <div>
              <label className={labelCls}>Question label *</label>
              <input value={q.label} onChange={(e) => update(i, { label: e.target.value })} placeholder="e.g. Matriculation number" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Field type</label>
              <select value={q.type} onChange={(e) => update(i, { type: e.target.value })} className={inputCls}>
                {QUESTION_TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Key (auto if blank)</label>
              <input value={q.key} onChange={(e) => update(i, { key: e.target.value })} placeholder={slugKey(q.label) || 'answer_key'} className={inputCls} />
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => { if (i === 0) return; const n = [...questions]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }} disabled={i === 0} className={tinyBtn} aria-label="Move question up">↑</button>
              <button type="button" onClick={() => { if (i === questions.length - 1) return; const n = [...questions]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); }} disabled={i === questions.length - 1} className={tinyBtn} aria-label="Move question down">↓</button>
              <button type="button" onClick={() => onChange(questions.filter((_, j) => j !== i))} className={removeBtn}>✕</button>
            </div>
          </div>
          {(q.type === 'select' || q.type === 'radio' || q.type === 'checkboxes') && (
            <div>
              <label className={labelCls}>Options (comma or new line separated) *</label>
              <input value={q.options} onChange={(e) => update(i, { options: e.target.value })} placeholder="Option A, Option B, Option C" className={inputCls} />
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Help text</label>
              <input value={q.help_text} onChange={(e) => update(i, { help_text: e.target.value })} placeholder="Optional guidance shown under the field" className={inputCls} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelCls}>Min</label>
                <input value={q.min} onChange={(e) => update(i, { min: e.target.value })} placeholder="—" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Max</label>
                <input value={q.max} onChange={(e) => update(i, { max: e.target.value })} placeholder="—" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Pattern</label>
                <input value={q.pattern} onChange={(e) => update(i, { pattern: e.target.value })} placeholder="regex (optional)" className={inputCls} />
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={q.required} onChange={(e) => update(i, { required: e.target.checked })} className="accent-accent" />
            Required before checkout
          </label>
          {fileQuestionKeys && fileQuestionKeys.length > 0 && q.key && fileQuestionKeys.includes(q.key) && (
            <p className="text-[11px] text-accent font-semibold">This file field can be used as the participant spreadsheet field.</p>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------- Advertising Builder ---------------------------- */

interface AdDurationDraft {
  days: string;
  price: string;
  label: string;
}

interface AdTypeDraft {
  id: string;
  name: string;
  description: string;
  durations: AdDurationDraft[];
}

function adDraftsFromConfig(raw: unknown): AdTypeDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    const t = (r ?? {}) as Record<string, unknown>;
    const durations = Array.isArray(t.durations) ? t.durations : [];
    return {
      id: String(t.id ?? ''),
      name: String(t.name ?? ''),
      description: String(t.description ?? ''),
      durations: durations.map((rd) => {
        const d = (rd ?? {}) as Record<string, unknown>;
        return {
          days: d.days != null ? String(d.days) : '',
          price: d.price != null ? String(d.price) : '',
          label: String(d.label ?? ''),
        };
      }),
    };
  });
}

function adTypesFromDrafts(drafts: AdTypeDraft[]): AdTypeOption[] {
  return drafts
    .filter((t) => t.name.trim())
    .map((t) => {
      const durations: AdDurationOption[] = t.durations
        .map((d) => {
          const days = Math.floor(Number(d.days));
          const priceRaw = d.price.trim();
          if (!priceRaw) return null;
          const price = Number(priceRaw);
          if (!Number.isFinite(days) || days < 1 || days > 365) return null;
          if (!Number.isFinite(price) || price < 0) return null;
          const item: AdDurationOption = { days, price: Math.round(price * 100) / 100 };
          if (d.label.trim()) item.label = d.label.trim().slice(0, 80);
          return item;
        })
        .filter((d): d is AdDurationOption => !!d)
        .sort((a, b) => a.days - b.days);
      return {
        id: t.id.trim(),
        name: t.name.trim(),
        ...(t.description.trim() ? { description: t.description.trim() } : {}),
        durations,
      };
    });
}

export function AdvertisingBuilder({
  value,
  onChange,
}: {
  value: ListingTypeConfig;
  onChange: (next: ListingTypeConfig) => void;
}) {
  const [types, setTypes] = useState<AdTypeDraft[]>(() => adDraftsFromConfig(value.ad_types));

  const apply = (next: AdTypeDraft[]) => {
    setTypes(next);
    onChange({ ...value, ad_types: adTypesFromDrafts(next) });
  };
  const updateType = (ti: number, patch: Partial<AdTypeDraft>) =>
    apply(types.map((t, j) => (j === ti ? { ...t, ...patch } : t)));
  const updateDuration = (ti: number, di: number, patch: Partial<AdDurationDraft>) =>
    apply(
      types.map((t, j) =>
        j === ti
          ? { ...t, durations: t.durations.map((d, k) => (k === di ? { ...d, ...patch } : d)) }
          : t
      )
    );
  const addType = () =>
    apply([
      ...types,
      { id: '', name: '', description: '', durations: [{ days: '1', price: '', label: '' }] },
    ]);
  const addDuration = (ti: number) => {
    const t = types[ti];
    const maxDays = t.durations.reduce((m, d) => Math.max(m, Math.floor(Number(d.days)) || 0), 0);
    updateType(ti, {
      durations: [...t.durations, { days: String(maxDays + 1), price: '', label: '' }],
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-muted">Ad types &amp; duration prices</p>
          <p className="mt-0.5 text-[11px] text-muted">
            Buyers choose an ad type and how many days to run it. Each duration has its own price; totals multiply by quantity.
          </p>
        </div>
        <button type="button" onClick={addType} className={tinyBtn}>+ Add ad type</button>
      </div>
      {types.length === 0 && (
        <p className="rounded-xl bg-card p-3 text-xs text-muted ring-1 ring-line">
          No ad types yet. Add at least one (e.g. WhatsApp Status Ad) with duration prices (e.g. 1 day, 3 days, 7 days).
        </p>
      )}
      {types.map((t, ti) => (
        <div key={`${t.id || 'ad-type'}-${ti}`} className="rounded-xl bg-card p-4 ring-1 ring-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-muted">Ad type {ti + 1}</span>
            <button type="button" onClick={() => apply(types.filter((_, j) => j !== ti))} className={removeBtn}>Remove ad type</button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Ad type name *</label>
              <input
                value={t.name}
                onChange={(e) => updateType(ti, { name: e.target.value })}
                placeholder="e.g. WhatsApp Status Ad"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Description (optional)</label>
              <input
                value={t.description}
                onChange={(e) => updateType(ti, { description: e.target.value })}
                placeholder="Where the ad appears and what the buyer gets"
                className={inputCls}
              />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Durations &amp; prices</p>
              <button type="button" onClick={() => addDuration(ti)} className={tinyBtn}>+ Add duration</button>
            </div>
            {t.durations.length === 0 && (
              <p className="text-[11px] text-muted">Add at least one duration (in days) with a price.</p>
            )}
            {t.durations.map((d, di) => (
              <div key={di} className="grid sm:grid-cols-[0.7fr_0.9fr_1.2fr_auto] gap-2 items-end">
                <div>
                  <label className={labelCls}>Days *</label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={d.days}
                    onChange={(e) => updateDuration(ti, di, { days: e.target.value })}
                    placeholder="e.g. 1"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Price (₦) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={d.price}
                    onChange={(e) => updateDuration(ti, di, { price: e.target.value })}
                    placeholder="e.g. 1500"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Label (optional)</label>
                  <input
                    value={d.label}
                    onChange={(e) => updateDuration(ti, di, { label: e.target.value })}
                    placeholder="e.g. 3 days"
                    className={inputCls}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateType(ti, { durations: t.durations.filter((_, k) => k !== di) })
                  }
                  className={removeBtn}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------- Type-specific fields ---------------------------- */

function linesToList(value: string): string[] {
  return value.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
}

export function TypeSpecificFields({
  listingType,
  value,
  onChange,
  inventory,
}: {
  listingType: CanonicalListingType;
  value: ListingTypeConfig;
  onChange: (next: ListingTypeConfig) => void;
  inventory: DomainHostingItem[];
}) {
  const set = (patch: Partial<ListingTypeConfig>) => onChange({ ...value, ...patch });

  if (listingType === 'course') {
    return (
      <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Course duration</label>
            <input value={String(value.duration ?? '')} onChange={(e) => set({ duration: e.target.value })} placeholder="e.g. 6 weeks · 12 lessons" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Delivery method</label>
            <select value={String(value.delivery_mode ?? 'files')} onChange={(e) => set({ delivery_mode: e.target.value as ListingTypeConfig['delivery_mode'] })} className={inputCls}>
              <option value="files">Upload course files</option>
              <option value="link">Provide an external course link</option>
              <option value="both">Upload files and provide external links</option>
            </select>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Learning outcomes (one per line)</label>
            <textarea rows={3} value={(value.learning_outcomes ?? []).join('\n')} onChange={(e) => set({ learning_outcomes: linesToList(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Requirements (one per line)</label>
            <textarea rows={3} value={(value.requirements ?? []).join('\n')} onChange={(e) => set({ requirements: linesToList(e.target.value) })} className={inputCls} />
          </div>
        </div>
        <p className="text-[11px] text-muted">Upload actual course materials (uploaded as delivery files) or add the external course link in the Delivery section below.</p>
      </div>
    );
  }

  if (listingType === 'digital_product') {
    return (
      <div className="space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Version</label>
            <input value={String(value.version ?? '')} onChange={(e) => set({ version: e.target.value })} placeholder="e.g. 1.2.0" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Demo / preview URL</label>
            <input value={String(value.demo_url ?? '')} onChange={(e) => set({ demo_url: e.target.value })} placeholder="https://…" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Documentation URL</label>
            <input value={String(value.documentation_url ?? '')} onChange={(e) => set({ documentation_url: e.target.value })} placeholder="https://…" className={inputCls} />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Features (one per line)</label>
            <textarea rows={3} value={(value.features ?? []).join('\n')} onChange={(e) => set({ features: linesToList(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Installation instructions</label>
            <textarea rows={3} value={String(value.installation_instructions ?? '')} onChange={(e) => set({ installation_instructions: e.target.value })} className={inputCls} />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Delivery method</label>
            <select value={String(value.delivery_mode ?? 'files')} onChange={(e) => set({ delivery_mode: e.target.value as ListingTypeConfig['delivery_mode'] })} className={inputCls}>
              <option value="files">Upload product file(s)</option>
              <option value="link">Provide a download / external link</option>
              <option value="both">Upload files and provide link</option>
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (listingType === 'configurable_package') {
    const domains = inventory.filter((i) => i.kind === 'domain');
    const hosting = inventory.filter((i) => i.kind === 'hosting');
    const selectedDomains = Array.isArray(value.domain_ids) ? value.domain_ids.map(Number) : [];
    const selectedHosting = Array.isArray(value.hosting_ids) ? value.hosting_ids.map(Number) : [];
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Available domains for this listing</p>
          {domains.length === 0 ? (
            <p className="text-xs text-muted">No domains in inventory yet. Add them in the Domains &amp; Hosting tab.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
              {domains.map((d) => (
                <label key={d.id} className="flex items-start gap-2 rounded-lg bg-card px-2.5 py-2 ring-1 ring-line">
                  <input
                    type="checkbox"
                    checked={selectedDomains.includes(d.id)}
                    onChange={(e) => set({ domain_ids: e.target.checked ? [...selectedDomains, d.id] : selectedDomains.filter((id) => id !== d.id) })}
                    className="mt-0.5 accent-accent"
                  />
                  <span className="flex-1">
                    <span className="font-semibold block">{d.name}</span>
                    <span className="text-muted">New ₦{Number(d.new_price ?? d.price).toLocaleString()} · Renewal ₦{Number(d.renewal_price ?? d.price).toLocaleString()} · {BILLING_LABELS[d.billing_interval] || d.billing_interval}{d.status !== 'available' || !d.is_active ? ' · unavailable' : ''}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={value.allow_no_domain !== false} onChange={(e) => set({ allow_no_domain: e.target.checked })} className="accent-accent" />
            Customers may continue without adding a domain
          </label>
        </div>
        <div className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Available hosting options for this listing</p>
          {hosting.length === 0 ? (
            <p className="text-xs text-muted">No hosting options in inventory yet. Add them in the Domains &amp; Hosting tab.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
              {hosting.map((h) => (
                <label key={h.id} className="flex items-start gap-2 rounded-lg bg-card px-2.5 py-2 ring-1 ring-line">
                  <input
                    type="checkbox"
                    checked={selectedHosting.includes(h.id)}
                    onChange={(e) => set({ hosting_ids: e.target.checked ? [...selectedHosting, h.id] : selectedHosting.filter((id) => id !== h.id) })}
                    className="mt-0.5 accent-accent"
                  />
                  <span className="flex-1">
                    <span className="font-semibold block">{h.name}</span>
                    <span className="text-muted">New ₦{Number(h.new_price ?? h.price).toLocaleString()} · Renewal ₦{Number(h.renewal_price ?? h.price).toLocaleString()} · {BILLING_LABELS[h.billing_interval] || h.billing_interval}{h.status !== 'available' || !h.is_active ? ' · unavailable' : ''}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={value.allow_no_hosting !== false} onChange={(e) => set({ allow_no_hosting: e.target.checked })} className="accent-accent" />
            Customers may continue without hosting (e.g. they already have hosting)
          </label>
          <p className="text-[11px] text-muted">Domains and hosting prices come from the central inventory and always carry zero affiliate commission.</p>
        </div>
      </div>
    );
  }

  if (listingType === 'quantity_service') {
    return (
      <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Pricing model</label>
            <select value={String(value.pricing_model ?? 'per_person')} onChange={(e) => set({ pricing_model: e.target.value as ListingTypeConfig['pricing_model'] })} className={inputCls}>
              <option value="per_person">Per person (Total = quantity × price per person)</option>
              <option value="per_unit">Per unit</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Quantity label</label>
            <input value={String(value.participant_label ?? '')} onChange={(e) => set({ participant_label: e.target.value })} placeholder="e.g. Number of students" className={inputCls} />
          </div>
        </div>
        <div className="rounded-xl bg-paper p-3 ring-1 ring-line space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Spreadsheet uploads</p>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={value.allow_spreadsheet === true} onChange={(e) => set({ allow_spreadsheet: e.target.checked })} className="accent-accent" /> Allow spreadsheet upload
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={value.spreadsheet_required === true} onChange={(e) => set({ spreadsheet_required: e.target.checked })} className="accent-accent" /> Spreadsheet required
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Accepted file types (comma separated)</label>
              <input value={(value.accepted_types ?? []).join(', ')} onChange={(e) => set({ accepted_types: e.target.value.split(',').map((v) => v.trim().replace(/^\./, '')).filter(Boolean) })} placeholder="csv, xlsx" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Required columns (comma or new line separated)</label>
              <input value={(value.required_columns ?? []).join(', ')} onChange={(e) => set({ required_columns: e.target.value.split(/[,\n]/).map((v) => v.trim()).filter(Boolean) })} placeholder="name, matric_no, department" className={inputCls} />
            </div>
          </div>
          <p className="text-[11px] text-muted">CSV uploads are verified against the required columns on the server. Add a File upload question below with key matching your spreadsheet field (optional).</p>
        </div>
      </div>
    );
  }

  if (listingType === 'token') {
    return (
      <div className="space-y-3">
        <div>
          <label className={labelCls}>Delivery note / instructions</label>
          <textarea rows={2} value={String(value.delivery_note ?? '')} onChange={(e) => set({ delivery_note: e.target.value })} placeholder="How the token or scratch card is delivered to the customer" className={inputCls} />
        </div>
      </div>
    );
  }

  if (listingType === 'advertising') {
    return <AdvertisingBuilder value={value} onChange={onChange} />;
  }

  return <p className="text-xs text-muted">A simple product uses a fixed price, optional stock and optional add-ons.</p>;
}

export type { ListingTypeConfig };
