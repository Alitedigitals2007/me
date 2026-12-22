import { cleanListingStrings, cleanTypeConfig, minAdTypePrice, normalizeListingType, validateListingPublishReadiness } from '@/lib/marketplace-input';
import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { parseCsv } from '@/lib/csv';
import { revalidatePath } from 'next/cache';

export const runtime = 'nodejs';

function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}
function parseBool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined || v === '') return fallback;
  return ['true', '1', 'yes', 'y', 'on'].includes(v.trim().toLowerCase());
}
function parseOptionalNumber(v: string | undefined): number | null {
  if (v === undefined || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function parseJson<T>(v: string | undefined, fallback: T): T {
  if (!v || !v.trim()) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}

export async function POST(request: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await ensureMarketplaceSchema();
    let csvText = '';
    let preview = false;
    const ct = request.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      preview = form.get('preview') === '1' || form.get('preview') === 'true';
      if (!file || typeof file === 'string') return NextResponse.json({ error: 'CSV file required' }, { status: 400 });
      csvText = await file.text();
    } else {
      const body = await request.json();
      csvText = String(body.csv || '');
      preview = !!body.preview;
    }
    if (!csvText.trim()) return NextResponse.json({ error: 'CSV is empty' }, { status: 400 });

    const rows = parseCsv(csvText);
    if (rows.length < 2) return NextResponse.json({ error: 'CSV must have a header row and at least one data row' }, { status: 400 });
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const idx = (name: string) => headers.indexOf(name);
    const get = (row: string[], name: string) => {
      const i = idx(name);
      return i >= 0 ? (row[i] ?? '') : '';
    };

    const { rows: catRows } = await getPool().query('SELECT id, slug FROM marketplace_categories');
    const catBySlug = new Map<string, number>();
    for (const c of catRows) catBySlug.set(String(c.slug).toLowerCase(), Number(c.id));

    let inserted = 0;
    let updated = 0;
    const errors: string[] = [];

    if (preview) {
      const seenSlugs = new Set<string>();
      const sample: { row: number; title: string; slug: string; status: string; price: number; category: string }[] = [];
      let valid = 0;
      let dataRows = 0;
      const validNumber = (v: string) => v.trim() === '' || Number.isFinite(Number(v));
      const validJson = (v: string) => {
        if (!v.trim()) return true;
        try { JSON.parse(v); return true; } catch { return false; }
      };
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row.some((c) => c.trim() !== '')) continue;
        dataRows++;
        const rowErrors: string[] = [];
        const title = get(row, 'title').trim();
        if (!title) rowErrors.push('missing title');
        const slug = slugify(get(row, 'slug') || title);
        if (!slug) rowErrors.push('could not build slug');
        else if (seenSlugs.has(slug)) rowErrors.push(`duplicate slug "${slug}" in file`);
        seenSlugs.add(slug);
        for (const numCol of ['normal_price', 'discounted_price', 'cost', 'stock', 'commission_rate', 'sort_order']) {
          if (!validNumber(get(row, numCol))) rowErrors.push(`${numCol} is not a number`);
        }
        for (const jsonCol of ['price_tiers', 'images', 'quantity_settings', 'addons', 'required_fields', 'attachments', 'links', 'delivery_config', 'type_config']) {
          if (!validJson(get(row, jsonCol))) rowErrors.push(`${jsonCol} is not valid JSON`);
        }
        const catSlug = get(row, 'category').trim().toLowerCase();
        if (catSlug && !catBySlug.has(catSlug)) rowErrors.push(`unknown category "${catSlug}" (will be saved without category)`);
        if (rowErrors.length) {
          errors.push(`Row ${i + 1}: ${rowErrors.join('; ')}`);
        } else {
          valid++;
          if (sample.length < 8) {
            const statusRaw = get(row, 'status').trim().toLowerCase();
            sample.push({
              row: i + 1,
              title,
              slug,
              status: ['draft', 'published', 'archived'].includes(statusRaw) ? statusRaw : 'draft',
              price: parseOptionalNumber(get(row, 'normal_price')) ?? 0,
              category: catSlug || '—',
            });
          }
        }
      }
      return NextResponse.json({
        preview: true,
        totalRows: dataRows,
        validRows: valid,
        invalidRows: dataRows - valid,
        warnings: errors.length,
        sample,
        errors: errors.slice(0, 20),
      });
    }

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row.some((c) => c.trim() !== '')) continue;
      const title = get(row, 'title').trim();
      if (!title) {
        errors.push(`Row ${i + 1}: missing title`);
        continue;
      }
      const slug = slugify(get(row, 'slug') || title);
      if (!slug) {
        errors.push(`Row ${i + 1}: could not build slug`);
        continue;
      }
      const catSlug = get(row, 'category').trim().toLowerCase();
      const subSlug = get(row, 'subcategory').trim().toLowerCase();
      const categoryId = catSlug ? catBySlug.get(catSlug) ?? null : null;
      const subcategoryId = subSlug ? catBySlug.get(subSlug) ?? null : null;
      let normalPrice = parseOptionalNumber(get(row, 'normal_price')) ?? 0;
      const statusRaw = get(row, 'status').trim().toLowerCase();
      const status = ['draft', 'published', 'archived'].includes(statusRaw) ? statusRaw : 'draft';
      const typeRaw = get(row, 'listing_type').trim().toLowerCase();
      const listingType = normalizeListingType(typeRaw);
      const typeConfig = cleanTypeConfig(parseJson<Record<string, unknown>>(get(row, 'type_config'), {}));
      if (listingType === 'advertising' && normalPrice <= 0) {
        const minAd = minAdTypePrice(typeConfig);
        if (minAd !== null) normalPrice = minAd;
      }
      const dmRaw = get(row, 'delivery_method').trim().toLowerCase();
      const deliveryMethod = ['link', 'file', 'external', 'manual'].includes(dmRaw) ? dmRaw : 'manual';
      const skuRaw = get(row, 'sku').trim();
      const tiers = parseJson<unknown>(get(row, 'price_tiers'), []);
      const images = parseJson<unknown>(get(row, 'images'), []);
      const qty = parseJson<Record<string, unknown>>(get(row, 'quantity_settings'), { min: 1, max: null, step: 1 });
      const addons = parseJson<unknown>(get(row, 'addons'), []);
      const requiredFields = parseJson<unknown>(get(row, 'required_fields'), []);
      const attachments = parseJson<unknown>(get(row, 'attachments'), []);
      const links = parseJson<unknown>(get(row, 'links'), []);
      const deliveryConfig = parseJson<Record<string, unknown>>(get(row, 'delivery_config'), {});
      const stock = parseOptionalNumber(get(row, 'stock'));
      const offerStart = get(row, 'offer_starts_at').trim() || null;
      const offerEnd = get(row, 'offer_ends_at').trim() || null;
      if (status === 'published') {
        const readiness = validateListingPublishReadiness({
          title,
          listing_type: listingType,
          type_config: typeConfig,
          category_id: categoryId,
          short_description: get(row, 'short_description'),
          full_description: get(row, 'full_description'),
          images: cleanListingStrings(images),
          delivery_method: deliveryMethod,
          normal_price: normalPrice,
        });
        if (readiness) {
          errors.push(`Row ${i + 1}: ${readiness}`);
          continue;
        }
      }

      try {
        const { rows: res } = await getPool().query(
          `INSERT INTO marketplace_listings
            (title, slug, sku, category_id, subcategory_id, listing_type, short_description, full_description,
             normal_price, discounted_price, cost, stock, status, featured, offer, offer_starts_at, offer_ends_at,
             commission_eligible, commission_rate, show_on_rate_card, rate_card_note, delivery_method, delivery_config,
             addons, price_tiers, images, quantity_settings, required_fields, attachments, links, instructions, sort_order, published_at, type_config)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb,
                   $24::jsonb,$25::jsonb,$26,$27::jsonb,$28::jsonb,$29::jsonb,$30::jsonb,$31,$32, CASE WHEN $13='published' THEN now() ELSE NULL END, $33::jsonb)
           ON CONFLICT (slug) DO UPDATE SET
             title=EXCLUDED.title, sku=EXCLUDED.sku, category_id=EXCLUDED.category_id, subcategory_id=EXCLUDED.subcategory_id,
             listing_type=EXCLUDED.listing_type, short_description=EXCLUDED.short_description,
             full_description=EXCLUDED.full_description, normal_price=EXCLUDED.normal_price,
             discounted_price=EXCLUDED.discounted_price, cost=EXCLUDED.cost, stock=EXCLUDED.stock,
             status=EXCLUDED.status, featured=EXCLUDED.featured, offer=EXCLUDED.offer,
             offer_starts_at=EXCLUDED.offer_starts_at, offer_ends_at=EXCLUDED.offer_ends_at,
             commission_eligible=EXCLUDED.commission_eligible, commission_rate=EXCLUDED.commission_rate,
             show_on_rate_card=EXCLUDED.show_on_rate_card, rate_card_note=EXCLUDED.rate_card_note,
             delivery_method=EXCLUDED.delivery_method, delivery_config=EXCLUDED.delivery_config,
             addons=EXCLUDED.addons, price_tiers=EXCLUDED.price_tiers, images=EXCLUDED.images,
             quantity_settings=EXCLUDED.quantity_settings, required_fields=EXCLUDED.required_fields,
             attachments=EXCLUDED.attachments, links=EXCLUDED.links,
             instructions=EXCLUDED.instructions, sort_order=EXCLUDED.sort_order,
             type_config=EXCLUDED.type_config,
             published_at=COALESCE(marketplace_listings.published_at, EXCLUDED.published_at),
             updated_at=now()
           RETURNING (xmax = 0) AS inserted`,
          [
            title, slug, skuRaw || null, categoryId, subcategoryId, listingType,
            get(row, 'short_description'), get(row, 'full_description'), normalPrice,
            parseOptionalNumber(get(row, 'discounted_price')), parseOptionalNumber(get(row, 'cost')), stock,
            status, parseBool(get(row, 'featured'), false), parseBool(get(row, 'offer'), false), offerStart, offerEnd,
            parseBool(get(row, 'commission_eligible'), true), parseOptionalNumber(get(row, 'commission_rate')),
            parseBool(get(row, 'show_on_rate_card'), true), get(row, 'rate_card_note'), deliveryMethod,
            JSON.stringify(deliveryConfig), JSON.stringify(addons), JSON.stringify(tiers), images,
            JSON.stringify(qty), JSON.stringify(requiredFields), JSON.stringify(attachments), JSON.stringify(links),
            get(row, 'instructions'), parseOptionalNumber(get(row, 'sort_order')) ?? 0,
            JSON.stringify(typeConfig),
          ]
        );
        if (res[0]?.inserted) inserted++;
        else updated++;
      } catch (e) {
        errors.push(`Row ${i + 1}: ${(e as Error).message}`);
      }
    }

    revalidatePath('/marketplace');
    revalidatePath('/rate-card');
    return NextResponse.json({ ok: true, inserted, updated, skipped: errors.length, errors: errors.slice(0, 20) });
  } catch (e) {
    console.error('marketplace import', e);
    return NextResponse.json({ error: 'Import failed' }, { status: 500 });
  }
}
