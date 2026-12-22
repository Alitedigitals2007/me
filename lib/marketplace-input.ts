import type { AdDurationOption, AdTypeOption } from './types';

export const LISTING_QUESTION_TYPES = [
  'text', 'textarea', 'number', 'email', 'phone', 'select', 'radio', 'checkbox', 'checkboxes', 'date', 'file', 'image', 'video',
] as const;

export const BILLING_INTERVALS = ['one-time', 'monthly', 'quarterly', 'yearly', 'weekly', 'daily'] as const;
export type BillingIntervalValue = (typeof BILLING_INTERVALS)[number];

function slugifyKey(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}

function money(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function cleanBillingInterval(value: unknown, fallback: BillingIntervalValue = 'one-time'): BillingIntervalValue {
  const raw = String(value ?? '').trim().toLowerCase();
  return (BILLING_INTERVALS as readonly string[]).includes(raw) ? (raw as BillingIntervalValue) : fallback;
}

export function cleanListingStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((v) => String(v ?? '').trim()).filter(Boolean).slice(0, 30)
    : [];
}

export function cleanStringList(value: unknown, max = 60): string[] {
  const raw = Array.isArray(value)
    ? value
    : String(value ?? '').split(/\r?\n|,/);
  return raw.map((v) => String(v ?? '').trim()).filter(Boolean).slice(0, max);
}

export function cleanAttachments(value: unknown): { name: string; url: string; size?: number; type?: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((a) => {
      const item = (a ?? {}) as Record<string, unknown>;
      const url = String(item.url ?? '').trim();
      if (!/^(https?:\/\/|\/)/.test(url)) return null;
      const name = String(item.name ?? url.split('/').pop() ?? 'Attachment').trim().slice(0, 160);
      const out: { name: string; url: string; size?: number; type?: string } = { name, url };
      if (Number.isFinite(Number(item.size))) out.size = Number(item.size);
      if (item.type) out.type = String(item.type).slice(0, 80);
      return out;
    })
    .filter((a): a is { name: string; url: string; size?: number; type?: string } => !!a)
    .slice(0, 40);
}

export function cleanLinks(value: unknown): { label: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((a) => {
      const item = (a ?? {}) as Record<string, unknown>;
      const url = String(item.url ?? '').trim();
      if (!/^(https?:\/\/|\/)/.test(url)) return null;
      return { label: String(item.label ?? '').trim().slice(0, 120) || url, url };
    })
    .filter((a): a is { label: string; url: string } => !!a)
    .slice(0, 30);
}

export interface CleanQuestion {
  key: string;
  label: string;
  type: string;
  options?: string[];
  required: boolean;
  help_text?: string;
  validation?: { min?: number; max?: number; pattern?: string };
  order?: number;
}

export function cleanQuestions(value: unknown): CleanQuestion[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  const out: CleanQuestion[] = [];
  for (const raw of value) {
    const q = (raw ?? {}) as Record<string, unknown>;
    const label = String(q.label ?? '').trim().slice(0, 160);
    if (!label) continue;
    let key = slugifyKey(String(q.key ?? label)).replace(/-/g, '_') || `question_${out.length + 1}`;
    if (key.length > 60) key = key.slice(0, 60);
    const base = key;
    let n = 2;
    while (used.has(key)) key = `${base}_${n++}`;
    used.add(key);
    const typeRaw = String(q.type ?? 'text');
    const type = (LISTING_QUESTION_TYPES as readonly string[]).includes(typeRaw) ? typeRaw : 'text';
    const options = Array.isArray(q.options)
      ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 50)
      : String(q.options ?? '').split(/[\n,]/).map((o) => o.trim()).filter(Boolean).slice(0, 50);
    const entry: CleanQuestion = {
      key,
      label,
      type,
      required: q.required === true || q.required === 'true',
    };
    if (type === 'select' || type === 'radio' || type === 'checkboxes') entry.options = options;
    const help = String(q.help_text ?? '').trim();
    if (help) entry.help_text = help.slice(0, 400);
    const vRaw = q.validation && typeof q.validation === 'object' && !Array.isArray(q.validation)
      ? (q.validation as Record<string, unknown>)
      : {};
    const validation: { min?: number; max?: number; pattern?: string } = {};
    if (vRaw.min !== undefined && vRaw.min !== '' && Number.isFinite(Number(vRaw.min))) validation.min = Number(vRaw.min);
    if (vRaw.max !== undefined && vRaw.max !== '' && Number.isFinite(Number(vRaw.max))) validation.max = Number(vRaw.max);
    if (typeof vRaw.pattern === 'string' && vRaw.pattern.trim()) {
      try {
        new RegExp(vRaw.pattern);
        validation.pattern = vRaw.pattern.trim().slice(0, 200);
      } catch {
        // Ignore invalid regex patterns rather than breaking listing saves.
      }
    }
    if (Object.keys(validation).length) entry.validation = validation;
    if (q.order !== undefined && Number.isFinite(Number(q.order))) entry.order = Math.floor(Number(q.order));
    out.push(entry);
  }
  const maxOrder = out.reduce((m, q) => Math.max(m, q.order ?? -1), -1);
  return out
    .map((q, i) => ({ ...q, order: q.order ?? (maxOrder >= 0 ? maxOrder + 1 + i : i) }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 60);
}

