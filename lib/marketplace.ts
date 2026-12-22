import getPool from './db';
import crypto from 'crypto';
import type { PoolClient } from 'pg';
import { ensureMarketplaceSchema, seedDefaultCategories } from './marketplace-schema';
export { ensureMarketplaceSchema } from './marketplace-schema';
import { previewCoupon, reserveCoupon, releaseCouponReservation } from './coupons';
import { ensureAffiliateSchema } from './affiliate-schema';
import {
  createOrderCommissionEntries,
  resolveCommissionRate,
  getAffiliateSettings,
  getAffiliateByCode,
} from './affiliates';
import { sendTelegram, siteUrl } from './telegram';
import {
  computeUnitPrice,
  validateListingAnswers,
  priceCheckoutSelections,
  roundMoney,
  type CheckoutSelectionInput,
} from './marketplace-pricing';
export { computeUnitPrice, validateListingAnswers } from './marketplace-pricing';
import type {
  MarketplaceCategory,
  MarketplaceListing,
  MarketplaceOrder,
  OrderItem,
  OrderEvent,
  MarketplaceDelivery,
  Cart,
  CartItem,
  MarketplaceImport,
} from './types';

const POOL = getPool();

export interface PriceTier {
  min: number;
  max: number | null;
  price: number;
}

function addonsFor(listing: { addons?: unknown }, selectedIds: string[]): { id: string; title: string; price: number; required: boolean }[] {
  const list = Array.isArray(listing.addons)
    ? (listing.addons as { id: string; title: string; price: number; required?: boolean }[])
    : [];
  const wanted = new Set(selectedIds ?? []);
  return list
    .filter((a) => a && (wanted.has(a.id) || a.required))
    .map((a) => ({ id: a.id, title: a.title, price: roundMoney(Number(a.price) || 0), required: !!a.required }));
}

async function priceCartItems(items: CartItem[]): Promise<{ items: CartItem[]; subtotal: number }> {
  if (!items.length) return { items: [], subtotal: 0 };
  const ids = [...new Set(items.map((i) => Number(i.listing_id)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) return { items: [], subtotal: 0 };
  const { rows } = await POOL.query('SELECT * FROM marketplace_listings WHERE id = ANY($1::int[])', [ids]);
  const byId = new Map<number, MarketplaceListing>(rows.map((r) => [Number(r.id), r as MarketplaceListing]));

  let subtotal = 0;
  const priced: CartItem[] = [];
  for (const item of items) {
    const listing = byId.get(Number(item.listing_id));
    if (!listing) continue;
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const unit = computeUnitPrice(listing, quantity);
    const details = addonsFor(listing, item.addons ?? []);
    const addonSum = details.reduce((s, a) => s + a.price, 0);
    const lineTotal = roundMoney((unit + addonSum) * quantity);
    subtotal += lineTotal;
    priced.push({
      ...item,
      quantity,
      unit_price: unit,
      addons: details.map((a) => a.id),
      addons_detail: details,
      line_total: lineTotal,
      listing_title: listing.title,
      listing_image: (listing.images ?? [])[0] ?? '',
      listing_slug: listing.slug,
    });
  }
  return { items: priced, subtotal: roundMoney(subtotal) };
}

function effectiveBase(listing: MarketplaceListing, quantity: number): number {
  return computeUnitPrice(listing, quantity);
}

// ==================== CATEGORIES ====================

export async function getCategories(includeInactive = false): Promise<MarketplaceCategory[]> {
  await ensureMarketplaceSchema();
  await seedDefaultCategories();
  const where = includeInactive ? '' : 'WHERE is_active = true';
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_categories ${where} ORDER BY sort_order ASC, name ASC`
  );
  return buildCategoryTree(rows);
}

function buildCategoryTree(rows: MarketplaceCategory[]): MarketplaceCategory[] {
  const map = new Map<number, MarketplaceCategory & { children: MarketplaceCategory[] }>();
  const roots: (MarketplaceCategory & { children: MarketplaceCategory[] })[] = [];

  for (const row of rows) {
    map.set(row.id, { ...row, children: [] });
  }

  for (const row of rows) {
    const node = map.get(row.id)!;
    if (row.parent_id && map.has(row.parent_id)) {
      map.get(row.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export async function getCategory(slug: string): Promise<MarketplaceCategory | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_categories WHERE slug=$1', [slug]);
  return rows[0] ?? null;
}

export async function getCategoryWithChildren(slug: string): Promise<MarketplaceCategory | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_categories WHERE slug=$1', [slug]);
  if (!rows[0]) return null;
  const category = rows[0];
  const { rows: children } = await POOL.query(
    'SELECT * FROM marketplace_categories WHERE parent_id=$1 AND is_active=true ORDER BY sort_order, name',
    [category.id]
  );
  return { ...category, children };
}

// ==================== LISTINGS ====================

export async function getListings(filters: {
  categorySlug?: string;
  subcategorySlug?: string;
  listingType?: string;
  featured?: boolean;
  offer?: boolean;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'featured';
} = {}): Promise<{
  listings: MarketplaceListing[];
  total: number;
  page: number;
  pageSize: number;
}> {
  await ensureMarketplaceSchema();

  const {
    categorySlug,
    subcategorySlug,
    listingType,
    featured,
    offer,
    status = 'published',
    search,
    page = 1,
    pageSize = 20,
    sortBy = 'newest',
  } = filters;

  const conditions: string[] = [`ml.status = $${1}`];
  const params: unknown[] = [status];
  let paramIndex = 2;

  if (categorySlug) {
    conditions.push(`(
      ml.category_id = (SELECT id FROM marketplace_categories WHERE slug = $${paramIndex})
      OR ml.subcategory_id = (SELECT id FROM marketplace_categories WHERE slug = $${paramIndex})
    )`);
    params.push(categorySlug);
    paramIndex++;
  }

  if (subcategorySlug) {
    conditions.push(`ml.subcategory_id = (SELECT id FROM marketplace_categories WHERE slug = $${paramIndex})`);
    params.push(subcategorySlug);
    paramIndex++;
  }

  if (listingType) {
    conditions.push(`ml.listing_type = $${paramIndex}`);
    params.push(listingType);
    paramIndex++;
  }

  if (featured !== undefined) {
    conditions.push(`ml.featured = $${paramIndex}`);
    params.push(featured);
    paramIndex++;
  }

  if (offer !== undefined) {
    const now = new Date().toISOString();
    if (offer) {
      conditions.push(`ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= $${paramIndex}) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= $${paramIndex})`);
    } else {
      conditions.push(`(ml.offer = false OR ml.offer_starts_at > $${paramIndex} OR ml.offer_ends_at < $${paramIndex})`);
    }
    params.push(now);
    paramIndex++;
  }

  if (search) {
    conditions.push(`(ml.title ILIKE $${paramIndex} OR ml.short_description ILIKE $${paramIndex} OR ml.full_description ILIKE $${paramIndex})`);
    params.push(`%${search}%`);
    paramIndex++;
  }

  // Only show in-stock items
  conditions.push(`(ml.stock IS NULL OR ml.stock > 0)`);

  const whereClause = conditions.join(' AND ');

  // Sorting
  let orderBy = 'ml.created_at DESC';
  switch (sortBy) {
    case 'price_asc': orderBy = 'COALESCE(ml.discounted_price, ml.normal_price) ASC'; break;
    case 'price_desc': orderBy = 'COALESCE(ml.discounted_price, ml.normal_price) DESC'; break;
    case 'featured': orderBy = 'ml.featured DESC, ml.created_at DESC'; break;
    case 'popular': orderBy = `(
      SELECT COUNT(*) FROM marketplace_orders mo
      JOIN jsonb_array_elements(mo.items) AS item ON true
      WHERE (item->>'listing_id')::int = ml.id
      AND mo.payment_status = 'completed'
    ) DESC`; break;
  }

  const offset = (page - 1) * pageSize;
  params.push(pageSize, offset);

  // Count total
  const countQuery = `SELECT COUNT(*) FROM marketplace_listings ml WHERE ${whereClause}`;
  const { rows: countRows } = await POOL.query(countQuery, params.slice(0, -2));
  const total = parseInt(countRows[0].count, 10);

  // Fetch listings
  const query = `
    SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      msc.name as subcategory_name, msc.slug as subcategory_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      (ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now()) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())) as is_on_offer,
      (ml.stock IS NULL OR ml.stock > 0) as in_stock
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
    WHERE ${whereClause}
    ORDER BY ${orderBy}
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `;
  const { rows } = await POOL.query(query, params);
  return { listings: rows as MarketplaceListing[], total, page, pageSize };
}

export async function getListing(slug: string): Promise<MarketplaceListing | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      msc.name as subcategory_name, msc.slug as subcategory_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      (ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now()) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())) as is_on_offer,
      (ml.stock IS NULL OR ml.stock > 0) as in_stock
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
    WHERE ml.slug = $1 AND ml.status = 'published'
    AND (ml.stock IS NULL OR ml.stock > 0)`,
    [slug]
  );
  return rows[0] ?? null;
}

