'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import { SectionHead } from '@/components/site/Cards';
import { formatMoney } from '@/lib/utils';
import type { MarketplaceListing, MarketplaceCategory } from '@/lib/types';

type FlatCategory = MarketplaceCategory & { _level: number };

export default function MarketplaceClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [featuredListings, setFeaturedListings] = useState<MarketplaceListing[]>([]);
  const [offerListings, setOfferListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const pageSize = 12;

  const [filters, setFilters] = useState({
    category: searchParams?.get('category') ?? '',
    subcategory: searchParams?.get('subcategory') ?? '',
    type: searchParams?.get('type') ?? '',
    search: searchParams?.get('search') ?? '',
    sort: searchParams?.get('sort') ?? 'newest',
    featured: searchParams?.get('featured') ?? '',
    offer: searchParams?.get('offer') ?? '',
  });

  const flatCategories = useMemo<FlatCategory[]>(() => {
    const result: FlatCategory[] = [];
    const flatten = (cats: MarketplaceCategory[], level = 0) => {
      for (const cat of cats) {
        result.push({ ...cat, _level: level });
        if (cat.children?.length) flatten(cat.children, level + 1);
      }
    };
    flatten(categories);
    return result;
  }, [categories]);

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch('/api/marketplace/categories');
        const data = await res.json();
        setCategories(data.categories ?? []);
      } catch (e) {
        console.error('Failed to fetch categories:', e);
      }
    }
    fetchCategories();
  }, []);

  useEffect(() => {
    async function fetchSpecial() {
      try {
        const [featuredRes, offerRes] = await Promise.all([
          fetch('/api/marketplace/listings?featured=true&limit=6'),
          fetch('/api/marketplace/listings?offers=true&limit=8'),
        ]);
        const [featuredData, offerData] = await Promise.all([
          featuredRes.json(),
          offerRes.json(),
        ]);
        setFeaturedListings(featuredData.listings ?? []);
        setOfferListings(offerData.listings ?? []);
      } catch (e) {
        console.error('Failed to fetch special listings:', e);
      }
    }
    fetchSpecial();
  }, []);

  const fetchListings = useCallback(
    async (pageNum: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const params = new URLSearchParams();
        params.set('page', pageNum.toString());
        params.set('pageSize', pageSize.toString());
        if (filters.category) params.set('category', filters.category);
        if (filters.subcategory) params.set('subcategory', filters.subcategory);
        if (filters.type) params.set('type', filters.type);
        if (filters.search) params.set('search', filters.search);
        if (filters.sort) params.set('sort', filters.sort);
        if (filters.featured) params.set('featured', filters.featured);
        if (filters.offer) params.set('offer', filters.offer);
        params.set('status', 'published');

        const res = await fetch(`/api/marketplace/listings?${params.toString()}`);
        const data = await res.json();
        const fetched: MarketplaceListing[] = data.listings ?? [];

        if (append) {
          setListings((prev) => [...prev, ...fetched]);
        } else {
          setListings(fetched);
        }
        setTotal(data.total ?? 0);
        setHasMore(pageNum * pageSize < (data.total ?? 0));
      } catch (e) {
        console.error('Failed to fetch listings:', e);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    setPage(1);
    fetchListings(1, false);
  }, [fetchListings]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.subcategory) params.set('subcategory', filters.subcategory);
    if (filters.type) params.set('type', filters.type);
    if (filters.search) params.set('search', filters.search);
    if (filters.sort && filters.sort !== 'newest') params.set('sort', filters.sort);
    if (filters.featured) params.set('featured', filters.featured);
    if (filters.offer) params.set('offer', filters.offer);
    const qs = params.toString();
    router.replace(qs ? `/marketplace?${qs}` : '/marketplace', { scroll: false });
  }, [filters, router]);

  const handleFilterChange = (key: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleLoadMore = () => {
    const next = page + 1;
    setPage(next);
    fetchListings(next, true);
  };

  const clearFilters = () => {
    setFilters({
      category: '',
      subcategory: '',
      type: '',
      search: '',
      sort: 'newest',
      featured: '',
      offer: '',
    });
  };

  const hasActiveFilters = Boolean(
    filters.category || filters.subcategory || filters.type || filters.search || filters.featured || filters.offer
  );

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:py-16">
      {/* Hero Section */}
      <Reveal className="mb-12">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-50 via-white to-cyan-50 ring-1 ring-amber-100 p-8 md:p-12">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-amber-200/30 blur-3xl" aria-hidden />
          <span className="absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-cyan-200/30 blur-3xl" aria-hidden />
          <SectionHead
            asPage
            className="mb-0 relative"
            title="Marketplace"
            sub="Curated digital products, courses, services & tools — built and vetted by ALITE."
          />
          <dl className="relative mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-amber-200 pt-5">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Listings</dt>
              <dd className="font-display text-2xl font-bold tabular-nums text-ink">{total || listings.length}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Categories</dt>
              <dd className="font-display text-2xl font-bold tabular-nums text-amber-600">{categories.length}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">On Offer</dt>
              <dd className="font-display text-2xl font-bold tabular-nums text-cyan-600">{offerListings.length}</dd>
            </div>
          </dl>
          <div className="relative mt-6 flex flex-wrap gap-3">
            <Link
              href="/rate-card"
              className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-ink/90"
            >
              📋 View Services Rate Card
            </Link>
            <Link
              href="/configurator"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-amber-700 ring-1 ring-amber-200 transition-colors hover:bg-amber-50"
            >
              🌐 Build a website quote
            </Link>
          </div>
        </div>
      </Reveal>

      {/* Featured Carousel */}
      {featuredListings.length > 0 && (
        <Reveal delay={0.1} className="mb-12">
          <div className="mb-6 flex items-end justify-between gap-3">
            <h2 className="font-display font-bold text-2xl md:text-3xl">Featured Picks</h2>
            <span className="text-sm text-muted">Hand-selected recommendations</span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredListings.slice(0, 6).map((listing, i) => (
              <Reveal key={listing.id} delay={i * 0.08}>
                <FeaturedListingCard listing={listing} />
              </Reveal>
            ))}
          </div>
        </Reveal>
      )}

      {/* Offers Section */}
      {offerListings.length > 0 && (
        <Reveal delay={0.15} className="mb-12">
          <div className="mb-6 flex items-end justify-between gap-3">
            <h2 className="font-display font-bold text-2xl md:text-3xl">Current Offers</h2>
            <button
              onClick={() => handleFilterChange('offer', 'true')}
              className="text-sm font-semibold text-amber-600 hover:text-amber-700 transition-colors"
            >
              View all offers →
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {offerListings.slice(0, 8).map((listing, i) => (
              <Reveal key={listing.id} delay={i * 0.08}>
                <OfferListingCard listing={listing} />
              </Reveal>
            ))}
          </div>
        </Reveal>
      )}

      {/* Categories Navigation */}
      <Reveal delay={0.2} className="mb-8">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleFilterChange('category', '')}
            className={`px-4 py-2.5 rounded-full text-sm font-semibold ring-1 transition-all ${
              !filters.category
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white ring-transparent shadow-[0_4px_12px_rgba(245,158,11,0.3)]'
                : 'bg-white ring-amber-100 text-ink-soft hover:bg-amber-50 hover:ring-amber-300'
            }`}
          >
            All Categories
          </button>
          {flatCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleFilterChange('category', cat.slug)}
              className={`px-4 py-2.5 rounded-full text-sm font-semibold ring-1 transition-all ${
                filters.category === cat.slug
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white ring-transparent shadow-[0_4px_12px_rgba(245,158,11,0.3)]'
                  : 'bg-white ring-amber-100 text-ink-soft hover:bg-amber-50 hover:ring-amber-300'
              }`}
            >
              {cat.name}
              {cat._level > 0 && <span className="ml-1 text-xs opacity-60">→</span>}
            </button>
          ))}
        </div>
      </Reveal>

      {/* Toolbar */}
      <Reveal delay={0.25} className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100 transition-colors"
            >
              Clear filters
            </button>
          )}
          <select
            value={filters.sort}
            onChange={(e) => handleFilterChange('sort', e.target.value)}
            className="px-3 py-2 rounded-lg bg-white ring-1 ring-amber-100 text-sm font-medium outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="featured">Featured First</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>

        <div className="relative">
          <input
            type="search"
            placeholder="Search products, courses, services…"
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-64 md:w-80 pl-10 pr-4 py-2 rounded-lg bg-white ring-1 ring-amber-100 text-sm outline-none focus:ring-2 focus:ring-amber-400"
          />
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </Reveal>

      {/* Listings Grid */}
      <Reveal delay={0.3}>
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <ListingSkeleton key={i} />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-16 rounded-2xl bg-white ring-1 ring-amber-100">
            <p className="text-muted text-lg">No listings found</p>
            <p className="text-sm text-muted mt-1">Try adjusting your filters or search terms</p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {listings.map((listing, i) => (
                <Reveal key={listing.id} delay={(i % 4) * 0.08}>
                  <MarketplaceListingCard listing={listing} />
                </Reveal>
              ))}
            </div>

            {hasMore && (
              <div className="mt-8 text-center">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-3 rounded-lg text-sm font-semibold bg-white ring-1 ring-amber-200 text-ink hover:bg-amber-50 transition-colors disabled:opacity-50"
                >
                  {loadingMore ? 'Loading…' : `Load more (${total - listings.length} remaining)`}
                </button>
              </div>
            )}
          </>
        )}
      </Reveal>
    </div>
  );
}