export interface CleanAddon {
  id: string;
  title: string;
  price: number;
  required: boolean;
  commissionable: boolean;
  description?: string;
  billing_interval: BillingIntervalValue;
}

export function cleanAddons(value: unknown): CleanAddon[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  return value
    .map((raw, index) => {
      const a = (raw ?? {}) as Record<string, unknown>;
      const title = String(a.title ?? '').trim().slice(0, 160);
      const price = Number(a.price);
      if (!title || !Number.isFinite(price) || price < 0) return null;
      let id = String(a.id ?? '').trim().slice(0, 60) || `${slugifyKey(title).slice(0, 40) || 'addon'}_${index + 1}`;
      while (used.has(id)) id = `${id}_${index + 1}`;
      used.add(id);
      const entry: CleanAddon = {
        id,
        title,
        price: money(price),
        required: a.required === true || a.required === 'true',
        commissionable: a.commissionable !== false,
        billing_interval: cleanBillingInterval(a.billing_interval, 'one-time'),
      };
      const description = String(a.description ?? '').trim();
      if (description) entry.description = description.slice(0, 400);
      return entry;
    })
    .filter((a): a is CleanAddon => !!a)
    .slice(0, 40);
}

export interface CleanPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  billing_interval: BillingIntervalValue;
  features: string[];
  is_default: boolean;
  sort_order: number;
  available_domain_ids?: number[];
  available_hosting_ids?: number[];
  available_addon_ids?: string[];
}

function cleanIdArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((v) => Math.floor(Number(v))).filter((n) => Number.isInteger(n) && n > 0))).slice(0, 100);
}

function cleanStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((v) => String(v ?? '').trim()).filter(Boolean))).slice(0, 100);
}

export function cleanPackages(value: unknown): CleanPackage[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  const list = value
    .map((raw, index) => {
      const p = (raw ?? {}) as Record<string, unknown>;
      const name = String(p.name ?? '').trim().slice(0, 140);
      if (!name) return null;
      let id = String(p.id ?? '').trim().slice(0, 60) || `${slugifyKey(name).slice(0, 40) || 'package'}_${index + 1}`;
      let n = 2;
      while (used.has(id)) id = `${id.slice(0, 55)}_${n++}`;
      used.add(id);
      const price = Number(p.price);
      const entry: CleanPackage = {
        id,
        name,
        description: String(p.description ?? '').trim().slice(0, 1200),
        price: Number.isFinite(price) && price >= 0 ? money(price) : 0,
        billing_interval: cleanBillingInterval(p.billing_interval, 'one-time'),
        features: cleanStringList(p.features, 40),
        is_default: false,
        sort_order: Number.isFinite(Number(p.sort_order)) ? Math.floor(Number(p.sort_order)) : index,
      };
      const domainIds = cleanIdArray(p.available_domain_ids);
      const hostingIds = cleanIdArray(p.available_hosting_ids);
      const addonIds = cleanStringArray(p.available_addon_ids);
      if (domainIds.length) entry.available_domain_ids = domainIds;
      if (hostingIds.length) entry.available_hosting_ids = hostingIds;
      if (addonIds.length) entry.available_addon_ids = addonIds;
      if (p.is_default === true || p.is_default === 'true') entry.is_default = true;
      return entry;
    })
    .filter((p): p is CleanPackage => !!p)
    .slice(0, 30)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p, i) => ({ ...p, sort_order: i }));

  if (list.length) {
    const defaultIdx = list.findIndex((p) => p.is_default);
    const chosen = defaultIdx >= 0 ? defaultIdx : 0;
    return list.map((p, i) => ({ ...p, is_default: i === chosen }));
  }
  return [];
}

