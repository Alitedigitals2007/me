import { NextRequest, NextResponse } from 'next/server';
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