export async function getFeaturedListings(limit = 8): Promise<MarketplaceListing[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      (ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now()) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())) as is_on_offer
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    WHERE ml.status = 'published' AND ml.featured = true
    AND (ml.stock IS NULL OR ml.stock > 0)
    ORDER BY ml.sort_order, ml.created_at DESC
    LIMIT $1`,
    [limit]
  );
  return rows as MarketplaceListing[];
}

export async function getOfferListings(limit = 12): Promise<MarketplaceListing[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      true as is_on_offer
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    WHERE ml.status = 'published'
    AND ml.offer = true
    AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now())
    AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())
    AND (ml.stock IS NULL OR ml.stock > 0)
    ORDER BY ml.sort_order, ml.created_at DESC
    LIMIT $1`,
    [limit]
  );
  return rows as MarketplaceListing[];
}

export async function getRelatedListings(listingId: number, limit = 4): Promise<MarketplaceListing[]> {
  await ensureMarketplaceSchema();
  const { rows: listing } = await POOL.query('SELECT category_id, listing_type FROM marketplace_listings WHERE id=$1', [listingId]);
  if (!listing.length) return [];

  const { rows } = await POOL.query(
    `SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      (ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now()) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())) as is_on_offer
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    WHERE ml.id != $1
    AND ml.status = 'published'
    AND (ml.category_id = $2 OR ml.listing_type = $3)
    AND (ml.stock IS NULL OR ml.stock > 0)
    ORDER BY ml.created_at DESC
    LIMIT $4`,
    [listingId, listing[0].category_id, listing[0].listing_type, limit]
  );
  return rows as MarketplaceListing[];
}

// ==================== CART ====================

export async function getOrCreateCart(sessionId: string, customerEmail?: string): Promise<Cart> {
  await ensureMarketplaceSchema();

  // Try to find existing cart
  let { rows } = await POOL.query(
    `SELECT * FROM marketplace_carts WHERE session_id = $1 AND expires_at > now()`,
    [sessionId]
  );

  if (rows.length) {
    const cart = rows[0] as Cart;
    return {
      ...cart,
      items: cart.items as CartItem[],
    };
  }

  // Create new cart
  const { rows: newRows } = await POOL.query(
    `INSERT INTO marketplace_carts (session_id, customer_email, items)
     VALUES ($1, $2, '[]'::jsonb)
     RETURNING *`,
    [sessionId, customerEmail ?? null]
  );
  return { ...newRows[0], items: [] };
}

export async function saveCartContact(
  cartId: string,
  contact: { email?: string | null; name?: string | null; phone?: string | null }
): Promise<void> {
  const email = typeof contact.email === 'string' ? contact.email.trim().slice(0, 254) : '';
  const name = typeof contact.name === 'string' ? contact.name.trim().slice(0, 160) : '';
  const phone = typeof contact.phone === 'string' ? contact.phone.trim().slice(0, 40) : '';
  if (!email && !name && !phone) return;
  await POOL.query(
    `UPDATE marketplace_carts
     SET customer_email = COALESCE(NULLIF($2, ''), customer_email),
         customer_name = COALESCE(NULLIF($3, ''), customer_name),
         customer_phone = COALESCE(NULLIF($4, ''), customer_phone)
     WHERE id = $1`,
    [cartId, email, name, phone]
  );
}

