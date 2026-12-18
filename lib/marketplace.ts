import getPool from './db';
import { ensureMarketplaceSchema, seedDefaultCategories } from './marketplace-schema';
export { ensureMarketplaceSchema } from './marketplace-schema';
import { previewCoupon } from './coupons';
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

export async function updateCart(cartId: string, items: CartItem[], couponCode?: string | null): Promise<Cart> {
  await ensureMarketplaceSchema();

  let subtotal = 0;
  for (const item of items) {
    subtotal += item.unit_price * item.quantity;
  }

  let discount = 0;
  if (couponCode) {
    // Validate coupon against cart total
    const preview = await previewCoupon({
      code: couponCode,
      context: 'listing',
      itemId: items[0]?.listing_id ?? 0,
      amount: subtotal,
    });
    if (preview.ok) {
      discount = subtotal - preview.preview.total;
    }
  }

  const total = Math.max(0, subtotal - discount);

  const { rows } = await POOL.query(
    `UPDATE marketplace_carts
     SET items = $2, coupon_code = $3, subtotal = $4, discount = $5, total = $6, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [cartId, JSON.stringify(items), couponCode ?? null, subtotal, discount, total]
  );
  return { ...rows[0], items };
}

export async function addToCart(
  sessionId: string,
  listingId: number,
  quantity: number,
  addons: string[] = [],
  customData: Record<string, unknown> = {},
  customerEmail?: string
): Promise<Cart> {
  await ensureMarketplaceSchema();

  const listing = await getListingById(listingId);
  if (!listing) throw new Error('Listing not found');
  if (listing.stock !== null && listing.stock < quantity) throw new Error('Insufficient stock');

  const cart = await getOrCreateCart(sessionId, customerEmail);

  const existingIndex = cart.items.findIndex(
    (i) => i.listing_id === listingId && JSON.stringify(i.addons) === JSON.stringify(addons)
  );

  let items: CartItem[];
  if (existingIndex >= 0) {
    items = [...cart.items];
    items[existingIndex].quantity += quantity;
  } else {
    const effectivePrice = listing.discounted_price ?? listing.normal_price;
    items = [
      ...cart.items,
      {
        listing_id: listing.id,
        quantity,
        addons,
        custom_data: customData,
        unit_price: effectivePrice,
        listing_title: listing.title,
        listing_image: listing.images[0] ?? '',
        listing_slug: listing.slug,
      },
    ];
  }

  return updateCart(cart.id, items, cart.coupon_code);
}

export async function removeFromCart(cartId: string, listingId: number, addons: string[] = []): Promise<Cart> {
  await ensureMarketplaceSchema();

  const { rows: cartRows } = await POOL.query('SELECT * FROM marketplace_carts WHERE id=$1', [cartId]);
  if (!cartRows.length) throw new Error('Cart not found');

  const cart = cartRows[0] as Cart;
  const items = (cart.items as CartItem[]).filter(
    (i) => !(i.listing_id === listingId && JSON.stringify(i.addons) === JSON.stringify(addons))
  );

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

// ==================== CHECKOUT / ORDERS ====================

function generateTrackingId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'AL-';
  for (let i = 0; i < 10; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function createOrderFromCart(
  cartId: string,
  customerData: {
    email: string;
    name?: string;
    phone?: string;
    custom_fields?: Record<string, unknown>;
  }
): Promise<{ order: MarketplaceOrder; reference: string }> {
  await ensureMarketplaceSchema();

  const { rows: cartRows } = await POOL.query('SELECT * FROM marketplace_carts WHERE id=$1', [cartId]);
  if (!cartRows.length) throw new Error('Cart not found');

  const cart = cartRows[0] as Cart;
  if (!cart.items.length) throw new Error('Cart is empty');

  // Validate stock and prices
  const items: OrderItem[] = [];
  let subtotal = 0;
  let commissionTotal = 0;

  for (const cartItem of cart.items as CartItem[]) {
    const listing = await getListingById(cartItem.listing_id);
    if (!listing) throw new Error(`Listing ${cartItem.listing_id} not found`);
    if (listing.stock !== null && listing.stock < cartItem.quantity) {
      throw new Error(`Insufficient stock for ${listing.title}`);
    }

    const unitPrice = listing.discounted_price ?? listing.normal_price;
    const addonTotal = listing.addons
      .filter((a) => cartItem.addons.includes(a.id))
      .reduce((sum, a) => sum + a.price, 0);

    const itemTotal = (unitPrice + addonTotal) * cartItem.quantity;
    subtotal += itemTotal;

    // Commission calculation
    const commissionRate = listing.commission_rate ?? 10; // default 10%
    const commissionAmount = Math.round((unitPrice * commissionRate / 100) * cartItem.quantity * 100) / 100;
    commissionTotal += commissionAmount;

    items.push({
      listing_id: listing.id,
      listing_title: listing.title,
      listing_slug: listing.slug,
      listing_image: listing.images[0] ?? '',
      listing_type: listing.listing_type,
      quantity: cartItem.quantity,
      unit_price: unitPrice,
      addons: listing.addons.filter((a) => cartItem.addons.includes(a.id)).map((a) => ({ id: a.id, title: a.title, price: a.price })),
      custom_data: cartItem.custom_data,
      total_price: itemTotal,
      commission_rate: listing.commission_rate,
      commission_amount: commissionAmount,
      delivery_method: listing.delivery_method,
      delivery_config: listing.delivery_config,
    });
  }

  const discountAmount = cart.discount ?? 0;
  const total = subtotal - discountAmount;
  const trackingId = generateTrackingId();
  const reference = `MKT_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const client = await POOL.connect();
  try {
    await client.query('BEGIN');

    // Create order
    const { rows: orderRows } = await client.query(
      `INSERT INTO marketplace_orders
        (tracking_id, session_id, customer_email, customer_name, customer_phone, customer_data,
         items, subtotal, discount_amount, coupon_code, total, commission_total, payment_ref, payment_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending')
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
        cart.coupon_code,
        total,
        commissionTotal,
        reference,
      ]
    );

    const order = orderRows[0] as MarketplaceOrder;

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
    return { order, reference };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function getListingById(id: number): Promise<MarketplaceListing | null> {
  await ensureMarketplaceSchema();
  const { rows } = await POOL.query('SELECT * FROM marketplace_listings WHERE id=$1', [id]);
  return rows[0] ?? null;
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
  const where = customerVisible ? 'WHERE is_customer_visible = true' : '';
  const { rows } = await POOL.query(
    `SELECT * FROM marketplace_order_events ${where} AND order_id=$1 ORDER BY created_at ASC`,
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

  const token = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 16)}`;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const { rows } = await POOL.query(
    `INSERT INTO marketplace_deliveries
      (order_id, listing_id, delivery_type, access_token, expires_at, max_downloads)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [orderId, listingId, deliveryType, token, expiresAt, maxDownloads]
  );
  return rows[0] as MarketplaceDelivery;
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