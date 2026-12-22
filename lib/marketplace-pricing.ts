import getPool from './db';
import { ensureMarketplaceSchema } from './marketplace-schema';
import { resolveCommissionRate, getAffiliateSettings } from './affiliates';
import {
  previewCouponForOrder,
  reserveCouponForOrder,
  type CouponOrderLine,
  type OrderCouponPreview,
} from './coupons';
import { getDomainHostingItems } from './domain-hosting';
import { getImage, getImageMeta } from './uploads';
import { parseCsv } from './csv';
import type {
  BillingInterval,
  ListingPackage,
  ListingTypeConfig,
  MarketplaceListing,
  OrderItem,
} from './types';

export function roundMoney(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export interface PriceTierShape {
  min: number;
  max: number | null;
  price: number;
}

/**
 * Server-authoritative unit price for a listing at a given quantity.
 * Quantity tiers (e.g. COS assignments) override the base price when matched.
 */
export function computeUnitPrice(
  listing: {
    normal_price: number | string;
    discounted_price?: number | string | null;
    price_tiers?: unknown;
  },
  quantity: number
): number {
  const tiers = Array.isArray(listing.price_tiers) ? (listing.price_tiers as PriceTierShape[]) : [];
  if (tiers.length) {
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    const tier = tiers.find(
      (t) => qty >= Number(t.min) && (t.max === null || t.max === undefined || qty <= Number(t.max))
    );
    if (tier && Number(tier.price) >= 0) return roundMoney(Number(tier.price));
  }
  const discounted = listing.discounted_price;
  if (discounted !== null && discounted !== undefined && discounted !== '') {
    return roundMoney(Number(discounted));
  }
  return roundMoney(Number(listing.normal_price) || 0);
}

interface FieldShape {
  key?: string;
  label?: string;
  type?: string;
  options?: string[];
  required?: boolean;
  help_text?: string;
  validation?: { min?: number; max?: number; pattern?: string };
}

export function validateListingAnswers(
  listing: { required_fields?: unknown },
  raw: unknown
): Record<string, string> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const fields = Array.isArray(listing.required_fields)
    ? (listing.required_fields as FieldShape[])
    : [];
  const out: Record<string, string> = {};
  const fieldKeys = new Set<string>();

  for (const field of fields) {
    const key = String(field.key || '').trim();
    if (!key) continue;
    fieldKeys.add(key);
    const label = String(field.label || key);
    const type = String(field.type || 'text');
    const rawVal = source[key];
    let val = '';
    if (type === 'checkboxes') {
      if (Array.isArray(rawVal)) val = rawVal.map((v) => String(v ?? '').trim()).filter(Boolean).join(', ');
      else if (typeof rawVal === 'string') val = rawVal.trim();
      else if (rawVal != null) val = String(rawVal).trim();
    } else {
      val = typeof rawVal === 'string' ? rawVal.trim() : rawVal == null ? '' : String(rawVal).trim();
    }

    if (!val) {
      if (field.required) throw new Error(`Please answer: ${label}`);
      continue;
    }
    if (val.length > 5000) throw new Error(`${label} is too long`);

    if (type === 'select' || type === 'radio') {
      const opts = Array.isArray(field.options) ? field.options.map((o) => String(o).trim()).filter(Boolean) : [];
      if (!opts.includes(val)) throw new Error(`Choose a valid option for: ${label}`);
    } else if (type === 'checkboxes') {
      const opts = Array.isArray(field.options) ? field.options.map((o) => String(o).trim()).filter(Boolean) : [];
      const picked = val.split(',').map((v) => v.trim()).filter(Boolean);
      if (!picked.length) {
        if (field.required) throw new Error(`Please answer: ${label}`);
        continue;
      }
      if (opts.length && picked.some((v) => !opts.includes(v))) {
        throw new Error(`Choose valid options for: ${label}`);
      }
      out[key] = picked.join(', ');
      continue;
    } else if (type === 'checkbox') {
      if (!['Yes', 'true', '1', 'on'].includes(val)) throw new Error(`Check the box for: ${label}`);
      out[key] = 'Yes';
      continue;
    } else if (type === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) throw new Error(`Enter a valid email for: ${label}`);
    } else if (type === 'phone') {
      if (!/^[+()\d\s-]{6,25}$/.test(val)) throw new Error(`Enter a valid phone number for: ${label}`);
    } else if (type === 'number') {
      if (!Number.isFinite(Number(val))) throw new Error(`Enter a valid number for: ${label}`);
    } else if (type === 'date') {
      if (Number.isNaN(Date.parse(val))) throw new Error(`Enter a valid date for: ${label}`);
    } else if (type === 'file' || type === 'image' || type === 'video') {
      if (!/^(https?:\/\/|\/)\S+$/.test(val)) {
        throw new Error(`Upload a valid ${type === 'video' ? 'video' : type === 'image' ? 'image' : 'file'} for: ${label}`);
      }
    }

    const v = field.validation;
    if (v && typeof v === 'object') {
      if (type === 'number') {
        const n = Number(val);
        if (typeof v.min === 'number' && n < v.min) throw new Error(`${label} must be at least ${v.min}.`);
        if (typeof v.max === 'number' && n > v.max) throw new Error(`${label} must be at most ${v.max}.`);
      } else if (typeof v.min === 'number' && val.length < v.min) {
        throw new Error(`${label} must be at least ${v.min} characters.`);
      } else if (typeof v.max === 'number' && val.length > v.max) {
        throw new Error(`${label} must be at most ${v.max} characters.`);
      }
      if (typeof v.pattern === 'string' && v.pattern) {
        try {
          if (!new RegExp(v.pattern).test(val)) throw new Error(`${label} is not in the expected format.`);
        } catch (err) {
          if (err instanceof Error && err.message.includes('expected format')) throw err;
        }
      }
    }
    out[key] = val;
  }

  // Preserve standard cart details and any legacy notes, but only as bounded strings.
  for (const [k, v] of Object.entries(source)) {
    if (fieldKeys.has(k)) continue;
    if (typeof v !== 'string') continue;
    const val = v.trim();
    if (!val) continue;
    const key = k.slice(0, 80);
    out[key] = val.slice(0, 2000);
  }
  return out;
}