export async function updateCart(cartId: string, items: CartItem[], couponCode?: string | null): Promise<Cart> {
  await ensureMarketplaceSchema();

  const priced = await priceCartItems(items);
  const subtotal = priced.subtotal;

  let discount = 0;
  let appliedCode: string | null = null;
  if (couponCode && priced.items.length) {
    const preview = await previewCoupon({
      code: couponCode,
      context: 'listing',
      itemId: priced.items[0].listing_id,
      amount: subtotal,
    });
    if (preview.ok) {
      discount = roundMoney(subtotal - preview.preview.total);
      appliedCode = preview.preview.code;
    }
  }

  const total = roundMoney(Math.max(0, subtotal - discount));

  const { rows } = await POOL.query(
    `UPDATE marketplace_carts
     SET items = $2, coupon_code = $3, subtotal = $4, discount = $5, total = $6, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [cartId, JSON.stringify(priced.items), appliedCode, subtotal, discount, total]
  );
  return { ...rows[0], items: priced.items, subtotal, discount, total };
}

export async function addToCart(
  sessionId: string,
  listingId: number,
  quantity: number,
  addons: string[] = [],
  customData: Record<string, unknown> = {},
  customerEmail?: string,
  customerName?: string,
  customerPhone?: string
): Promise<Cart> {
  await ensureMarketplaceSchema();

  const listing = await getListingById(listingId);
  if (!listing || listing.status !== 'published') throw new Error('Listing not found');
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  if (listing.stock !== null && listing.stock < qty) throw new Error('Insufficient stock');

  const settings = listing.quantity_settings ?? { min: 1, max: null, step: 1 };
  if (settings.min && qty < settings.min) throw new Error(`Minimum quantity is ${settings.min}`);
  if (settings.max && qty > settings.max) throw new Error(`Maximum quantity is ${settings.max}`);

  const cart = await getOrCreateCart(sessionId, customerEmail);
  const safeCustomData = validateListingAnswers(listing, customData);
  const safeAddons = Array.isArray(addons) ? addons.filter((a): a is string => typeof a === 'string') : [];
  const knownAddonIds = new Set((listing.addons ?? []).map((a) => a.id));

  // Required add-ons are always included
  const requiredAddons = (listing.addons ?? []).filter((a) => a.required).map((a) => a.id);
  const mergedAddons = Array.from(new Set([...safeAddons.filter((a) => knownAddonIds.has(a)), ...requiredAddons])).sort();
  const existingAddonsKey = (i: CartItem) => [...(i.addons ?? [])].sort().join(',');
  const answersKey = (value: unknown) => {
    const obj = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    return JSON.stringify(Object.keys(obj).sort().map((k) => [k, obj[k]]));
  };
  const requestedAnswersKey = answersKey(safeCustomData);
  const existingIndex = cart.items.findIndex(
    (i) => i.listing_id === listingId
      && existingAddonsKey(i) === mergedAddons.join(',')
      && answersKey(i.custom_data) === requestedAnswersKey
  );

  let items: CartItem[];
  if (existingIndex >= 0) {
    items = [...(cart.items as CartItem[])];
    items[existingIndex] = { ...items[existingIndex], quantity: items[existingIndex].quantity + qty };
  } else {
    // Use negotiated price if an accepted negotiation exists for this cart
    const effectivePrice = (cart.negotiation_status === 'accepted' && cart.negotiated_price != null)
      ? Number(cart.negotiated_price)
      : computeUnitPrice(listing, qty);
    items = [
      ...(cart.items as CartItem[]),
      {
        listing_id: listing.id,
        quantity: qty,
        addons: mergedAddons,
        custom_data: safeCustomData,
        unit_price: effectivePrice,
        listing_title: listing.title,
        listing_image: listing.images[0] ?? '',
        listing_slug: listing.slug,
        negotiation_enabled: listing.negotiation_enabled,
      },
    ];
  }

  await saveCartContact(cart.id, { email: customerEmail, name: customerName, phone: customerPhone });
  return updateCart(cart.id, items, cart.coupon_code);
}

export async function removeFromCart(
  cartId: string,
  listingId: number,
  addons: string[] = [],
  customData?: Record<string, unknown>
): Promise<Cart> {
  await ensureMarketplaceSchema();

  const { rows: cartRows } = await POOL.query('SELECT * FROM marketplace_carts WHERE id=$1', [cartId]);
  if (!cartRows.length) throw new Error('Cart not found');

  const cart = cartRows[0] as Cart;
  const sortedAddons = [...addons].sort().join(',');
  const answersKey = (value: unknown) => {
    const obj = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    return JSON.stringify(Object.keys(obj).sort().map((k) => [k, obj[k]]));
  };
  const targetAnswers = customData === undefined ? null : answersKey(customData);
  const items = (cart.items as CartItem[]).filter((i) => {
    if (i.listing_id !== listingId || [...(i.addons ?? [])].sort().join(',') !== sortedAddons) return true;
    if (targetAnswers === null) return false;
    return answersKey(i.custom_data) !== targetAnswers;
  });

  return updateCart(cartId, items, cart.coupon_code);
}

export async function applyCouponToCart(cartId: string, couponCode: string): Promise<Cart> {
  await ensureMarketplaceSchema();

  const { rows: cartRows } = await POOL.query('SELECT * FROM marketplace_carts WHERE id=$1', [cartId]);
  if (!cartRows.length) throw new Error('Cart not found');

  const cart = cartRows[0] as Cart;
  return updateCart(cartId, cart.items as CartItem[], couponCode);
}

export async function getCart(sessionId: string): Promise<Cart | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_carts WHERE session_id = $1 AND expires_at > now()`,
    [sessionId]
  );
  if (!rows.length) return null;
  return { ...rows[0], items: rows[0].items as CartItem[] };
}

