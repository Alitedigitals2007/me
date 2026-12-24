import { cleanListingStrings, cleanTypeConfig, minAdTypePrice, normalizeListingType, validateListingPublishReadiness } from '@/lib/marketplace-input';
import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { parseCsv, toCsv } from '@/lib/csv';
import * as XLSX from 'xlsx';
import { revalidatePath } from 'next/cache';

export const runtime = 'nodejs';

/** Every column the importer understands, in template order. */
const ALL_HEADERS = [
  'title', 'slug', 'sku', 'category', 'subcategory', 'listing_type',
  'short_description', 'full_description',
  'normal_price', 'discounted_price', 'cost', 'stock',
  'status', 'featured', 'offer',
  'offer_starts_at', 'offer_ends_at',
  'commission_eligible', 'commission_rate',
  'show_on_rate_card', 'rate_card_note',
  'delivery_method', 'delivery_config',
  'addons', 'price_tiers', 'images',
  'quantity_settings', 'required_fields',
  'attachments', 'links', 'instructions', 'sort_order',
  'type_config',
] as const;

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
function parseJson<T>(v: string | unknown, fallback: T): T {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return fallback;
  try {
    return JSON.parse(typeof v === 'string' ? v : JSON.stringify(v)) as T;
  } catch {
    return fallback;
  }
}

/** ---------- Template (GET) ---------- */

const SAMPLE_ROW: Record<string, string> = {
  title: 'Association Website Package',
  slug: 'association-website-solutions',
  sku: 'ASSOC-WEB-001',
  category: 'website-solutions',
  subcategory: 'association-websites',
  listing_type: 'configurable_package',
  short_description: 'Full website solution for associations with domain, hosting, and optional add-ons.',
  full_description: 'Build your association website with our configurable package. Choose a domain, hosting plan, and any additional services you need. Includes setup, training, and 30 days support.',
  normal_price: '150000',
  discounted_price: '',
  cost: '50000',
  stock: '',
  status: 'published',
  featured: 'false',
  offer: 'false',
  offer_starts_at: '',
  offer_ends_at: '',
  commission_eligible: 'true',
  commission_rate: '10',
  show_on_rate_card: 'true',
  rate_card_note: '',
  delivery_method: 'manual',
  delivery_config: '{}',
  addons: '[{"id":"ssl_cert","title":"SSL Certificate","price":15000,"required":false,"commissionable":true,"description":"Secure your site with HTTPS","billing_interval":"yearly"}]',
  price_tiers: '[{"min":1,"max":null,"price":150000}]',
  images: '[]',
  quantity_settings: '{"min":1,"max":null,"step":1}',
  required_fields: '[{"key":"organization_name","label":"Organization Name","type":"text","required":true,"help_text":"The legal name of your association"}]',
  attachments: '[]',
  links: '[]',
  instructions: 'We will contact you within 24 hours to confirm your domain and hosting choices.',
  sort_order: '0',
  type_config: '{"packages":[{"name":"Standard","price":150000,"billing_interval":"one-time","features":["Custom design","Hosting setup","Email setup","30 days support"],"is_default":true,"sort_order":0,"available_domain_ids":[1,2],"available_hosting_ids":[1,2],"available_addon_ids":["ssl_cert"]}],"domain_ids":[1,2],"hosting_ids":[1,2],"allow_no_domain":true,"allow_no_hosting":true}',
};

/**
 * Build a CSV template with headers and one fully-worked sample row so admins
 * can copy the structure for their own bulk imports.
 */
function buildTemplate(): string {
  const headers = ALL_HEADERS.slice();
  const values = headers.map((h) => SAMPLE_ROW[h] ?? '');
  return toCsv([headers, values]);
}

/** ---------- File parsing ---------- */

async function readSpreadsheetFile(file: File): Promise<string[][]> {
  const name = String(file.name).toLowerCase();
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const json = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as unknown[][];
  return json.map((row) => row.map((cell) => (cell === undefined || cell === null ? '' : String(cell))));
}

async function parseUploadedFile(file: File): Promise<string[][]> {
  const name = String(file.name).toLowerCase();
  if (name.endsWith('.csv')) {
    const text = await file.text();
    return parseCsv(text);
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    return readSpreadsheetFile(file);
  }
  throw new Error('Unsupported file type. Upload a .csv, .xlsx, or .xls file.');
}

/** ---------- Template (GET) ---------- */

export async function GET() {
  try {
    return new NextResponse(buildTemplate(), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="marketplace-listings-template.csv"',
      },
    });
  } catch (e) {
    console.error('marketplace template', e);
    return NextResponse.json({ error: 'Template failed' }, { status: 500 });
  }
}

/** ---------- Import (POST) ---------- */

export async function POST(request: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await ensureMarketplaceSchema();
    let preview = false;
    let rows: string[][] = [];

    const ct = request.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      preview = form.get('preview') === '1' || form.get('preview') === 'true';
      if (!file || typeof file === 'string') return NextResponse.json({ error: 'File required' }, { status: 400 });
      rows = await parseUploadedFile(file);
    } else {
      const body = await request.json();
      preview = !!body.preview;
      const csvText = String(body.csv || '');
      if (!csvText.trim()) return NextResponse.json({ error: 'CSV is empty' }, { status: 400 });
      rows = parseCsv(csvText);
    }

    if (rows.length < 2) {
      return NextResponse.json({ error: 'File must have a header row and at least one data row' }, { status: 400 });
    }

    const headers = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
    const idx = (name: string) => headers.indexOf(name);
    const get = (row: string[], name: string) => {
      const i = idx(name);
      return i >= 0 && i < row.length ? String(row[i] ?? '') : '';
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
        if (!row.some((c) => String(c ?? '').trim() !== '')) continue;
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
      if (!row.some((c) => String(c ?? '').trim() !== '')) continue;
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
      const typeConfig = cleanTypeConfig(parseJson(get(row, 'type_config'), {}));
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