export interface CheckoutSelectionInput {
  listing_id?: number | string;
  listing_slug?: string;
  quantity?: number;
  package_id?: string | null;
  addons?: string[];
  domain_id?: number | null;
  hosting_id?: number | null;
  custom_data?: Record<string, unknown>;
  negotiation_id?: string | null;
}

export interface PricedLine extends OrderItem {
  line_key: string;
  category_ids: number[];
  addons: { id: string; title: string; price: number }[];
}

export interface PricedOrder {
  lines: PricedLine[];
  items: OrderItem[];
  subtotal: number;
  discount: number;
  coupon_code: string | null;
  coupon_preview: OrderCouponPreview | null;
  coupon_error?: string | null;
  coupon_redemption_id?: number | null;
  negotiation_id?: string | null;
  total: number;
  commission_total: number;
}

export interface AnswerRow {
  line_key: string;
  order_item_id?: number;
  listing_id: number;
  question_key: string;
  question_label: string;
  question_type: string;
  answer: string;
}

interface PricingListing extends MarketplaceListing {
  category_commission_rate?: number | null;
  category_slug?: string | null;
  subcategory_slug?: string | null;
  category_parent_id?: number | null;
}

const NON_COMMISSIONABLE_SLUGS = new Set(['hosting-plans', 'domain-registration']);

function listingHasZeroCommission(listing: PricingListing): boolean {
  if (listing.commission_eligible === false) return true;
  const slugs = [listing.category_slug, listing.subcategory_slug].filter(Boolean).map(String);
  return slugs.some((s) => NON_COMMISSIONABLE_SLUGS.has(s));
}

function parseUploadId(value: string): string | null {
  const m = /^\/api\/image\/([A-Za-z0-9-]+)/.exec(value);
  return m ? m[1] : null;
}