export async function getCartById(cartId: string): Promise<Cart | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_carts WHERE id = $1 AND expires_at > now()`,
    [cartId]
  );
  if (!rows.length) return null;
  return { ...rows[0], items: rows[0].items as CartItem[] };
}

// ==================== CHECKOUT / ORDERS ====================

function generateTrackingId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  let result = 'AL-';
  for (let i = 0; i < 10; i++) {
    result += chars.charAt(bytes[i] % chars.length);
  }
  return result;
}

async function getListingWithCommission(id: number): Promise<(MarketplaceListing & { category_commission_rate?: number | null }) | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*, COALESCE(msc.commission_rate, mc.commission_rate) AS category_commission_rate
     FROM marketplace_listings ml
     LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
     LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
     WHERE ml.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

function humanizeKey(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function insertOrderLineRows(
  client: PoolClient,
  orderId: number,
  items: OrderItem[],
  answerRows?: Array<{
    line_key: string;
    listing_id: number;
    question_key: string;
    question_label: string;
    question_type: string;
    answer: string;
  }>
): Promise<Map<string, number>> {
  const lineKeyToId = new Map<string, number>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const lineKey = item.line_key || `L${i + 1}_${item.listing_id}_${item.component_type ?? 'item'}`;
    item.line_key = lineKey;
    const { rows } = await client.query(
      `INSERT INTO marketplace_order_items
        (order_id, line_key, listing_id, listing_title, listing_type, component_type, component_id,
         component_name, description, package_id, package_name, quantity, unit_price, total_price,
         billing_interval, commission_eligible, commission_rate, commission_base, commission_amount,
         delivery_method, delivery_config, custom_data, features, negotiation_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21::jsonb,$22::jsonb,$23::jsonb,$24)
       RETURNING id`,
      [
        orderId,
        lineKey,
        item.listing_id,
        item.listing_title,
        item.listing_type,
        item.component_type ?? 'item',
        item.component_id === null || item.component_id === undefined ? null : String(item.component_id),
        item.component_name ?? item.listing_title,
        item.description ?? '',
        item.package_id ?? null,
        item.package_name ?? null,
        Math.max(1, Math.floor(Number(item.quantity) || 1)),
        roundMoney(Number(item.unit_price) || 0),
        roundMoney(Number(item.total_price) || 0),
        item.billing_interval ?? 'one-time',
        item.commission_eligible !== false,
        item.commission_rate,
        roundMoney(Number(item.commission_base) || 0),
        roundMoney(Number(item.commission_amount) || 0),
        item.delivery_method ?? 'manual',
        JSON.stringify(item.delivery_config ?? {}),
        JSON.stringify(item.custom_data ?? {}),
        JSON.stringify(item.features ?? []),
        item.negotiation_id ?? null,
      ]
    );
    const orderItemId = Number(rows[0].id);
    item.order_item_id = orderItemId;
    lineKeyToId.set(lineKey, orderItemId);

    if (answerRows) {
      for (const a of answerRows.filter((row) => row.line_key === lineKey)) {
        await client.query(
          `INSERT INTO marketplace_order_item_answers
            (order_id, order_item_id, listing_id, question_key, question_label, question_type, answer)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [orderId, orderItemId, a.listing_id, a.question_key, a.question_label, a.question_type, a.answer]
        );
      }
    } else if (item.custom_data && typeof item.custom_data === 'object') {
      for (const [key, value] of Object.entries(item.custom_data)) {
        if (typeof value !== 'string' || !value.trim()) continue;
        await client.query(
          `INSERT INTO marketplace_order_item_answers
            (order_id, order_item_id, listing_id, question_key, question_label, question_type, answer)
           VALUES ($1,$2,$3,$4,$5,'text',$6)`,
          [orderId, orderItemId, item.listing_id, key.slice(0, 100), humanizeKey(key), value.slice(0, 5000)]
        );
      }
    }
  }
  return lineKeyToId;
}

/**
 * Direct "Buy now" order creation (no cart step). Prices are recalculated and
 * validated entirely on the server from the submitted selections.
 */
