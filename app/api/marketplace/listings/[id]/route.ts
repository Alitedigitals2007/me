import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { revalidatePath } from 'next/cache';
import { getAdmin } from '@/lib/admin-auth';
import { cleanListingStrings, cleanAttachments, cleanLinks, cleanQuestions, cleanAddons, cleanPackages, cleanTypeConfig, cleanBillingInterval, normalizeListingType, validateListingPublishReadiness } from '@/lib/marketplace-input';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMarketplaceSchema();
    const { id } = await params;

    const { rows } = await getPool().query(
      `SELECT ml.*, mc.name as category_name, mc.slug as category_slug,
              msc.name as subcategory_name, msc.slug as subcategory_slug
       FROM marketplace_listings ml
       LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
       LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
       WHERE ml.id = $1`,
      [id]
    );

    if (!rows.length) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    // Drafts and archived listings are only visible to admins.
    if (rows[0].status !== 'published' && !(await getAdmin())) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    return NextResponse.json({ listing: rows[0] });
  } catch (error) {
    console.error('Get listing error:', error);
    return NextResponse.json({ error: 'Failed to fetch listing' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const body = await request.json();

    if (body.images !== undefined) body.images = cleanListingStrings(body.images);
    if (body.attachments !== undefined) body.attachments = cleanAttachments(body.attachments);
    if (body.links !== undefined) body.links = cleanLinks(body.links);
    if (body.required_fields !== undefined) body.required_fields = cleanQuestions(body.required_fields);
    if (body.addons !== undefined) body.addons = cleanAddons(body.addons);
    if (body.packages !== undefined) body.packages = cleanPackages(body.packages);
    if (body.type_config !== undefined) body.type_config = cleanTypeConfig(body.type_config);
    if (body.billing_interval !== undefined) body.billing_interval = cleanBillingInterval(body.billing_interval, 'one-time');
    if (body.price_tiers !== undefined) {
      body.price_tiers = Array.isArray(body.price_tiers)
        ? body.price_tiers
            .map((t: { min?: unknown; max?: unknown; price?: unknown }) => ({
              min: Number(t.min),
              max: t.max === null || t.max === undefined || t.max === '' ? null : Number(t.max),
              price: Number(t.price),
            }))
            .filter((t: { min: number; price: number }) => Number.isFinite(t.min) && t.min > 0 && Number.isFinite(t.price) && t.price >= 0)
        : [];
    }
    if (body.delivery_config !== undefined) {
      body.delivery_config = body.delivery_config && typeof body.delivery_config === 'object' && !Array.isArray(body.delivery_config) ? body.delivery_config : {};
    }
    if (body.quantity_settings !== undefined) {
      body.quantity_settings = body.quantity_settings && typeof body.quantity_settings === 'object' && !Array.isArray(body.quantity_settings) ? body.quantity_settings : { min: 1, max: null, step: 1 };
    }
    for (const numField of ['normal_price', 'discounted_price', 'cost', 'stock', 'commission_rate', 'sort_order']) {
      if (body[numField] !== undefined && body[numField] !== null && body[numField] !== '' && !Number.isFinite(Number(body[numField]))) {
        return NextResponse.json({ error: `${numField.replace(/_/g, ' ')} must be a number` }, { status: 400 });
      }
    }

    if (String(body.listing_type ?? '').toLowerCase() === 'advertising') {
      return NextResponse.json({ error: 'Advertising is managed through the separate Advertise platform, not marketplace listings.' }, { status: 400 });
    }
    if (body.listing_type !== undefined) body.listing_type = normalizeListingType(body.listing_type);

    if (body.status === 'published') {
      const { rows: existingRows } = await getPool().query('SELECT * FROM marketplace_listings WHERE id = $1', [id]);
      if (!existingRows.length) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      const legacyType = existingRows[0].listing_type === 'advertising' ? 'advertising' : normalizeListingType(existingRows[0].listing_type, 'simple_product');
      const readiness = validateListingPublishReadiness({
        ...existingRows[0],
        ...body,
        listing_type: body.listing_type ?? legacyType,
      });
      if (readiness) return NextResponse.json({ error: readiness }, { status: 400 });
    }

    // Build dynamic update query
    const allowedFields = [
      'title', 'slug', 'category_id', 'subcategory_id', 'short_description',
      'full_description', 'images', 'listing_type', 'normal_price', 'discounted_price',
      'cost', 'quantity_settings', 'stock', 'addons', 'required_fields',
      'attachments', 'links', 'instructions', 'delivery_method', 'delivery_config', 'featured',
      'offer', 'offer_starts_at', 'offer_ends_at', 'commission_eligible',
      'commission_rate', 'status', 'sort_order', 'published_at',
      'sku', 'price_tiers', 'show_on_rate_card', 'rate_card_note',
      'packages', 'type_config', 'quote_required', 'coupon_eligible', 'billing_interval'
    ];

    const updates: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    const jsonFields = new Set(['quantity_settings', 'addons', 'required_fields', 'attachments', 'links', 'delivery_config', 'price_tiers', 'packages', 'type_config']);

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        let value = body[field];
        if (jsonFields.has(field)) {
          value = JSON.stringify(value ?? null);
        } else if (field === 'images') {
          value = Array.isArray(value) ? value.map((v: unknown) => String(v ?? '').trim()).filter(Boolean).slice(0, 30) : [];
        }
        updates.push(`${field} = $${idx++}${jsonFields.has(field) ? '::jsonb' : ''}`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    // Handle published_at when status changes to published
    if (body.status === 'published' && !body.published_at) {
      updates.push(`published_at = COALESCE(published_at, now())`);
    }

    updates.push(`updated_at = now()`);
    values.push(id);

    const { rows } = await getPool().query(
      `UPDATE marketplace_listings SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );

    if (!rows.length) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    revalidatePath('/marketplace');
    revalidatePath(`/marketplace/${rows[0].slug}`);
    revalidatePath('/rate-card');

    return NextResponse.json({ listing: rows[0] });
  } catch (error) {
    console.error('Update listing error:', error);
    if (error instanceof Error && error.message.includes('duplicate key')) {
      return NextResponse.json({ error: 'Slug or SKU already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to update listing' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;

    const lid = parseInt(id, 10);
    if (!Number.isFinite(lid) || lid <= 0) {
      return NextResponse.json({ error: 'Invalid listing id' }, { status: 400 });
    }

    // Check for orders referencing this listing (items snapshot) or deliveries already handed out
    const { rows: orders } = await getPool().query(
      `SELECT id FROM marketplace_orders WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(items) it WHERE (it->>'listing_id')::int = $1) LIMIT 1`,
      [lid]
    );
    const { rows: deliveries } = await getPool().query(
      `SELECT id FROM marketplace_deliveries WHERE listing_id = $1 LIMIT 1`,
      [lid]
    );
    if (orders.length || deliveries.length) {
      return NextResponse.json({ error: 'Cannot delete listing with existing orders or deliveries. Archive it instead.' }, { status: 400 });
    }

    const { rowCount } = await getPool().query('DELETE FROM marketplace_listings WHERE id=$1', [lid]);
    if (!rowCount) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    revalidatePath('/marketplace');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete listing error:', error);
    return NextResponse.json({ error: 'Failed to delete listing' }, { status: 500 });
  }
}