// Standard listing card
function MarketplaceListingCard({ listing }: { listing: MarketplaceListing }) {
  const effectivePrice = listing.discounted_price ?? listing.normal_price;
  const hasDiscount = listing.discounted_price != null && listing.discounted_price < listing.normal_price;
  const quote = listing.quote_required === true;
  const packageCount = Array.isArray(listing.packages) ? listing.packages.length : 0;

  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-amber-100 hover:ring-amber-300 shadow-sm hover:shadow-lg transition-all duration-300"
    >
      <div className="relative overflow-hidden aspect-[16/10] bg-amber-50">
        <img
          src={listing.images?.[0] ?? '/placeholder.svg'}
          alt={listing.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {listing.featured && (
          <span className="absolute top-3 left-3 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            Featured
          </span>
        )}
        {listing.is_on_offer && (
          <span className="absolute top-3 right-3 bg-amber-500 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            Offer
          </span>
        )}
        {listing.category_name && (
          <span className="absolute bottom-3 left-3 bg-white text-ink text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ring-1 ring-amber-100">
            {listing.category_name}
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col gap-2 flex-1">
        <h3 className="font-display font-bold text-lg leading-snug group-hover:text-amber-600 transition-colors">{listing.title}</h3>
        <p className="text-sm text-muted line-clamp-2 flex-1">
          {listing.short_description || listing.full_description?.slice(0, 120)}
        </p>
        <div className="flex items-baseline gap-2 pt-2 border-t border-amber-100">
          {quote ? (
            <span className="font-display font-bold text-lg text-amber-600">Request a quote</span>
          ) : (
            <>
              {hasDiscount && <span className="text-sm text-muted line-through">{formatMoney(listing.normal_price)}</span>}
              <span className="font-display font-bold text-xl text-amber-600">
                {packageCount > 1 ? 'From ' : ''}{formatMoney(effectivePrice)}
              </span>
            </>
          )}
          {packageCount > 0 && <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-100">{packageCount} package{packageCount === 1 ? '' : 's'}</span>}
        </div>
      </div>
    </Link>
  );
}

// Featured listing card with larger visual treatment
function FeaturedListingCard({ listing }: { listing: MarketplaceListing }) {
  const effectivePrice = listing.discounted_price ?? listing.normal_price;
  const hasDiscount = listing.discounted_price != null && listing.discounted_price < listing.normal_price;
  const quote = listing.quote_required === true;
  const packageCount = Array.isArray(listing.packages) ? listing.packages.length : 0;

  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-amber-100 hover:ring-amber-300 shadow-sm hover:shadow-lg transition-all duration-300"
    >
      <div className="relative overflow-hidden aspect-[16/10] bg-amber-50">
        <img
          src={listing.images?.[0] ?? '/placeholder.svg'}
          alt={listing.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        {listing.featured && (
          <span className="absolute top-3 left-3 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            Featured
          </span>
        )}
        {listing.is_on_offer && (
          <span className="absolute top-3 right-3 bg-amber-500 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            Offer
          </span>
        )}
        {listing.category_name && (
          <span className="absolute bottom-3 left-3 bg-white text-ink text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ring-1 ring-amber-100">
            {listing.category_name}
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col gap-2 flex-1">
        <h3 className="font-display font-bold text-lg leading-snug group-hover:text-amber-600 transition-colors">{listing.title}</h3>
        <p className="text-sm text-muted line-clamp-2 flex-1">
          {listing.short_description || listing.full_description?.slice(0, 120)}
        </p>
        <div className="flex items-baseline gap-2 pt-2 border-t border-amber-100">
          {quote ? (
            <span className="font-display font-bold text-lg text-amber-600">Request a quote</span>
          ) : (
            <>
              {hasDiscount && <span className="text-sm text-muted line-through">{formatMoney(listing.normal_price)}</span>}
              <span className="font-display font-bold text-xl text-amber-600">
                {packageCount > 1 ? 'From ' : ''}{formatMoney(effectivePrice)}
              </span>
              {listing.discounted_price != null && listing.normal_price > 0 && (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                  -{Math.round((1 - listing.discounted_price / listing.normal_price) * 100)}%
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

// Offer listing card with badge
function OfferListingCard({ listing }: { listing: MarketplaceListing }) {
  const effectivePrice = listing.discounted_price ?? listing.normal_price;
  const discountPct =
    listing.discounted_price != null && listing.normal_price > 0
      ? Math.round((1 - listing.discounted_price / listing.normal_price) * 100)
      : 0;

  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-amber-100 hover:ring-amber-300 shadow-sm hover:shadow-lg transition-all duration-300"
    >
      <div className="relative overflow-hidden aspect-[16/10] bg-amber-50">
        <img
          src={listing.images?.[0] ?? '/placeholder.svg'}
          alt={listing.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <span className="bg-amber-500 text-white text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full">
            Offer
          </span>
          {discountPct > 0 && (
            <span className="bg-emerald-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
              -{discountPct}%
            </span>
          )}
        </div>
        {listing.category_name && (
          <span className="absolute bottom-3 left-3 bg-white text-ink text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ring-1 ring-amber-100">
            {listing.category_name}
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col gap-2 flex-1">
        <h3 className="font-display font-bold text-lg leading-snug group-hover:text-amber-600 transition-colors">{listing.title}</h3>
        <p className="text-sm text-muted line-clamp-2 flex-1">
          {listing.short_description || listing.full_description?.slice(0, 120)}
        </p>
        <div className="flex items-baseline gap-2 pt-2 border-t border-amber-100">
          {listing.quote_required ? (
            <span className="font-display font-bold text-lg text-amber-600">Request a quote</span>
          ) : (
            <>
              {listing.discounted_price != null && (
                <span className="text-sm text-muted line-through">{formatMoney(listing.normal_price)}</span>
              )}
              <span className="font-display font-bold text-xl text-amber-600">
                {(Array.isArray(listing.packages) && listing.packages.length > 1) ? 'From ' : ''}{formatMoney(effectivePrice)}
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

// Skeleton loader
function ListingSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-amber-100 animate-pulse">
      <div className="aspect-[16/10] bg-amber-50" />
      <div className="p-5 space-y-3">
        <div className="h-6 bg-amber-100 rounded w-3/4" />
        <div className="h-4 bg-amber-100 rounded w-full" />
        <div className="h-4 bg-amber-100 rounded w-1/2" />
        <div className="h-8 bg-amber-100 rounded w-1/4 mt-2" />
      </div>
    </div>
  );
}