export async function createOrderFromSelections(
  customerData: {
    email: string;
    name?: string;
    phone?: string;
    custom_fields?: Record<string, unknown>;
    affiliate_code?: string | null;
  },
  selections: CheckoutSelectionInput[],
  opts: { coupon_code?: string | null } = {}
): Promise<{ order: MarketplaceOrder; reference: string }> {
  await ensureMarketplaceSchema();
  await ensureAffiliateSchema();

  const trackingId = generateTrackingId();
  const reference = `MKT_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  const priced = await priceCheckoutSelections({
    selections,
    couponCode: opts.coupon_code ?? null,
    email: customerData.email,
    reserve: { paymentRef: reference },
    strictCoupon: true,
  });
  if (!priced.ok) throw new Error(priced.error);
  const data = priced.data;
  const couponRedemptionId = data.coupon_redemption_id ?? null;

  let affiliateId: number | null = null;
  let affiliateCode = '';
  if (customerData.affiliate_code) {
    try {
      const affiliate = await getAffiliateByCode(customerData.affiliate_code);
      if (affiliate) {
        affiliateId = affiliate.id;
        affiliateCode = affiliate.referral_code;
      }
    } catch {
      // Invalid/unavailable affiliate codes do not block checkout.
    }
  }

  const client = await POOL.connect();
  try {
    await client.query('BEGIN');

    const { rows: orderRows } = await client.query(
      `INSERT INTO marketplace_orders
        (tracking_id, session_id, customer_email, customer_name, customer_phone, customer_data,
         items, subtotal, discount_amount, coupon_code, total, commission_total, payment_ref, payment_status,
         affiliate_id, affiliate_code, commission_status)
       VALUES ($1,NULL,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,'pending',$13,$14,$15)
       RETURNING *`,
      [
        trackingId,
        customerData.email,
        customerData.name ?? null,
        customerData.phone ?? null,
        JSON.stringify(customerData.custom_fields ?? {}),
        JSON.stringify(data.items),
        data.subtotal,
        data.discount,
        data.coupon_code,
        data.total,
        data.commission_total,
        reference,
        affiliateId,
        affiliateCode,
        affiliateId ? 'pending' : 'none',
      ]
    );
    const order = orderRows[0] as MarketplaceOrder;

    const lineKeyToId = await insertOrderLineRows(client, order.id, data.items, data.answers);
    const itemsWithIds = data.items.map((item) => ({
      ...item,
      order_item_id: lineKeyToId.get(item.line_key ?? ''),
    }));
    await client.query('UPDATE marketplace_orders SET items = $2::jsonb WHERE id = $1', [
      order.id,
      JSON.stringify(itemsWithIds),
    ]);

    // Decrement stock once per main listing line (not per add-on/domain/hosting line).
    const qtyByListing = new Map<number, number>();
    for (const item of data.items) {
      const component = item.component_type ?? 'item';
      if (component === 'domain' || component === 'hosting' || component === 'addon') continue;
      qtyByListing.set(item.listing_id, (qtyByListing.get(item.listing_id) ?? 0) + item.quantity);
    }
    for (const [listingId, qty] of qtyByListing) {
      const { rows: stockRows } = await client.query('SELECT stock FROM marketplace_listings WHERE id = $1 FOR UPDATE', [listingId]);
      if (!stockRows.length) throw new Error('A selected listing is no longer available.');
      if (stockRows[0].stock !== null) {
        const { rowCount } = await client.query(
          `UPDATE marketplace_listings SET stock = stock - $1 WHERE id = $2 AND stock >= $1`,
          [qty, listingId]
        );
        if (!rowCount) throw new Error('Insufficient stock for a selected item.');
      }
    }

    await client.query(
      `INSERT INTO marketplace_order_events (order_id, status, title, description)
       VALUES ($1, 'received', 'Order received', 'Your order has been received and is awaiting payment.')`,
      [order.id]
    );

    await client.query('COMMIT');
    return { order: { ...order, items: itemsWithIds }, reference };
  } catch (e) {
    await client.query('ROLLBACK');
    if (couponRedemptionId) await releaseCouponReservation(couponRedemptionId);
    throw e;
  } finally {
    client.release();
  }
}

export async function createOrderFromCart(
  cartId: string,
  customerData: {
    email: string;
    name?: string;
    phone?: string;
    custom_fields?: Record<string, unknown>;
    affiliate_code?: string | null;
  }
): Promise<{ order: MarketplaceOrder; reference: string }> {
  await ensureMarketplaceSchema();
  await ensureAffiliateSchema();

  const { rows: cartRows } = await POOL.query('SELECT * FROM marketplace_carts WHERE id=$1', [cartId]);
  if (!cartRows.length) throw new Error('Cart not found');

  const cart = cartRows[0] as Cart;
  const cartItems = (cart.items as CartItem[]) ?? [];
  if (!cartItems.length) throw new Error('Cart is empty');

  await POOL.query(
    `UPDATE marketplace_carts
     SET customer_email = $2,
         customer_name = COALESCE(NULLIF($3, ''), customer_name),
         customer_phone = COALESCE(NULLIF($4, ''), customer_phone)
     WHERE id = $1`,
    [cartId, customerData.email, customerData.name?.trim() ?? '', customerData.phone?.trim() ?? '']
  );

  const settings = await getAffiliateSettings();

  // Validate stock and prices (server-authoritative)
  const items: OrderItem[] = [];
  let subtotal = 0;

  for (const cartItem of cartItems) {
    const listing = await getListingWithCommission(cartItem.listing_id);
    if (!listing || listing.status !== 'published') throw new Error(`Listing ${cartItem.listing_id} is not available`);
    const quantity = Math.max(1, Math.floor(Number(cartItem.quantity) || 1));
    if (listing.stock !== null && listing.stock < quantity) {
      throw new Error(`Insufficient stock for ${listing.title}`);
    }
    const qsettings = listing.quantity_settings ?? { min: 1, max: null, step: 1 };
    if (qsettings.min && quantity < qsettings.min) throw new Error(`Minimum quantity for ${listing.title} is ${qsettings.min}`);
    if (qsettings.max && quantity > qsettings.max) throw new Error(`Maximum quantity for ${listing.title} is ${qsettings.max}`);
    const safeAnswers = validateListingAnswers(listing, cartItem.custom_data ?? {});

    const unitPrice = effectiveBase(listing, quantity);
    const addonDetails = addonsFor(listing, cartItem.addons ?? []);
    const addonSum = addonDetails.reduce((s, a) => s + a.price, 0);
    const itemTotal = roundMoney((unitPrice + addonSum) * quantity);
    subtotal += itemTotal;

    const commissionRate = resolveCommissionRate({
      listingRate: listing.commission_rate,
      categoryRate: listing.category_commission_rate ?? null,
      globalRate: settings.commission_default,
      eligible: listing.commission_eligible,
    });
    const rawAddons = Array.isArray(listing.addons) ? (listing.addons as Array<{ id: string; commissionable?: boolean }>) : [];
    const nonCommissionableIds = new Set(rawAddons.filter((a) => a.commissionable === false).map((a) => a.id));
    const commissionableAddons = addonDetails.filter((a) => !nonCommissionableIds.has(a.id));
    const commissionBase = roundMoney(
      (unitPrice * quantity) + commissionableAddons.reduce((s, a) => s + a.price, 0) * quantity
    );

    items.push({
      listing_id: listing.id,
      listing_title: listing.title,
      listing_slug: listing.slug,
      listing_image: listing.images?.[0] ?? '',
      listing_type: listing.listing_type,
      quantity,
      unit_price: unitPrice,
      addons: addonDetails.map((a) => ({ id: a.id, title: a.title, price: a.price })),
      custom_data: safeAnswers,
      total_price: itemTotal,
      commission_rate: commissionRate,
      commission_amount: 0,
      commission_base: commissionBase,
      delivery_method: listing.delivery_method,
      delivery_config: listing.delivery_config,
    } as OrderItem & { commission_base: number });
  }

  subtotal = roundMoney(subtotal);

  // Server-side coupon validation + reservation (applies across cart via first listing context)
  let discountAmount = 0;
  let couponCode: string | null = null;
  let couponRedemptionId: number | null = null;
  const trackingId = generateTrackingId();
  const reference = `MKT_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  if (cart.coupon_code) {
    const preview = await previewCoupon({
      code: cart.coupon_code,
      context: 'listing',
      itemId: items[0].listing_id,
      amount: subtotal,
      email: customerData.email,
    });
    if (preview.ok) {
      const reserved = await reserveCoupon({
        code: cart.coupon_code,
        context: 'listing',
        itemId: items[0].listing_id,
        amount: subtotal,
        paymentRef: reference,
        email: customerData.email,
      });
      if (reserved.ok) {
        couponRedemptionId = reserved.redemptionId;
        discountAmount = roundMoney(subtotal - reserved.preview.total);
        couponCode = reserved.preview.code;
      }
    }
  }

  const discountRatio = subtotal > 0 ? discountAmount / subtotal : 0;
  let commissionTotal = 0;
  for (const item of items as Array<OrderItem & { commission_base?: number }>) {
    const base = item.commission_base ?? item.total_price;
    const rate = Number(item.commission_rate) || 0;
    const amount = roundMoney(base * (1 - discountRatio) * rate / 100);
    item.commission_amount = amount;
    commissionTotal += amount;
  }
  commissionTotal = roundMoney(commissionTotal);

  const total = roundMoney(Math.max(0, subtotal - discountAmount));

  // Resolve affiliate attribution
  let affiliateId: number | null = null;
  let affiliateCode = '';
  if (customerData.affiliate_code) {
    const affiliate = await getAffiliateByCode(customerData.affiliate_code);
    if (affiliate) {
      affiliateId = affiliate.id;
      affiliateCode = affiliate.referral_code;
    }
  }

  const client = await POOL.connect();
  try {
    await client.query('BEGIN');

    // Create order
    const { rows: orderRows } = await client.query(
      `INSERT INTO marketplace_orders
        (tracking_id, session_id, customer_email, customer_name, customer_phone, customer_data,
         items, subtotal, discount_amount, coupon_code, total, commission_total, payment_ref, payment_status,
         affiliate_id, affiliate_code, commission_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending',$14,$15,$16)
       RETURNING *`,
      [
        trackingId,
        cart.session_id,
        customerData.email,
        customerData.name ?? null,
        customerData.phone ?? null,
        JSON.stringify(customerData.custom_fields ?? {}),
        JSON.stringify(items),
        subtotal,
        discountAmount,
        couponCode,
        total,
        commissionTotal,
        reference,
        affiliateId,
        affiliateCode,
        affiliateId ? 'pending' : 'none',
      ]
    );

    const order = orderRows[0] as MarketplaceOrder;

    // Structured line items + per-item answers for the admin order view.
    const lineKeyToId = await insertOrderLineRows(client, order.id, items);
    const itemsWithIds = items.map((item) => ({
      ...item,
      order_item_id: lineKeyToId.get(item.line_key ?? ''),
    }));
    await client.query('UPDATE marketplace_orders SET items = $2::jsonb WHERE id = $1', [
      order.id,
      JSON.stringify(itemsWithIds),
    ]);

    // Create initial event
    await client.query(
      `INSERT INTO marketplace_order_events (order_id, status, title, description)
       VALUES ($1, 'received', 'Order received', 'Your order has been received and is awaiting payment.')`,
      [order.id]
    );

    // Decrement stock for reserved items
    for (const item of items) {
      await client.query(
        `UPDATE marketplace_listings SET stock = stock - $1 WHERE id = $2 AND stock IS NOT NULL`,
        [item.quantity, item.listing_id]
      );
    }

    // Mark cart as expired
    await client.query(`UPDATE marketplace_carts SET expires_at = now() WHERE id = $1`, [cartId]);

    await client.query('COMMIT');
    return { order: { ...order, items: itemsWithIds }, reference };
  } catch (e) {
    await client.query('ROLLBACK');
    if (couponRedemptionId) await releaseCouponReservation(couponRedemptionId);
    throw e;
  } finally {
    client.release();
  }
}