export interface CleanTypeConfig {
  duration?: string;
  learning_outcomes?: string[];
  requirements?: string[];
  features?: string[];
  version?: string;
  demo_url?: string;
  documentation_url?: string;
  installation_instructions?: string;
  delivery_mode?: 'files' | 'link' | 'both';
  domain_ids?: number[];
  hosting_ids?: number[];
  allow_no_domain?: boolean;
  allow_no_hosting?: boolean;
  pricing_model?: 'per_person' | 'per_unit';
  participant_label?: string;
  allow_spreadsheet?: boolean;
  spreadsheet_required?: boolean;
  spreadsheet_field_key?: string;
  accepted_types?: string[];
  required_columns?: string[];
  delivery_note?: string;
  ad_types?: AdTypeOption[];
}

export function cleanAdTypes(value: unknown): AdTypeOption[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  const out: AdTypeOption[] = [];
  for (const rawType of value) {
    const t = (rawType ?? {}) as Record<string, unknown>;
    const name = String(t.name ?? '').trim().slice(0, 140);
    if (!name) continue;
    let id = slugifyKey(String(t.id ?? '').trim() || name).slice(0, 60) || `ad_type_${out.length + 1}`;
    const baseId = id;
    let n = 2;
    while (used.has(id)) id = `${baseId.slice(0, 55)}-${n++}`;
    used.add(id);

    const rawDurations = Array.isArray(t.durations) ? t.durations : [];
    const seenDays = new Set<number>();
    const durations: AdDurationOption[] = [];
    for (const rawDuration of rawDurations) {
      const d = (rawDuration ?? {}) as Record<string, unknown>;
      const days = Math.floor(Number(d.days));
      const price = Number(d.price);
      if (!Number.isFinite(days) || days < 1 || days > 365) continue;
      if (!Number.isFinite(price) || price < 0) continue;
      if (seenDays.has(days)) continue;
      seenDays.add(days);
      const entry: AdDurationOption = { days, price: money(price) };
      const label = String(d.label ?? '').trim().slice(0, 80);
      if (label) entry.label = label;
      durations.push(entry);
    }
    durations.sort((a, b) => a.days - b.days);

    const entry: AdTypeOption = { id, name, durations };
    const description = String(t.description ?? '').trim().slice(0, 500);
    if (description) entry.description = description;
    out.push(entry);
  }
  return out.slice(0, 30);
}

/** Lowest duration price configured for an advertising listing, or null when no rates exist. */
export function minAdTypePrice(config: unknown): number | null {
  const cleaned = cleanTypeConfig(config);
  const prices: number[] = [];
  for (const type of cleaned.ad_types ?? []) {
    for (const duration of type.durations) {
      if (Number.isFinite(duration.price) && duration.price >= 0) prices.push(duration.price);
    }
  }
  return prices.length ? Math.min(...prices) : null;
}