function extensionOf(nameOrUrl: string): string {
  const clean = nameOrUrl.split(/[?#]/)[0];
  const base = clean.split('/').pop() || clean;
  const idx = base.lastIndexOf('.');
  return idx >= 0 ? base.slice(idx + 1).toLowerCase() : '';
}

async function validateSpreadsheetRules(listing: PricingListing, answers: Record<string, string>): Promise<void> {
  const cfg = (listing.type_config ?? {}) as ListingTypeConfig;
  const requiredColumns = Array.isArray(cfg.required_columns) ? cfg.required_columns.filter(Boolean) : [];
  const spreadsheetsRequired = cfg.spreadsheet_required === true;
  const needsValidation = spreadsheetsRequired || requiredColumns.length > 0;
  if (!needsValidation) return;

  const fields = Array.isArray(listing.required_fields)
    ? (listing.required_fields as Array<{ key?: string; type?: string; label?: string }>)
    : [];
  const fileKeys = fields.filter((f) => f.type === 'file' && f.key).map((f) => String(f.key));
  const explicitKey = cfg.spreadsheet_field_key ? String(cfg.spreadsheet_field_key) : '';
  const candidateKeys = explicitKey ? [explicitKey] : fileKeys;
  let uploadedUrl = '';
  for (const key of candidateKeys) {
    const v = answers[key];
    if (v && /^(https?:\/\/|\/)\S+$/.test(v)) {
      uploadedUrl = v;
      break;
    }
  }
  if (!uploadedUrl) {
    if (spreadsheetsRequired) {
      throw new Error('Upload the participant spreadsheet to continue.');
    }
    return;
  }

  const accepted = (Array.isArray(cfg.accepted_types) && cfg.accepted_types.length
    ? cfg.accepted_types
    : ['csv', 'xlsx', 'xls']
  ).map((t) => String(t).toLowerCase().replace(/^\./, ''));

  const uploadId = parseUploadId(uploadedUrl);
  const meta = uploadId ? await getImageMeta(uploadId) : null;
  const filename = meta?.filename || uploadedUrl;
  const ext = extensionOf(filename);
  if (!accepted.includes(ext)) {
    throw new Error(`Spreadsheet file type ".${ext || 'unknown'}" is not accepted. Allowed: ${accepted.join(', ')}.`);
  }

  if (requiredColumns.length) {
    if (ext !== 'csv') {
      // Column verification is only possible for CSV without adding a spreadsheet parser dependency.
      return;
    }
    if (!uploadId) {
      throw new Error('Upload the CSV spreadsheet file directly so its columns can be verified.');
    }
    const image = await getImage(uploadId);
    if (!image) throw new Error('Uploaded spreadsheet could not be found. Please upload it again.');
    if (image.buffer.length > 5 * 1024 * 1024) throw new Error('Spreadsheet is too large to verify (max 5MB).');
    const rows = parseCsv(image.buffer.toString('utf8'));
    if (!rows.length) throw new Error('The uploaded spreadsheet is empty.');
    const headers = new Set(rows[0].map((h) => h.trim().toLowerCase()));
    const missing = requiredColumns.filter((c) => !headers.has(String(c).trim().toLowerCase()));
    if (missing.length) {
      throw new Error(`Spreadsheet is missing required column${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}.`);
    }
    if (rows.length < 2) throw new Error('The uploaded spreadsheet has no participant rows.');
  }
}

function lineKeyFor(listingId: number, componentType: string, componentId: string | number | null | undefined, index: number): string {
  return `L${index + 1}_${listingId}_${componentType}_${componentId ?? 'base'}`.slice(0, 160);
}

async function loadPricingListing(selection: CheckoutSelectionInput): Promise<PricingListing | null> {
  const idNum = Number(selection.listing_id);
  const slug = typeof selection.listing_slug === 'string' ? selection.listing_slug.trim() : '';
  const hasId = Number.isInteger(idNum) && idNum > 0;
  if (!hasId && !slug) return null;
  const { rows } = await getPool().query(
    `SELECT ml.*,
            mc.slug AS category_slug, msc.slug AS subcategory_slug,
            COALESCE(mc.parent_id, msc.parent_id) AS category_parent_id,
            COALESCE(msc.commission_rate, mc.commission_rate) AS category_commission_rate
     FROM marketplace_listings ml
     LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
     LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
     WHERE ${hasId ? 'ml.id = $1' : 'ml.slug = $1'}
     LIMIT 1`,
    [hasId ? idNum : slug]
  );
  return (rows[0] as PricingListing) ?? null;
}

function answerRowsFor(listing: PricingListing, lineKey: string, answers: Record<string, string>): AnswerRow[] {
  const fields = Array.isArray(listing.required_fields)
    ? (listing.required_fields as FieldShape[])
    : [];
  const meta = new Map(fields.filter((f) => f.key).map((f) => [String(f.key), f]));
  const rows: AnswerRow[] = [];
  for (const [key, answer] of Object.entries(answers)) {
    if (!answer) continue;
    const field = meta.get(key);
    rows.push({
      line_key: lineKey,
      listing_id: listing.id,
      question_key: key,
      question_label: field?.label || key.replace(/_/g, ' '),
      question_type: field?.type || 'text',
      answer,
    });
  }
  return rows;
}

function buildAnswerRows(listing: PricingListing, lineKey: string, answers: Record<string, string>): AnswerRow[] {
  return answerRowsFor(listing, lineKey, answers);
}

export async function priceCheckoutSelections(opts: {
  selections: CheckoutSelectionInput[];
  couponCode?: string | null;
  email?: string | null;
  reserve?: { paymentRef: string };
  strictCoupon?: boolean;
  /** Price-only preview: skip required-question and spreadsheet validation. */
  preview?: boolean;
}): Promise<{ ok: true; data: PricedOrder & { answers: AnswerRow[] } } | { ok: false; error: string; couponError?: string }> {
  await ensureMarketplaceSchema();
  const selections = Array.isArray(opts.selections) ? opts.selections.slice(0, 20) : [];
  if (!selections.length) return { ok: false, error: 'Choose a product or package before checkout.' };

  const settings = await getAffiliateSettings();
  const lines: PricedLine[] = [];
  const answers: AnswerRow[] = [];
  let usedNegotiationId: string | null = null;

  for (const selection of selections) {
    const listing = await loadPricingListing(selection);
    if (!listing) return { ok: false, error: 'One of the selected products could not be found.' };
    if (listing.status !== 'published') return { ok: false, error: `"${listing.title}" is not available for purchase.` };
    if (listing.quote_required) {
      return { ok: false, error: `"${listing.title}" is quote-only. Please request a quote instead.` };
    }

    const typeConfig = (listing.type_config ?? {}) as ListingTypeConfig;
    const packages = Array.isArray(listing.packages) ? (listing.packages as ListingPackage[]) : [];
    const isConfigurable = listing.listing_type === 'configurable_package';
    const isAdvertising = listing.listing_type === 'advertising';
    const listingType = listing.listing_type;

    let selectedPackage: ListingPackage | null = null;
    if (!isAdvertising && packages.length) {
      const requestedId = typeof selection.package_id === 'string' ? selection.package_id.trim() : '';
      if (requestedId) {
        selectedPackage = packages.find((p) => p.id === requestedId) ?? null;
        if (!selectedPackage) return { ok: false, error: `Choose a valid package for "${listing.title}".` };
      } else {
        selectedPackage = packages.find((p) => p.is_default) ?? packages[0];
      }
    }

    // Quantity validation (applies to every listing type, including packages and courses)
    const qtySettings = listing.quantity_settings ?? { min: 1, max: null, step: 1 };
    let quantity = Math.floor(Number(selection.quantity) || 1);
    if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
    if (qtySettings.min && quantity < qtySettings.min) {
      return { ok: false, error: `Minimum quantity for "${listing.title}" is ${qtySettings.min}.` };
    }
    if (qtySettings.max && quantity > qtySettings.max) {
      return { ok: false, error: `Maximum quantity for "${listing.title}" is ${qtySettings.max}.` };
    }
    if (qtySettings.step && qtySettings.step > 1 && quantity % qtySettings.step !== 0) {
      return { ok: false, error: `Quantity must be in steps of ${qtySettings.step}.` };
    }
    if (listing.stock !== null && listing.stock !== undefined && quantity > Number(listing.stock)) {
      return { ok: false, error: `Only ${listing.stock} left in stock for "${listing.title}".` };
    }

    // ---- Advertising: buyer must pick an ad type and a duration; price comes from the chosen duration ----
    let advertising: {
      typeId: string;
      typeName: string;
      days: number;
      durationLabel: string;
      unitPrice: number;
    } | null = null;
    if (isAdvertising) {
      const adTypes = Array.isArray(typeConfig.ad_types) ? typeConfig.ad_types : [];
      const usableTypes = adTypes.filter((t) => t && Array.isArray(t.durations) && t.durations.length > 0);
      if (!usableTypes.length) {
        return { ok: false, error: `"${listing.title}" has no advertising options configured yet.` };
      }
      const rawCustom = selection.custom_data && typeof selection.custom_data === 'object' && !Array.isArray(selection.custom_data)
        ? (selection.custom_data as Record<string, unknown>)
        : {};
      const requestedTypeId = String(rawCustom.ad_type_id ?? '').trim();
      const requestedDays = Math.floor(Number(rawCustom.ad_days));
      const adType = requestedTypeId ? usableTypes.find((t) => String(t.id) === requestedTypeId) : null;
      if (!adType) {
        return {
          ok: false,
          error: requestedTypeId
            ? `Choose a valid ad type for "${listing.title}".`
            : 'Choose an ad type for your advertisement.',
        };
      }
      const duration = adType.durations.find((d) => Math.floor(Number(d.days)) === requestedDays);
      if (!duration) {
        return { ok: false, error: 'Choose a valid duration (in days) for your advertisement.' };
      }
      const days = Math.max(1, Math.floor(Number(duration.days)));
      advertising = {
        typeId: String(adType.id),
        typeName: String(adType.name),
        days,
        durationLabel: String(duration.label || `${days} day${days === 1 ? '' : 's'}`).trim(),
        unitPrice: roundMoney(Number(duration.price) || 0),
      };
    }

    // ---- Negotiation enforcement & accepted price override ----
    let usedNegotiation: {
      id: string;
      proposed_price: number;
      proposed_quantity: number;
      package_id?: string | null;
      customer_email?: string | null;
    } | null = null;
    const negotiationIdRaw = typeof selection.negotiation_id === 'string' ? selection.negotiation_id.trim() : '';
    if (listing.negotiation_enabled) {
      if (!negotiationIdRaw) {
        if (!opts.preview) {
          return {
            ok: false,
            error: `Negotiation is required before payment for "${listing.title}". Propose a price and wait for admin approval (WhatsApp 09154681851) before paying.`,
          };
        }
      } else {
        const uuidOk = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(negotiationIdRaw);
        if (!uuidOk) return { ok: false, error: 'Invalid negotiation reference. Please propose a price again.' };
        const { rows: negRows } = await getPool().query(
          `SELECT * FROM marketplace_negotiations WHERE id = $1 AND listing_id = $2 LIMIT 1`,
          [negotiationIdRaw, listing.id]
        );
        const neg = negRows[0] as Record<string, unknown> | undefined;
        if (!neg) return { ok: false, error: 'Your price negotiation could not be found. Please propose again.' };
        if (neg.admin_closed) return { ok: false, error: 'This negotiation was closed by the admin. Please propose a new price.' };
        if (neg.expires_at && new Date(String(neg.expires_at)).getTime() < Date.now()) {
          return { ok: false, error: 'Your price negotiation has expired. Please propose a new price.' };
        }
        const status = String(neg.status || 'pending');
        if (status !== 'accepted') {
          return {
            ok: false,
            error: status === 'declined'
              ? 'The admin declined your proposed price. You can propose a new price.'
              : status === 'closed'
                ? 'This negotiation was closed. Please propose a new price.'
                : 'Your negotiation is still pending admin approval. Payment is available once the admin accepts.',
          };
        }
        const custEmail = String(neg.customer_email || '').trim().toLowerCase();
        if (opts.email && custEmail && opts.email.trim().toLowerCase() !== custEmail) {
          return { ok: false, error: `This negotiation belongs to ${custEmail}. Pay with that email address to use the agreed price.` };
        }
        if (selectedPackage && neg.package_id && String(neg.package_id) !== selectedPackage.id) {
          return { ok: false, error: 'This negotiation was for a different package. Please negotiate for the selected package.' };
        }
        if (!selectedPackage && neg.package_id) {
          return { ok: false, error: 'This negotiation was for a package. Select that package to continue.' };
        }
        if (isAdvertising && advertising) {
          const negAdType = String(neg.ad_type_id ?? '').trim();
          const negAdDays = Math.floor(Number(neg.ad_days));
          if (negAdType !== advertising.typeId || negAdDays !== advertising.days) {
            return {
              ok: false,
              error: 'This negotiation was for a different ad type or duration. Select the negotiated ad option or negotiate again.',
            };
          }
        }
        const negQty = Math.max(1, Math.floor(Number(neg.proposed_quantity) || 1));
        if (quantity !== negQty) {
          return { ok: false, error: `Your accepted negotiation is for quantity ${negQty}. Set quantity to ${negQty} or negotiate again.` };
        }
        const negPrice = Number(neg.proposed_price);
        if (!Number.isFinite(negPrice) || negPrice < 0) {
          return { ok: false, error: 'The negotiated price is invalid. Please negotiate again.' };
        }
        usedNegotiation = {
          id: String(neg.id),
          proposed_price: roundMoney(negPrice),
          proposed_quantity: negQty,
          package_id: neg.package_id ? String(neg.package_id) : null,
          customer_email: custEmail || null,
        };
        usedNegotiationId = usedNegotiationId ?? usedNegotiation.id;
      }
    }

    const answersForListing = opts.preview ? {} : validateListingAnswers(listing, selection.custom_data ?? {});
    if (!opts.preview && (isConfigurable || listingType === 'quantity_service')) {
      try {
        await validateSpreadsheetRules(listing, answersForListing);
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'Invalid uploaded spreadsheet.' };
      }
    }

    const adCustomData: Record<string, string> = advertising
      ? {
          ad_type_id: advertising.typeId,
          ad_type_name: advertising.typeName,
          ad_days: String(advertising.days),
          ...(advertising.durationLabel !== `${advertising.days} day${advertising.days === 1 ? '' : 's'}`
            ? { ad_label: advertising.durationLabel }
            : {}),
        }
      : {};

    const zeroCommissionListing = listingHasZeroCommission(listing);
    const categoryIds = [listing.category_id, listing.subcategory_id, listing.category_parent_id]
      .map((v) => Number(v))
      .filter((n) => Number.isInteger(n) && n > 0);

    const rawAddons = Array.isArray(listing.addons)
      ? (listing.addons as Array<{
          id: string;
          title: string;
          price: number;
          required?: boolean;
          commissionable?: boolean;
          description?: string;
          billing_interval?: BillingInterval;
        }>)
      : [];
    const allowedAddons = selectedPackage?.available_addon_ids?.length
      ? rawAddons.filter((a) => selectedPackage!.available_addon_ids!.map(String).includes(a.id))
      : rawAddons;
    const allowedAddonIds = new Set(allowedAddons.map((a) => a.id));
    const requestedAddons = Array.isArray(selection.addons) ? selection.addons.map(String) : [];
    for (const id of requestedAddons) {
      if (!allowedAddonIds.has(id)) {
        return { ok: false, error: `Choose valid add-ons for "${listing.title}".` };
      }
    }
    const selectedAddonIds = new Set([
      ...requestedAddons,
      ...allowedAddons.filter((a) => a.required).map((a) => a.id),
    ]);
    const chosenAddons = allowedAddons.filter((a) => selectedAddonIds.has(a.id));

    const deliveryConfig = (listing.delivery_config && typeof listing.delivery_config === 'object'
      ? listing.delivery_config
      : {}) as Record<string, unknown>;
    const baseCommissionRate = resolveCommissionRate({
      listingRate: listing.commission_rate,
      categoryRate: listing.category_commission_rate ?? null,
      globalRate: settings.commission_default,
      eligible: !zeroCommissionListing,
    });

    // ---- Base line: package or item ----
    let baseLineKey = '';
    let baseUnitPrice = 0;
    if (selectedPackage) {
      baseUnitPrice = usedNegotiation
        ? roundMoney(usedNegotiation.proposed_price)
        : roundMoney(Number(selectedPackage.price) || 0);
      const packageTotal = roundMoney(baseUnitPrice * quantity);
      baseLineKey = lineKeyFor(listing.id, 'package', selectedPackage.id, lines.length);
      lines.push({
        line_key: baseLineKey,
        category_ids: categoryIds,
        negotiation_id: usedNegotiation?.id ?? null,
        listing_id: listing.id,
        listing_title: listing.title,
        listing_slug: listing.slug,
        listing_image: listing.images?.[0] ?? '',
        listing_type: listingType,
        component_type: 'package',
        component_id: selectedPackage.id,
        component_name: selectedPackage.name,
        description: selectedPackage.description || '',
        package_id: selectedPackage.id,
        package_name: selectedPackage.name,
        billing_interval: selectedPackage.billing_interval || 'one-time',
        features: Array.isArray(selectedPackage.features) ? selectedPackage.features : [],
        quantity,
        unit_price: baseUnitPrice,
        total_price: packageTotal,
        addons: [],
        custom_data: { ...answersForListing, ...adCustomData },
        commission_eligible: !zeroCommissionListing,
        commission_rate: zeroCommissionListing ? 0 : baseCommissionRate,
        commission_base: zeroCommissionListing ? 0 : packageTotal,
        commission_amount: 0,
        delivery_method: listing.delivery_method,
        delivery_config: deliveryConfig,
        delivery_covered: true,
      });
    } else {
      baseUnitPrice = usedNegotiation
        ? roundMoney(usedNegotiation.proposed_price)
        : advertising
          ? advertising.unitPrice
          : computeUnitPrice(listing, quantity);
      baseLineKey = lineKeyFor(listing.id, 'item', null, lines.length);
      const total = roundMoney(baseUnitPrice * quantity);
      const adDescription = advertising
        ? `${advertising.typeName} · ${advertising.durationLabel}`
        : '';
      lines.push({
        line_key: baseLineKey,
        category_ids: categoryIds,
        negotiation_id: usedNegotiation?.id ?? null,
        listing_id: listing.id,
        listing_title: listing.title,
        listing_slug: listing.slug,
        listing_image: listing.images?.[0] ?? '',
        listing_type: listingType,
        component_type: 'item',
        component_id: null,
        component_name: listing.title,
        description: adDescription || listing.short_description || '',
        package_id: null,
        package_name: null,
        billing_interval: (listing.billing_interval || 'one-time') as BillingInterval,
        features: Array.isArray(typeConfig.features) ? typeConfig.features : [],
        quantity,
        unit_price: baseUnitPrice,
        total_price: total,
        addons: [],
        custom_data: { ...answersForListing, ...adCustomData },
        commission_eligible: !zeroCommissionListing,
        commission_rate: zeroCommissionListing ? 0 : baseCommissionRate,
        commission_base: zeroCommissionListing ? 0 : total,
        commission_amount: 0,
        delivery_method: listing.delivery_method,
        delivery_config: deliveryConfig,
        delivery_covered: true,
      });
    }

    const mainLine = lines[lines.length - 1];
    answers.push(...buildAnswerRows(listing, baseLineKey, answersForListing));

    // ---- Configurable package: domain & hosting from central inventory ----
    if (isConfigurable) {
      let allowedDomainIds = Array.isArray(typeConfig.domain_ids) ? typeConfig.domain_ids.map(Number) : [];
      let allowedHostingIds = Array.isArray(typeConfig.hosting_ids) ? typeConfig.hosting_ids.map(Number) : [];
      if (selectedPackage?.available_domain_ids?.length) {
        allowedDomainIds = allowedDomainIds.length
          ? allowedDomainIds.filter((id) => selectedPackage!.available_domain_ids!.includes(id))
          : selectedPackage.available_domain_ids.map(Number);
      }
      if (selectedPackage?.available_hosting_ids?.length) {
        allowedHostingIds = allowedHostingIds.length
          ? allowedHostingIds.filter((id) => selectedPackage!.available_hosting_ids!.includes(id))
          : selectedPackage.available_hosting_ids.map(Number);
      }
      const domainIdRaw = selection.domain_id;
      const domainId = domainIdRaw === null || domainIdRaw === undefined || String(domainIdRaw) === ''
        ? null
        : Math.floor(Number(domainIdRaw));
      if (domainId !== null) {
        if (!Number.isInteger(domainId) || domainId <= 0) return { ok: false, error: 'Choose a valid domain option.' };
        if (!allowedDomainIds.includes(domainId)) {
          return { ok: false, error: 'This domain is not available for the selected package.' };
        }
        if (selectedPackage?.available_domain_ids?.length && !selectedPackage.available_domain_ids.includes(domainId)) {
          return { ok: false, error: 'This domain is not available with the selected package.' };
        }
        const inventory = await getDomainHostingItems([domainId], 'domain');
        const item = inventory.get(domainId);
        if (!item || !item.is_active || item.status !== 'available') {
          return { ok: false, error: 'The selected domain is no longer available.' };
        }
        const lineKey = lineKeyFor(listing.id, 'domain', item.id, lines.length);
        lines.push({
          line_key: lineKey,
          category_ids: categoryIds,
          negotiation_id: usedNegotiation?.id ?? null,
          listing_id: listing.id,
          listing_title: listing.title,
          listing_slug: listing.slug,
          listing_image: listing.images?.[0] ?? '',
          listing_type: listingType,
          component_type: 'domain',
          component_id: item.id,
          component_name: item.name,
          description: item.description || item.notes || '',
          package_id: selectedPackage?.id ?? null,
          package_name: selectedPackage?.name ?? null,
          billing_interval: item.billing_interval,
          quantity: 1,
          unit_price: roundMoney(item.price),
          total_price: roundMoney(item.price),
          addons: [],
          custom_data: {
            inventory_kind: 'domain',
            inventory_id: String(item.id),
            billing_interval: item.billing_interval,
            notes: item.notes,
          },
          commission_eligible: false,
          commission_rate: 0,
          commission_base: 0,
          commission_amount: 0,
          delivery_method: 'manual',
          delivery_config: {},
          delivery_covered: false,
        });
      } else if (typeConfig.allow_no_domain === false) {
        return { ok: false, error: 'Please select a domain.' };
      }

      const hostingIdRaw = selection.hosting_id;
      const hostingId = hostingIdRaw === null || hostingIdRaw === undefined || String(hostingIdRaw) === ''
        ? null
        : Math.floor(Number(hostingIdRaw));
      if (hostingId !== null) {
        if (!Number.isInteger(hostingId) || hostingId <= 0) return { ok: false, error: 'Choose a valid hosting option.' };
        if (!allowedHostingIds.includes(hostingId)) {
          return { ok: false, error: 'This hosting option is not available for the selected package.' };
        }
        if (selectedPackage?.available_hosting_ids?.length && !selectedPackage.available_hosting_ids.includes(hostingId)) {
          return { ok: false, error: 'This hosting option is not available with the selected package.' };
        }
        const inventory = await getDomainHostingItems([hostingId], 'hosting');
        const item = inventory.get(hostingId);
        if (!item || !item.is_active || item.status !== 'available') {
          return { ok: false, error: 'The selected hosting option is no longer available.' };
        }
        const lineKey = lineKeyFor(listing.id, 'hosting', item.id, lines.length);
        lines.push({
          line_key: lineKey,
          category_ids: categoryIds,
          negotiation_id: usedNegotiation?.id ?? null,
          listing_id: listing.id,
          listing_title: listing.title,
          listing_slug: listing.slug,
          listing_image: listing.images?.[0] ?? '',
          listing_type: listingType,
          component_type: 'hosting',
          component_id: item.id,
          component_name: item.name,
          description: item.description || item.notes || '',
          package_id: selectedPackage?.id ?? null,
          package_name: selectedPackage?.name ?? null,
          billing_interval: item.billing_interval,
          quantity: 1,
          unit_price: roundMoney(item.price),
          total_price: roundMoney(item.price),
          addons: [],
          custom_data: {
            inventory_kind: 'hosting',
            inventory_id: String(item.id),
            billing_interval: item.billing_interval,
            notes: item.notes,
          },
          commission_eligible: false,
          commission_rate: 0,
          commission_base: 0,
          commission_amount: 0,
          delivery_method: 'manual',
          delivery_config: {},
          delivery_covered: false,
        });
      } else if (typeConfig.allow_no_hosting === false) {
        return { ok: false, error: 'Please select a hosting option or confirm you already have hosting.' };
      }
    }

    // ---- Add-ons as distinct order components ----
    for (const addon of chosenAddons) {
      const addonQty = mainLine.quantity;
      const unit = roundMoney(Number(addon.price) || 0);
      const total = roundMoney(unit * addonQty);
      const eligible = !zeroCommissionListing && addon.commissionable !== false;
      const addonRate = eligible
        ? resolveCommissionRate({
            listingRate: listing.commission_rate,
            categoryRate: listing.category_commission_rate ?? null,
            globalRate: settings.commission_default,
            eligible: true,
          })
        : 0;
      const lineKey = lineKeyFor(listing.id, 'addon', addon.id, lines.length);
      lines.push({
        line_key: lineKey,
          category_ids: categoryIds,
        negotiation_id: usedNegotiation?.id ?? null,
        listing_id: listing.id,
        listing_title: listing.title,
        listing_slug: listing.slug,
        listing_image: listing.images?.[0] ?? '',
        listing_type: listingType,
        component_type: 'addon',
        component_id: addon.id,
        component_name: addon.title,
        description: addon.description || '',
        package_id: selectedPackage?.id ?? null,
        package_name: selectedPackage?.name ?? null,
        billing_interval: addon.billing_interval || 'one-time',
        quantity: addonQty,
        unit_price: unit,
        total_price: total,
        addons: [],
        custom_data: {},
        commission_eligible: eligible,
        commission_rate: addonRate,
        commission_base: eligible ? total : 0,
        commission_amount: 0,
        delivery_method: 'manual',
        delivery_config: {},
        delivery_covered: false,
      });
    }

    // Attach addon summary to the main line for backwards compatibility & display
    mainLine.addons = chosenAddons.map((a) => ({
      id: a.id,
      title: a.title,
      price: roundMoney(Number(a.price) || 0),
    }));
  }

  const subtotal = roundMoney(lines.reduce((sum, l) => sum + l.total_price, 0));

  // ---- Coupon (server-authoritative; product/category/all scopes) ----
  let discount = 0;
  let couponCode: string | null = null;
  let couponPreview: OrderCouponPreview | null = null;
  let couponError: string | null = null;
  let couponRedemptionId: number | null = null;
  const rawCoupon = typeof opts.couponCode === 'string' ? opts.couponCode.trim() : '';
  if (rawCoupon) {
    const couponItems: CouponOrderLine[] = lines.map((l) => ({
      listing_id: l.listing_id,
      category_ids: l.category_ids,
      amount: l.total_price,
    }));
    const couponResult = opts.reserve
      ? await reserveCouponForOrder({
          code: rawCoupon,
          items: couponItems,
          subtotal,
          paymentRef: opts.reserve.paymentRef,
          email: opts.email,
        })
      : await previewCouponForOrder({
          code: rawCoupon,
          items: couponItems,
          subtotal,
          email: opts.email,
        });
    if (couponResult.ok) {
      couponPreview = couponResult.preview;
      discount = couponResult.preview.discount;
      couponCode = couponResult.preview.code;
      if ('redemptionId' in couponResult) {
        const rid = Number((couponResult as { redemptionId?: unknown }).redemptionId);
        if (Number.isInteger(rid) && rid > 0) couponRedemptionId = rid;
      }
    } else {
      couponError = couponResult.error;
      if (opts.strictCoupon) {
        return { ok: false, error: couponResult.error, couponError: couponResult.error };
      }
    }
  }
  discount = roundMoney(Math.min(discount, subtotal));

  // ---- Commission after discount (only eligible lines are discounted) ----
  const couponListingId = couponPreview?.listing_id ?? null;
  const couponCategoryId = couponPreview?.category_id ?? null;
  const eligibleAmount = couponPreview?.eligible_amount ?? subtotal;
  const couponDiscountRatio = couponPreview && eligibleAmount > 0 ? discount / eligibleAmount : 0;
  let commissionTotal = 0;
  for (const line of lines) {
    const base = Math.max(0, Number(line.commission_base) || 0);
    const rate = Number(line.commission_rate) || 0;
    const eligibleForCoupon = couponPreview
      ? couponListingId !== null
        ? Number(line.listing_id) === Number(couponListingId)
        : couponCategoryId !== null
          ? line.category_ids.includes(Number(couponCategoryId))
          : true
      : false;
    const discountMultiplier = couponPreview && eligibleForCoupon ? 1 - couponDiscountRatio : 1;
    const amount = line.commission_eligible === false || base <= 0 || rate <= 0
      ? 0
      : roundMoney(Math.max(0, base * discountMultiplier) * rate / 100);
    line.commission_amount = amount;
    commissionTotal += amount;
  }
  commissionTotal = roundMoney(commissionTotal);
  const total = roundMoney(Math.max(0, subtotal - discount));

  const items: OrderItem[] = lines.map((line) => ({
    line_key: line.line_key,
    listing_id: line.listing_id,
    listing_title: line.listing_title,
    listing_slug: line.listing_slug,
    listing_image: line.listing_image,
    listing_type: line.listing_type,
    quantity: line.quantity,
    unit_price: line.unit_price,
    addons: line.addons,
    custom_data: line.custom_data,
    total_price: line.total_price,
    commission_rate: line.commission_rate,
    commission_amount: line.commission_amount,
    commission_base: line.commission_base,
    delivery_method: line.delivery_method,
    delivery_config: line.delivery_config,
    component_type: line.component_type,
    component_id: line.component_id ?? null,
    component_name: line.component_name ?? null,
    description: line.description ?? null,
    package_id: line.package_id ?? null,
    package_name: line.package_name ?? null,
    billing_interval: line.billing_interval,
    features: line.features ?? [],
    commission_eligible: line.commission_eligible !== false,
    delivery_covered: line.delivery_covered !== false,
    negotiation_id: line.negotiation_id ?? null,
  }));

  return {
    ok: true,
    data: {
      lines,
      items,
      subtotal,
      discount,
      coupon_code: couponCode,
      coupon_preview: couponPreview,
      coupon_error: couponError,
      coupon_redemption_id: couponRedemptionId,
      negotiation_id: usedNegotiationId,
      total,
      commission_total: commissionTotal,
      answers,
    },
  };
}

/** Public-safe breakdown for the customer checkout preview endpoint. */
export function publicLineBreakdown(lines: PricedLine[]) {
  return lines.map((l) => ({
    line_key: l.line_key,
    listing_id: l.listing_id,
    listing_title: l.listing_title,
    listing_slug: l.listing_slug,
    listing_type: l.listing_type,
    component_type: l.component_type,
    component_id: l.component_id ?? null,
    component_name: l.component_name,
    description: l.description ?? '',
    package_id: l.package_id ?? null,
    package_name: l.package_name ?? null,
    features: l.features ?? [],
    quantity: l.quantity,
    unit_price: l.unit_price,
    total_price: l.total_price,
    billing_interval: l.billing_interval,
    commission_eligible: l.commission_eligible !== false,
    delivery_covered: l.delivery_covered !== false,
  }));
}
