import { NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { toCsv } from '@/lib/csv';

export const runtime = 'nodejs';

const HEADERS = [
  'title', 'slug', 'sku', 'category', 'subcategory', 'listing_type', 'short_description', 'full_description',
  'normal_price', 'discounted_price', 'cost', 'stock', 'status', 'featured', 'offer',
  'offer_starts_at', 'offer_ends_at', 'commission_eligible', 'commission_rate',
  'show_on_rate_card', 'rate_card_note', 'delivery_method', 'delivery_config', 'addons',
  'price_tiers', 'images', 'quantity_settings', 'required_fields', 'attachments', 'links', 'instructions', 'sort_order', 'type_config',
];

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await ensureMarketplaceSchema();
    const { rows } = await getPool().query(
      `SELECT ml.*, mc.slug AS category_slug, msc.slug AS subcategory_slug
       FROM marketplace_listings ml
       LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
       LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
       ORDER BY ml.id ASC`
    );
    const out = rows.map((r) => [
      r.title, r.slug, r.sku ?? '', r.category_slug ?? '', r.subcategory_slug ?? '', r.listing_type,
      r.short_description ?? '', r.full_description ?? '', r.normal_price, r.discounted_price ?? '',
      r.cost ?? '', r.stock ?? '', r.status, r.featured ? 'true' : 'false', r.offer ? 'true' : 'false',
      r.offer_starts_at ? new Date(r.offer_starts_at).toISOString() : '',
      r.offer_ends_at ? new Date(r.offer_ends_at).toISOString() : '',
      r.commission_eligible ? 'true' : 'false', r.commission_rate ?? '',
      r.show_on_rate_card !== false ? 'true' : 'false', r.rate_card_note ?? '',
      r.delivery_method, r.delivery_config ?? {}, r.addons ?? [], r.price_tiers ?? [],
      r.images ?? [], r.quantity_settings ?? {}, r.required_fields ?? [], r.attachments ?? [], r.links ?? [], r.instructions ?? '', r.sort_order ?? 0,
      r.type_config ?? {},
    ]);
    const csv = toCsv([HEADERS, ...out]);
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="marketplace-listings-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (e) {
    console.error('marketplace export', e);
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}
