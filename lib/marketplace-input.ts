export const LISTING_QUESTION_TYPES = ['text', 'textarea', 'number', 'email', 'phone', 'select', 'radio', 'checkbox', 'date', 'file', 'image', 'video'];

function slugifyKey(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}

export function cleanListingStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((v) => String(v ?? '').trim()).filter(Boolean).slice(0, 30)
    : [];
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
      if (!/^https?:\/\//.test(url)) return null;
      return { label: String(item.label ?? '').trim().slice(0, 120) || url, url };
    })
    .filter((a): a is { label: string; url: string } => !!a)
    .slice(0, 30);
}

export function cleanQuestions(value: unknown): { key: string; label: string; type: string; options?: string[]; required: boolean }[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  const out: { key: string; label: string; type: string; options?: string[]; required: boolean }[] = [];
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
    const type = LISTING_QUESTION_TYPES.includes(String(q.type)) ? String(q.type) : 'text';
    const options = Array.isArray(q.options)
      ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 50)
      : String(q.options ?? '').split(/[\n,]/).map((o) => o.trim()).filter(Boolean).slice(0, 50);
    const entry: { key: string; label: string; type: string; options?: string[]; required: boolean } = {
      key, label, type, required: q.required === true || q.required === 'true'
    };
    if (type === 'select' || type === 'radio') entry.options = options;
    out.push(entry);
  }
  return out.slice(0, 60);
}

export function cleanAddons(value: unknown): { id: string; title: string; price: number; required: boolean; commissionable: boolean }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index) => {
      const a = (raw ?? {}) as Record<string, unknown>;
      const title = String(a.title ?? '').trim().slice(0, 160);
      const price = Number(a.price);
      if (!title || !Number.isFinite(price) || price < 0) return null;
      const id = String(a.id ?? '').trim().slice(0, 60) || `${slugifyKey(title).slice(0, 40) || 'addon'}_${index + 1}`;
      return {
        id,
        title,
        price: Math.round(price * 100) / 100,
        required: a.required === true || a.required === 'true',
        commissionable: a.commissionable !== false
      };
    })
    .filter((a): a is { id: string; title: string; price: number; required: boolean; commissionable: boolean } => !!a)
    .slice(0, 40);
}

export const MARKETPLACE_LISTING_TYPES = ['product', 'digital', 'physical', 'service', 'course', 'package', 'other'] as const;

export function normalizeListingType(value: unknown, fallback: (typeof MARKETPLACE_LISTING_TYPES)[number] = 'digital') {
  const raw = String(value ?? '').trim().toLowerCase();
  return (MARKETPLACE_LISTING_TYPES as readonly string[]).includes(raw)
    ? (raw as (typeof MARKETPLACE_LISTING_TYPES)[number])
    : fallback;
}

export function validateListingPublishReadiness(listing: Record<string, unknown>): string | null {
  if (!String(listing.title ?? '').trim()) return 'Add a title before publishing.';
  const typeRaw = String(listing.listing_type ?? '').trim().toLowerCase();
  if (typeRaw === 'advertising') {
    return 'Advertising cannot be published as a marketplace product. Manage ads through the Advertise platform instead.';
  }
  if (!(MARKETPLACE_LISTING_TYPES as readonly string[]).includes(typeRaw)) {
    return 'Choose a valid marketplace listing type before publishing.';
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
  const price = Number(listing.normal_price);
  if (!Number.isFinite(price) || price < 0) {
    return 'Set a valid price before publishing.';
  }
  return null;
}
