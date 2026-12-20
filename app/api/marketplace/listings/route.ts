import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';
import { getListings, getListing, getFeaturedListings, getOfferListings, getCategories } from '@/lib/marketplace';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const featured = searchParams.get('featured');
    const offers = searchParams.get('offers');
    const categories = searchParams.get('categories');

    // Single listing by slug
    if (slug) {
      const listing = await getListing(slug);
      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
      return NextResponse.json({ listing });
    }

    // Featured listings
    if (featured === 'true') {
      const limit = parseInt(searchParams.get('limit') ?? '8', 10);
      const listings = await getFeaturedListings(limit);
      return NextResponse.json({ listings });
    }

    // Offer listings
    if (offers === 'true') {
      const limit = parseInt(searchParams.get('limit') ?? '12', 10);
      const listings = await getOfferListings(limit);
      return NextResponse.json({ listings });
    }

    // Categories tree
    if (categories === 'true') {
      const includeInactive = searchParams.get('include_inactive') === 'true';
      const cats = await getCategories(includeInactive);
      return NextResponse.json({ categories: cats });
    }

    // Filtered listings with pagination
    const page = parseInt(searchParams.get('page') ?? '1', 10);
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') ?? '20', 10), 100);
    const categorySlug = searchParams.get('category') ?? undefined;
    const subcategorySlug = searchParams.get('subcategory') ?? undefined;
    const listingType = searchParams.get('type') ?? undefined;
    const featuredFilter = searchParams.get('featured') === 'true' ? true : searchParams.get('featured') === 'false' ? false : undefined;
    const offerFilter = searchParams.get('offer') === 'true' ? true : searchParams.get('offer') === 'false' ? false : undefined;
    const status = searchParams.get('status') ?? 'published';
    const search = searchParams.get('search') ?? undefined;
    const sortBy = searchParams.get('sort') as 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'featured' | undefined;

    const result = await getListings({
      categorySlug,
      subcategorySlug,
      listingType,
      featured: featuredFilter,
      offer: offerFilter,
      status,
      search,
      page,
      pageSize,
      sortBy,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Marketplace listings API error:', error);
    return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export async function POST(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const body = await request.json();

    const title = String(body.title ?? '').trim();
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    const slug = String(body.slug || slugify(title)).trim();
    if (!slug) return NextResponse.json({ error: 'Slug is required' }, { status: 400 });

    const normalPrice = Number(body.normal_price);
    if (!Number.isFinite(normalPrice) || normalPrice < 0) {
      return NextResponse.json({ error: 'Enter a valid price' }, { status: 400 });
    }
    const discounted =
      body.discounted_price === null || body.discounted_price === undefined || body.discounted_price === ''
        ? null
        : Number(body.discounted_price);
    const cost = body.cost === null || body.cost === undefined || body.cost === '' ? null : Number(body.cost);
    const stock = body.stock === null || body.stock === undefined || body.stock === '' ? null : Math.floor(Number(body.stock));
    const status = ['draft', 'published', 'archived'].includes(body.status) ? body.status : 'draft';

    const tiers = Array.isArray(body.price_tiers)
      ? body.price_tiers
          .map((t: { min?: unknown; max?: unknown; price?: unknown }) => ({
            min: Number(t.min),
            max: t.max === null || t.max === undefined || t.max === '' ? null : Number(t.max),
            price: Number(t.price),
          }))
          .filter((t: { min: number; price: number }) => Number.isFinite(t.min) && t.min > 0 && Number.isFinite(t.price) && t.price >= 0)
      : [];

    const { rows } = await getPool().query(
      `INSERT INTO marketplace_listings
        (title, slug, category_id, subcategory_id, short_description, full_description, images,
         listing_type, normal_price, discounted_price, cost, quantity_settings, stock, addons,
         required_fields, instructions, delivery_method, delivery_config, featured, offer,
         offer_starts_at, offer_ends_at, commission_eligible, commission_rate, status, sort_order,
         sku, price_tiers, show_on_rate_card, rate_card_note, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12::jsonb,$13,$14::jsonb,$15::jsonb,$16,$17,$18::jsonb,
               $19,$20,$21,$22,$23,$24,$25,$26,$27,$28::jsonb,$29,$30, CASE WHEN $25='published' THEN now() ELSE NULL END)
       RETURNING *`,
      [
        title,
        slug,
        body.category_id ? Number(body.category_id) : null,
        body.subcategory_id ? Number(body.subcategory_id) : null,
        String(body.short_description ?? ''),
        String(body.full_description ?? ''),
        JSON.stringify(Array.isArray(body.images) ? body.images : []),
        ['digital','service','physical','course','advertising','package','other'].includes(body.listing_type) ? body.listing_type : 'digital',
        normalPrice,
        discounted,
        cost,
        JSON.stringify(body.quantity_settings ?? { min: 1, max: null, step: 1 }),
        stock,
        JSON.stringify(Array.isArray(body.addons) ? body.addons : []),
        JSON.stringify(Array.isArray(body.required_fields) ? body.required_fields : []),
        String(body.instructions ?? ''),
        ['link', 'file', 'external', 'manual'].includes(body.delivery_method) ? body.delivery_method : 'manual',
        JSON.stringify(body.delivery_config ?? {}),
        !!body.featured,
        !!body.offer,
        body.offer_starts_at || null,
        body.offer_ends_at || null,
        body.commission_eligible !== false,
        body.commission_rate === null || body.commission_rate === undefined || body.commission_rate === '' ? null : Number(body.commission_rate),
        status,
        Number(body.sort_order) || 0,
        body.sku ? String(body.sku).trim() : null,
        JSON.stringify(tiers),
        body.show_on_rate_card !== false,
        String(body.rate_card_note ?? ''),
      ]
    );

    revalidatePath('/marketplace');
    revalidatePath('/rate-card');
    return NextResponse.json({ listing: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('Create listing error:', error);
    if (error instanceof Error && error.message.includes('duplicate key')) {
      return NextResponse.json({ error: 'Slug or SKU already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create listing' }, { status: 500 });
  }
}
