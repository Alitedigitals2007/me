import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

const COPY_COLUMNS = [
  'title', 'slug', 'category_id', 'subcategory_id', 'short_description', 'full_description',
  'images', 'listing_type', 'normal_price', 'discounted_price', 'cost', 'quantity_settings',
  'stock', 'addons', 'required_fields', 'instructions', 'delivery_method', 'delivery_config',
  'featured', 'offer', 'offer_starts_at', 'offer_ends_at', 'commission_eligible', 'commission_rate',
  'status', 'sort_order', 'sku', 'price_tiers', 'show_on_rate_card', 'rate_card_note',
  'packages', 'type_config', 'quote_required', 'coupon_eligible', 'billing_interval',
];

export async function POST(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const body = await request.json();
    const action = String(body.action || '');
    const ids: number[] = Array.isArray(body.ids)
      ? body.ids.map((v: unknown) => Number(v)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    if (!ids.length) return NextResponse.json({ error: 'Select at least one listing' }, { status: 400 });

    const pool = getPool();
    const skipped: string[] = [];
    let affected = 0;
    const created: number[] = [];

    if (action === 'delete') {
      for (const id of ids) {
        const { rows: refs } = await pool.query(
          `SELECT 1 FROM marketplace_orders mo
           WHERE EXISTS (
             SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(mo.items) = 'array' THEN mo.items ELSE '[]'::jsonb END) it
             WHERE (it->>'listing_id') ~ '^[0-9]+$' AND (it->>'listing_id')::int = $1
           ) LIMIT 1`,
          [id]
        );
        if (refs.length) {
          const { rows: t } = await pool.query('SELECT title FROM marketplace_listings WHERE id=$1', [id]);
          skipped.push(`${t[0]?.title ?? `#${id}`}: has existing orders — archive instead`);
          continue;
        }
        const { rowCount } = await pool.query('DELETE FROM marketplace_listings WHERE id=$1', [id]);
        if (rowCount) affected++;
      }
    } else if (action === 'duplicate') {
      for (const id of ids) {
        const { rows } = await pool.query('SELECT * FROM marketplace_listings WHERE id=$1', [id]);
        const src = rows[0];
        if (!src) { skipped.push(`#${id}: not found`); continue; }
        let baseSlug = `${String(src.slug || 'listing').replace(/-copy(-\d+)?$/, '')}-copy`;
        if (baseSlug.length > 90) baseSlug = baseSlug.slice(0, 90);
        let slug = baseSlug;
        let n = 1;
        while (true) {
          const { rows: exists } = await pool.query('SELECT 1 FROM marketplace_listings WHERE slug=$1', [slug]);
          if (!exists.length) break;
          n++;
          slug = `${baseSlug}-${n}`.slice(0, 100);
        }
        const cols = COPY_COLUMNS.join(', ');
        const vals = COPY_COLUMNS.map((col) => {
          if (col === 'title') return `${String(src.title || 'Listing')} (Copy)`;
          if (col === 'slug') return slug;
          if (col === 'sku') return null;
          if (col === 'status') return 'draft';
          if (col === 'featured' || col === 'offer') return false;
          if (col === 'published_at') return null;
          if (col === 'offer_starts_at' || col === 'offer_ends_at') return null;
          if (['quantity_settings', 'addons', 'required_fields', 'delivery_config', 'price_tiers', 'packages', 'type_config'].includes(col)) {
            return src[col] == null ? null : JSON.stringify(src[col]);
          }
          return src[col] ?? null;
        });
        const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
        const { rows: inserted } = await pool.query(
          `INSERT INTO marketplace_listings (${cols}) VALUES (${placeholders}) RETURNING id`,
          vals
        );
        if (inserted[0]?.id) { created.push(Number(inserted[0].id)); affected++; }
      }
    } else {
      const statusMap: Record<string, string> = { publish: 'published', unpublish: 'draft', archive: 'archived' };
      if (statusMap[action]) {
        const status = statusMap[action];
        const extra = action === 'publish' ? ', published_at = COALESCE(published_at, now())' : '';
        const { rowCount } = await pool.query(
          `UPDATE marketplace_listings SET status = $1${extra}, updated_at = now() WHERE id = ANY($2::int[])`,
          [status, ids]
        );
        affected = rowCount || 0;
      } else if (action === 'feature' || action === 'unfeature') {
        const { rowCount } = await pool.query(
          `UPDATE marketplace_listings SET featured = $1, updated_at = now() WHERE id = ANY($2::int[])`,
          [action === 'feature', ids]
        );
        affected = rowCount || 0;
      } else if (action === 'show_rate_card' || action === 'hide_rate_card') {
        const { rowCount } = await pool.query(
          `UPDATE marketplace_listings SET show_on_rate_card = $1, updated_at = now() WHERE id = ANY($2::int[])`,
          [action === 'show_rate_card', ids]
        );
        affected = rowCount || 0;
      } else if (action === 'clear_offers') {
        const { rowCount } = await pool.query(
          `UPDATE marketplace_listings SET offer = false, updated_at = now() WHERE id = ANY($1::int[])`,
          [ids]
        );
        affected = rowCount || 0;
      } else {
        return NextResponse.json({ error: 'Unknown bulk action' }, { status: 400 });
      }
    }

    revalidatePath('/admin/marketplace');
    revalidatePath('/marketplace');
    revalidatePath('/rate-card');
    revalidatePath('/admin/rate-card');
    revalidatePath('/admin/offers');
    revalidatePath('/admin/delivery');

    return NextResponse.json({ ok: true, action, affected, created, skipped });
  } catch (error) {
    console.error('Bulk listing action error:', error);
    return NextResponse.json({ error: 'Bulk action failed' }, { status: 500 });
  }
}