export function cleanTypeConfig(value: unknown): CleanTypeConfig {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const out: CleanTypeConfig = {};

  const str = (key: keyof CleanTypeConfig, max = 2000) => {
    const v = raw[key];
    if (typeof v === 'string' && v.trim()) (out as Record<string, unknown>)[key] = v.trim().slice(0, max);
  };
  str('duration', 120);
  str('version', 80);
  str('installation_instructions', 5000);
  str('participant_label', 80);
  str('spreadsheet_field_key', 80);
  str('delivery_note', 1000);

  for (const key of ['demo_url', 'documentation_url'] as const) {
    const v = raw[key];
    if (typeof v === 'string' && /^https?:\/\//i.test(v.trim())) out[key] = v.trim().slice(0, 500);
  }

  const arr = (key: 'learning_outcomes' | 'requirements' | 'features', max = 60) => {
    const list = cleanStringList(raw[key], max);
    if (list.length) out[key] = list;
  };
  arr('learning_outcomes');
  arr('requirements');
  arr('features');

  const mode = String(raw.delivery_mode ?? '').trim();
  if (mode === 'files' || mode === 'link' || mode === 'both') out.delivery_mode = mode;

  const domainIds = cleanIdArray(raw.domain_ids);
  const hostingIds = cleanIdArray(raw.hosting_ids);
  if (raw.domain_ids !== undefined) out.domain_ids = domainIds;
  if (raw.hosting_ids !== undefined) out.hosting_ids = hostingIds;
  if (typeof raw.allow_no_domain === 'boolean') out.allow_no_domain = raw.allow_no_domain;
  if (typeof raw.allow_no_hosting === 'boolean') out.allow_no_hosting = raw.allow_no_hosting;

  const pm = String(raw.pricing_model ?? '').trim();
  if (pm === 'per_person' || pm === 'per_unit') out.pricing_model = pm;
  if (typeof raw.allow_spreadsheet === 'boolean') out.allow_spreadsheet = raw.allow_spreadsheet;
  if (typeof raw.spreadsheet_required === 'boolean') out.spreadsheet_required = raw.spreadsheet_required;
  const accepted = cleanStringArray(raw.accepted_types)
    .map((t) => t.toLowerCase().replace(/^\./, ''))
    .filter((t) => /^[a-z0-9]{1,10}$/.test(t));
  if (accepted.length) out.accepted_types = accepted.slice(0, 12);
  const columns = cleanStringArray(raw.required_columns).map((c) => c.slice(0, 80));
  if (columns.length) out.required_columns = columns.slice(0, 30);

  if (raw.ad_types !== undefined) out.ad_types = cleanAdTypes(raw.ad_types);

  return out;
}

export const MARKETPLACE_LISTING_TYPES = [
  'course',
  'digital_product',
  'configurable_package',
  'quantity_service',
  'token',
  'simple_product',
  'advertising',
] as const;

export type CanonicalListingType = (typeof MARKETPLACE_LISTING_TYPES)[number];

export const LISTING_TYPE_LABELS: Record<CanonicalListingType, string> = {
  course: 'Course',
  digital_product: 'Digital Product',
  configurable_package: 'Configurable Package',
  quantity_service: 'Quantity-Based Service',
  token: 'Token / Scratch Card',
  simple_product: 'Simple Product',
  advertising: 'Advertising',
};

const LEGACY_TYPE_MAP: Record<string, CanonicalListingType> = {
  product: 'simple_product',
  physical: 'simple_product',
  other: 'simple_product',
  digital: 'digital_product',
  service: 'quantity_service',
  package: 'configurable_package',
  ad: 'advertising',
  ads: 'advertising',
  course: 'course',
  digital_product: 'digital_product',
  configurable_package: 'configurable_package',
  quantity_service: 'quantity_service',
  token: 'token',
  simple_product: 'simple_product',
  advertising: 'advertising',
};

export function normalizeListingType(value: unknown, fallback: CanonicalListingType = 'simple_product'): CanonicalListingType {
  const raw = String(value ?? '').trim().toLowerCase();
  return LEGACY_TYPE_MAP[raw] ?? fallback;
}

export function validateListingPublishReadiness(listing: Record<string, unknown>): string | null {
  if (!String(listing.title ?? '').trim()) return 'Add a title before publishing.';
  const typeRaw = String(listing.listing_type ?? '').trim().toLowerCase();
  if (!(MARKETPLACE_LISTING_TYPES as readonly string[]).includes(typeRaw)) {
    return 'Choose a valid marketplace listing type before publishing.';
  }
  if (typeRaw === 'advertising') {
    const adTypes = cleanTypeConfig(listing.type_config).ad_types ?? [];
    if (!adTypes.length) {
      return 'Add at least one advertising type before publishing.';
    }
    if (!adTypes.some((t) => t.durations.length > 0)) {
      return 'Add at least one duration price for your advertising types before publishing.';
    }
  }
  const categoryId = Number(listing.category_id);
  if (!Number.isFinite(categoryId) || categoryId <= 0) {
    return 'Choose a category before publishing.';
  }
  const shortDesc = String(listing.short_description ?? '').trim();
  if (shortDesc.length < 10) {
    return 'Add a short description of at least 10 characters before publishing.';
  }
  const fullDesc = String(listing.full_description ?? '').trim();
  if (fullDesc.length < 30) {
    return 'Add full product/service details of at least 30 characters before publishing.';
  }
  const images = Array.isArray(listing.images) ? listing.images.filter((url) => typeof url === 'string' && url.trim()) : [];
  if (!images.length) {
    return 'Upload at least one product image before publishing.';
  }
  const method = String(listing.delivery_method ?? '').trim().toLowerCase();
  if (!['link', 'file', 'external', 'manual'].includes(method)) {
    return 'Choose a valid delivery method before publishing.';
  }
  const quoteRequired = listing.quote_required === true || listing.quote_required === 'true';
  const price = Number(listing.normal_price);
  const packages = Array.isArray(listing.packages) ? listing.packages : [];
  if (!quoteRequired && packages.length === 0 && (!Number.isFinite(price) || price < 0)) {
    return 'Set a valid price before publishing.';
  }
  if (typeRaw === 'configurable_package' && packages.length === 0) {
    return 'Add at least one package before publishing a configurable package.';
  }
  return null;
}