export async function getListingById(id: number): Promise<MarketplaceListing | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_listings WHERE id=$1', [id]);
  return rows[0] ?? null;
}

/**
 * Idempotently mark a marketplace order as paid, create delivery links, and
 * record affiliate commissions. Safe to call from webhook + verification.
 */
export async function completeMarketplaceOrderPayment(
  reference: string,
  paymentData: Record<string, unknown> = {}
): Promise<{ ok: boolean; alreadyProcessed?: boolean; order?: MarketplaceOrder }> {
  await ensureMarketplaceSchema();
  await ensureAffiliateSchema();
  const client = await POOL.connect();
  let order: MarketplaceOrder | null = null;
  let alreadyProcessed = false;
  let commissionItems: OrderItem[] = [];

  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM marketplace_orders WHERE payment_ref = $1 FOR UPDATE`,
      [reference]
    );
    if (!rows.length) {
      await client.query('ROLLBACK');
      return { ok: false };
    }
    const row = rows[0] as MarketplaceOrder;
    if (row.payment_status === 'completed') {
      await client.query('ROLLBACK');
      return { ok: true, alreadyProcessed: true, order: row };
    }
    if (row.payment_status === 'refunded') {
      await client.query('ROLLBACK');
      return { ok: false };
    }

    const { rows: updated } = await client.query(
      `UPDATE marketplace_orders
       SET payment_status = 'completed',
           payment_data = $2,
           processing_status = CASE WHEN processing_status = 'received' THEN 'confirmed' ELSE processing_status END,
           updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [row.id, JSON.stringify(paymentData ?? {})]
    );
    order = updated[0] as MarketplaceOrder;

    await client.query(
      `INSERT INTO marketplace_order_events (order_id, status, title, description)
       VALUES ($1, 'confirmed', 'Payment confirmed', 'Payment has been verified. Your order is now confirmed.')`,
      [order.id]
    );

    // Create delivery access for each deliverable line, snapshotting the
    // delivery configuration from the order item so later admin file changes
    // never silently alter historical orders.
    const items = (order.items as OrderItem[]) ?? [];
    commissionItems = items;
    const { rows: orderItemRows } = await client.query(
      `SELECT id, line_key, delivery_config FROM marketplace_order_items WHERE order_id = $1`,
      [order.id]
    );
    const itemRowByLineKey = new Map<string, { id: number; delivery_config: Record<string, unknown> }>(
      orderItemRows.map((r) => [
        String(r.line_key ?? ''),
        {
          id: Number(r.id),
          delivery_config: (r.delivery_config && typeof r.delivery_config === 'object' ? r.delivery_config : {}) as Record<string, unknown>,
        },
      ])
    );

    for (const item of items) {
      const component = item.component_type ?? 'item';
      if (component === 'domain' || component === 'hosting' || component === 'addon') continue;
      if (item.delivery_covered === false) continue;
      if (item.delivery_method === 'link' || item.delivery_method === 'file' || item.delivery_method === 'external') {
        const token = `dl_${crypto.randomBytes(18).toString('hex')}`;
        const rowSnapshot = item.line_key ? itemRowByLineKey.get(item.line_key) : undefined;
        const orderItemId = item.order_item_id ?? rowSnapshot?.id ?? null;
        const cfg = (Object.keys(item.delivery_config ?? {}).length
          ? item.delivery_config
          : rowSnapshot?.delivery_config ?? {}) as Record<string, unknown>;
        const expiryDays = Number(cfg.expiry_days) > 0 ? Number(cfg.expiry_days) : 30;
        const maxDownloads = Number(cfg.max_downloads) > 0 ? Number(cfg.max_downloads) : null;
        const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
        const accessUrl = typeof cfg.link === 'string' && cfg.link ? cfg.link : null;
        const existing = orderItemId
          ? await client.query(
              `SELECT id FROM marketplace_deliveries WHERE order_id = $1 AND order_item_id = $2 LIMIT 1`,
              [order.id, orderItemId]
            )
          : await client.query(
              `SELECT id FROM marketplace_deliveries WHERE order_id = $1 AND listing_id = $2 LIMIT 1`,
              [order.id, item.listing_id]
            );
        if (!existing.rows.length) {
          await client.query(
            `INSERT INTO marketplace_deliveries
              (order_id, listing_id, order_item_id, listing_title, delivery_type, access_token, access_url,
               delivery_config, expires_at, max_downloads)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
            [
              order.id,
              item.listing_id,
              orderItemId,
              item.listing_title,
              item.delivery_method,
              token,
              accessUrl,
              JSON.stringify(cfg),
              expiresAt,
              maxDownloads,
            ]
          );
        }
      }
    }

    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('completeMarketplaceOrderPayment', e);
    return { ok: false };
  } finally {
    client.release();
  }

  if (order && !alreadyProcessed) {
    try {
      const { completeCouponRedemption } = await import('./coupons');
      await completeCouponRedemption(reference);
    } catch (e) {
      console.error('coupon completion', e);
    }
    if (order.affiliate_id) {
      try {
        // Aggregate commission lines per listing (multiple components of the same
        // listing share one affiliate_commissions row; hosting/domain components
        // contribute zero commission).
        const aggregated = new Map<number, {
          listing_id: number;
          listing_title: string;
          total_price: number;
          commission_rate: number | null;
          commission_amount: number;
          commission_base: number;
          weightedRateBase: number;
        }>();
        for (const i of commissionItems) {
          const amount = Number(i.commission_amount) || 0;
          if (amount <= 0) continue;
          const base = Number(i.commission_base ?? i.total_price) || 0;
          const rate = Number(i.commission_rate) || 0;
          const existing = aggregated.get(i.listing_id);
          if (existing) {
            existing.total_price = roundMoney(existing.total_price + (Number(i.total_price) || 0));
            existing.commission_amount = roundMoney(existing.commission_amount + amount);
            existing.commission_base = roundMoney(existing.commission_base + base);
            existing.weightedRateBase += base * rate;
          } else {
            aggregated.set(i.listing_id, {
              listing_id: i.listing_id,
              listing_title: i.listing_title,
              total_price: Number(i.total_price) || 0,
              commission_rate: i.commission_rate,
              commission_amount: amount,
              commission_base: base,
              weightedRateBase: base * rate,
            });
          }
        }
        await createOrderCommissionEntries(
          order.id,
          order.affiliate_id,
          Array.from(aggregated.values()).map((entry) => ({
            listing_id: entry.listing_id,
            listing_title: entry.listing_title,
            total_price: entry.total_price,
            commission_rate: entry.commission_base > 0
              ? Math.round((entry.weightedRateBase / entry.commission_base) * 100) / 100
              : entry.commission_rate,
            commission_amount: entry.commission_amount,
            commission_base: entry.commission_base,
          }))
        );
      } catch (e) {
        console.error('commission entries', e);
      }
    }
    try {
      sendTelegram(
        `💰 <b>Marketplace order paid</b>\nTracking: ${order.tracking_id}\nTotal: ₦${Number(order.total).toLocaleString()}\nCustomer: ${order.customer_email}\n🔗 ${siteUrl()}/admin/marketplace/orders`
      );
    } catch {
      /* best effort */
    }
  }

  return { ok: true, order: order ?? undefined };
}

export async function getOrderByTrackingId(trackingId: string): Promise<MarketplaceOrder | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_orders WHERE tracking_id=$1', [trackingId]);
  if (!rows.length) return null;
  const order = rows[0] as MarketplaceOrder;
  return {
    ...order,
    items: order.items as OrderItem[],
  };
}

export async function getOrderEvents(orderId: number, customerVisible = true): Promise<OrderEvent[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    customerVisible
      ? `SELECT * FROM marketplace_order_events WHERE order_id=$1 AND is_customer_visible = true ORDER BY created_at ASC`
      : `SELECT * FROM marketplace_order_events WHERE order_id=$1 ORDER BY created_at ASC`,
    [orderId]
  );
  return rows as OrderEvent[];
}

export async function getOrderDeliveries(orderId: number): Promise<MarketplaceDelivery[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_deliveries WHERE order_id=$1 AND revoked=false ORDER BY created_at DESC`,
    [orderId]
  );
  return rows as MarketplaceDelivery[];
}

export async function addOrderEvent(
  orderId: number,
  status: OrderEvent['status'],
  title: string,
  description?: string,
  customerVisible = true
): Promise<void> {
  await ensureMarketplaceSchema();
  await POOL.query(
    `INSERT INTO marketplace_order_events (order_id, status, title, description, is_customer_visible)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, status, title, description ?? null, customerVisible]
  );
}

export async function updateOrderProcessingStatus(
  orderId: number,
  status: OrderEvent['status'],
  expectedCompletionDate?: string
): Promise<void> {
  await ensureMarketplaceSchema();
  const updates: string[] = ['processing_status = $2', 'updated_at = now()'];
  const params: unknown[] = [orderId, status];
  let paramIndex = 3;

  if (expectedCompletionDate) {
    updates.push(`expected_completion_date = $${paramIndex}`);
    params.push(expectedCompletionDate);
    paramIndex++;
  }

  if (status === 'completed') {
    updates.push(`completed_at = now()`);
  }

  await POOL.query(`UPDATE marketplace_orders SET ${updates.join(', ')} WHERE id = $1`, params);
  await addOrderEvent(orderId, status, getStatusTitle(status), getStatusDescription(status));
}

function getStatusTitle(status: OrderEvent['status']): string {
  const titles: Record<string, string> = {
    received: 'Order received',
    confirmed: 'Payment confirmed',
    processing: 'Processing',
    awaiting_info: 'Awaiting your information',
    completed: 'Completed',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
    on_hold: 'On hold',
  };
  return titles[status] ?? status;
}

function getStatusDescription(status: OrderEvent['status']): string {
  const desc: Record<string, string> = {
    received: 'Your order has been received and is awaiting payment.',
    confirmed: 'Payment has been verified. Your order is now confirmed.',
    processing: 'Your order is being processed.',
    awaiting_info: 'We need additional information from you to proceed.',
    completed: 'Your order has been completed successfully.',
    cancelled: 'Your order has been cancelled.',
    refunded: 'Your order has been refunded.',
    on_hold: 'Your order is on hold pending review.',
  };
  return desc[status] ?? '';
}

// ==================== DIGITAL DELIVERY ====================

export async function createDeliveryAccess(
  orderId: number,
  listingId: number,
  deliveryType: string,
  deliveryConfig: Record<string, unknown>,
  expiresInDays = 30,
  maxDownloads = 5
): Promise<MarketplaceDelivery> {
  await ensureMarketplaceSchema();

  const token = `dl_${crypto.randomBytes(18).toString('hex')}`;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();
  const accessUrl = typeof deliveryConfig.link === 'string' && deliveryConfig.link ? deliveryConfig.link : null;

  const { rows } = await POOL.query(
    `INSERT INTO marketplace_deliveries
      (order_id, listing_id, delivery_type, access_token, access_url, expires_at, max_downloads)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [orderId, listingId, deliveryType, token, accessUrl, expiresAt, maxDownloads]
  );
  return rows[0] as MarketplaceDelivery;
}

/** Published listings flagged to appear on the public Services Rate Card. */
export async function getRateCardServices(): Promise<MarketplaceListing[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*,
      mc.name as category_name, mc.slug as category_slug,
      msc.name as subcategory_name, msc.slug as subcategory_slug,
      COALESCE(ml.discounted_price, ml.normal_price) as effective_price,
      (ml.offer = true AND (ml.offer_starts_at IS NULL OR ml.offer_starts_at <= now()) AND (ml.offer_ends_at IS NULL OR ml.offer_ends_at >= now())) as is_on_offer,
      (ml.stock IS NULL OR ml.stock > 0) as in_stock
    FROM marketplace_listings ml
    LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
    LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
    WHERE ml.status = 'published' AND ml.show_on_rate_card = true
    ORDER BY COALESCE(ml.sort_order, 0) ASC, mc.sort_order ASC, ml.created_at DESC`
  );
  return rows as MarketplaceListing[];
}

export async function getDeliveryByToken(token: string): Promise<MarketplaceDelivery | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_deliveries WHERE access_token=$1 AND revoked=false`,
    [token]
  );
  return rows[0] ?? null;
}

export async function recordDeliveryDownload(token: string): Promise<boolean> {
  await ensureMarketplaceSchema();
  const { rowCount } = await POOL.query(
    `UPDATE marketplace_deliveries
     SET download_count = download_count + 1
     WHERE access_token=$1
     AND revoked=false
     AND (expires_at IS NULL OR expires_at > now())
     AND (max_downloads IS NULL OR download_count < max_downloads)`,
    [token]
  );
  return (rowCount ?? 0) > 0;
}

// ==================== IMPORT ====================

export async function createImportRecord(data: {
  filename: string;
  importedBy: string;
  mode: 'create' | 'update' | 'upsert';
  totalRows: number;
}): Promise<MarketplaceImport> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `INSERT INTO marketplace_imports (filename, imported_by, mode, total_rows)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [data.filename, data.importedBy, data.mode, data.totalRows]
  );
  return rows[0] as MarketplaceImport;
}

export async function updateImportRecord(id: number, data: {
  importedCount?: number;
  updatedCount?: number;
  skippedCount?: number;
  failedCount?: number;
  errorLog?: unknown;
}): Promise<void> {
  await ensureMarketplaceSchema();
  const updates: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.importedCount !== undefined) { updates.push(`imported_count = $${idx++}`); params.push(data.importedCount); }
  if (data.updatedCount !== undefined) { updates.push(`updated_count = $${idx++}`); params.push(data.updatedCount); }
  if (data.skippedCount !== undefined) { updates.push(`skipped_count = $${idx++}`); params.push(data.skippedCount); }
  if (data.failedCount !== undefined) { updates.push(`failed_count = $${idx++}`); params.push(data.failedCount); }
  if (data.errorLog !== undefined) { updates.push(`error_log = $${idx++}`); params.push(JSON.stringify(data.errorLog)); }

  if (!updates.length) return;

  params.push(id);
  await POOL.query(`UPDATE marketplace_imports SET ${updates.join(', ')} WHERE id = $${idx}`, params);
}

export async function getImportHistory(limit = 50): Promise<MarketplaceImport[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_imports ORDER BY created_at DESC LIMIT $1', [limit]);
  return rows as MarketplaceImport[];
}

// ==================== ADMIN HELPERS ====================

export async function getAllListingsAdmin(): Promise<MarketplaceListing[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT ml.*, mc.name as category_name, msc.name as subcategory_name
     FROM marketplace_listings ml
     LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
     LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
     ORDER BY ml.created_at DESC`
  );
  return rows as MarketplaceListing[];
}

export async function getOrderStats(): Promise<{
  total: number;
  pending: number;
  confirmed: number;
  processing: number;
  completed: number;
  cancelled: number;
  revenue: number;
}> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(`
    SELECT
      COUNT(*)::int as total,
      COUNT(*) FILTER (WHERE payment_status = 'pending')::int as pending,
      COUNT(*) FILTER (WHERE payment_status = 'completed')::int as confirmed,
      COUNT(*) FILTER (WHERE processing_status = 'processing')::int as processing,
      COUNT(*) FILTER (WHERE processing_status = 'completed')::int as completed,
      COUNT(*) FILTER (WHERE processing_status IN ('cancelled','refunded'))::int as cancelled,
      COALESCE(SUM(total) FILTER (WHERE payment_status = 'completed'), 0) as revenue
    FROM marketplace_orders
  `);
  return rows[0] as any;
}

export async function getRecentOrders(limit = 10): Promise<MarketplaceOrder[]> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_orders ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );
  return rows.map((r) => ({ ...r, items: r.items as OrderItem[] })) as MarketplaceOrder[];
}