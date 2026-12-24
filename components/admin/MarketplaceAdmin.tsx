'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/utils';
import { Badge } from '@/components/app/UiKit';
import type { DomainHostingItem, ListingTypeConfig } from '@/lib/types';
import { minAdTypePrice, normalizeListingType, type CanonicalListingType } from '@/lib/marketplace-input';
import ProductSetupWizard from './ProductSetupWizard';
import DomainHostingManager from './DomainHostingManager';
import {
  AddonBuilder,
  AddonDraft,
  addonDraftsFromListing,
  addonsPayload,
  inputCls,
  labelCls,
  LISTING_TYPE_CARDS,
  PackageBuilder,
  PackageDraft,
  packageDraftsFromListing,
  packagePayload,
  QuestionBuilder,
  QuestionDraft,
  questionDraftsFromListing,
  questionsPayload,
  TypeSpecificFields,
} from './ListingBuilderParts';

export interface AdminListing {
  id: number;
  title: string;
  slug: string;
  sku: string | null;
  category_id: number | null;
  subcategory_id: number | null;
  short_description: string;
  full_description: string;
  images: string[];
  listing_type: string;
  normal_price: number;
  discounted_price: number | null;
  cost: number | null;
  quantity_settings: Record<string, unknown>;
  stock: number | null;
  addons: unknown[];
  required_fields: unknown[];
  attachments?: { name: string; url: string; size?: number; type?: string }[];
  links?: { label: string; url: string }[];
  instructions: string;
  delivery_method: string;
  delivery_config: Record<string, unknown>;
  featured: boolean;
  offer: boolean;
  offer_starts_at: string | null;
  offer_ends_at: string | null;
  commission_eligible: boolean;
  commission_rate: number | null;
  status: string;
  sort_order: number;
  price_tiers: { min: number; max: number | null; price: number }[];
  show_on_rate_card: boolean;
  rate_card_note: string;
  negotiation_enabled: boolean;
  packages?: unknown[];
  type_config?: Record<string, unknown>;
  quote_required?: boolean;
  coupon_eligible?: boolean;
  billing_interval?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent_id: number | null;
  commission_rate: number | null;
  is_active: boolean;
  sort_order: number;
}

export interface AdminOrder {
  id: number;
  tracking_id: string;
  customer_email: string;
  customer_name: string | null;
  items: {
    title?: string;
    listing_title?: string;
    component_type?: string;
    component_name?: string | null;
    package_name?: string | null;
    billing_interval?: string;
    description?: string | null;
    quantity?: number;
    unit_price?: number;
    price?: number;
    total_price?: number;
    line_total?: number;
    commission_rate?: number | null;
    commission_amount?: number;
    commission_eligible?: boolean;
    custom_data?: Record<string, unknown>;
  }[];
  customer_data?: Record<string, unknown>;
  total: number;
  payment_status: string;
  processing_status: string;
  expected_completion_date: string | null;
  internal_notes: string | null;
  created_at: string;
  affiliate_code?: string;
  coupon_code?: string | null;
  question?: string;
}

const PROCESSING_STATUSES = ['received', 'confirmed', 'processing', 'awaiting_info', 'on_hold', 'completed', 'cancelled', 'refunded'];
export const TYPE_OPTIONS = LISTING_TYPE_CARDS.map((t) => ({ value: t.value, label: t.label }));
const DELIVERY_OPTIONS = ['manual', 'link', 'file', 'external'];
const STATUS_OPTIONS = ['draft', 'published', 'archived'];

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' | 'accent' {
  if (status === 'published' || status === 'completed') return 'success';
  if (status === 'draft' || status === 'pending' || status === 'processing') return 'warning';
  if (status === 'archived' || status === 'failed' || status === 'cancelled') return 'danger';
  return 'neutral';
}

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function MarketplaceAdmin({
  listings,
  categories,
  orders,
  inventory = [],
  initialEditId = null,
  initialNewCategoryId = null,
}: {
  listings: AdminListing[];
  categories: AdminCategory[];
  orders: AdminOrder[];
  inventory?: DomainHostingItem[];
  initialEditId?: number | null;
  initialNewCategoryId?: number | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'listings' | 'categories' | 'domains' | 'orders' | 'tools'>('listings');
  const [editing, setEditing] = useState<AdminListing | 'new' | null>(() => {
    if (initialEditId) return listings.find((l) => l.id === initialEditId) ?? null;
    if (initialNewCategoryId !== null) return 'new';
    return null;
  });
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState('publish');
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(t);
  }, [message]);

  const roots = categories.filter((c) => !c.parent_id);
  const catName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? '—';

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    let rows = listings.filter((l) => {
      if (q && !(`${l.title} ${l.slug} ${l.sku ?? ''} ${l.short_description}`.toLowerCase().includes(q))) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (categoryFilter !== 'all') {
        const cid = Number(categoryFilter);
        if (l.category_id !== cid && l.subcategory_id !== cid) return false;
      }
      if (typeFilter !== 'all' && l.listing_type !== typeFilter) return false;
      if (flagFilter === 'featured' && !l.featured) return false;
      if (flagFilter === 'offer' && !l.offer) return false;
      if (flagFilter === 'rate_card' && !l.show_on_rate_card) return false;
      if (flagFilter === 'commission_excluded' && l.commission_eligible) return false;
      if (flagFilter === 'tiered' && l.price_tiers.length === 0) return false;
      if (flagFilter === 'untiered' && l.price_tiers.length > 0) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => {
      switch (sortBy) {
        case 'title': return a.title.localeCompare(b.title);
        case 'price_asc': return a.normal_price - b.normal_price;
        case 'price_desc': return b.normal_price - a.normal_price;
        case 'status': return a.status.localeCompare(b.status) || a.title.localeCompare(b.title);
        case 'sort_order': return a.sort_order - b.sort_order || a.title.localeCompare(b.title);
        case 'id': return b.id - a.id;
        default: {
          const ta = a.created_at ? new Date(a.created_at).getTime() : a.id;
          const tb = b.created_at ? new Date(b.created_at).getTime() : b.id;
          return tb - ta;
        }
      }
    });
    return rows;
  }, [listings, searchQ, statusFilter, categoryFilter, typeFilter, flagFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pageIds = pageRows.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  const resetPage = () => setPage(1);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const runBulk = async (action: string, ids: number[]) => {
    if (!ids.length) { setMessage({ type: 'error', text: 'Select at least one listing first.' }); return; }
    if (action === 'delete' && !confirm(`Delete ${ids.length} listing${ids.length === 1 ? '' : 's'}? Coupons, negotiations and delivery links for ${ids.length === 1 ? 'it' : 'them'} will also be removed; existing orders keep their item snapshots. This cannot be undone.`)) return;
    if (action === 'archive' && !confirm(`Archive ${ids.length} listing${ids.length === 1 ? '' : 's'}? They will be hidden from the marketplace.`)) return;
    setBulkBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/marketplace/listings/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk action failed');
      const labels: Record<string, string> = {
        publish: 'published', unpublish: 'moved to draft', archive: 'archived', delete: 'deleted',
        duplicate: 'duplicated', feature: 'featured', unfeature: 'unfeatured',
        show_rate_card: 'shown on rate card', hide_rate_card: 'hidden from rate card', clear_offers: 'offer cleared',
      };
      const skipped: string[] = Array.isArray(data.skipped) ? data.skipped : [];
      setMessage({
        type: skipped.length ? 'error' : 'success',
        text: `${data.affected} listing${data.affected === 1 ? '' : 's'} ${labels[action] || action}.${skipped.length ? ` Skipped: ${skipped.join('; ')}` : ''}`,
      });
      setSelected(new Set());
      router.refresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Bulk action failed' });
    } finally {
      setBulkBusy(false);
    }
  };

  const deleteListing = async (l: AdminListing) => {
    await runBulk('delete', [l.id]);
  };

  const hasFilters = !!(searchQ || statusFilter !== 'all' || categoryFilter !== 'all' || typeFilter !== 'all' || flagFilter !== 'all' || sortBy !== 'newest');
  const clearFilters = () => {
    setSearchQ(''); setStatusFilter('all'); setCategoryFilter('all'); setTypeFilter('all'); setFlagFilter('all'); setSortBy('newest'); resetPage();
  };

  return (
    <div className="space-y-5">
      {message && (
        <div role="status" className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl p-3.5 text-sm font-medium shadow-lift ring-1 ${message.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>
          <div className="flex items-start gap-3">
            <span className="flex-1">{message.text}</span>
            <button onClick={() => setMessage(null)} aria-label="Dismiss" className="text-xs font-bold opacity-60 hover:opacity-100">✕</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {([
          ['listings', `Listings (${listings.length})`],
          ['categories', `Categories (${categories.length})`],
          ['domains', `Domains & Hosting (${inventory.length})`],
          ['orders', `Orders (${orders.length})`],
          ['tools', 'Import / Export'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => { setTab(key); }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${tab === key ? 'bg-accent text-white' : 'bg-card ring-1 ring-line text-ink-soft hover:ring-accent/50'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'listings' && (
        <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg">Marketplace listings</h2>
            <button
              onClick={() => { setEditing('new'); }}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent/90"
            >
              + New listing
            </button>
          </div>

          {editing && (editing === 'new' ? (
            <ProductSetupWizard
              key={`new-${initialNewCategoryId ?? ''}`}
              categories={categories}
              inventory={inventory}
              onCancel={() => setEditing(null)}
              onSaved={(msg) => { setEditing(null); setMessage({ type: 'success', text: msg }); router.refresh(); }}
            />
          ) : (
            <ListingEditor
              key={editing.id}
              listing={editing}
              categories={categories}
              inventory={inventory}
              defaultCategoryId={null}
              onCancel={() => setEditing(null)}
              onSaved={(msg) => { setEditing(null); setMessage({ type: 'success', text: msg }); router.refresh(); }}
            />
          ))}

          <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <input
              value={searchQ}
              onChange={(e) => { setSearchQ(e.target.value); resetPage(); }}
              placeholder="Search title, SKU, slug…"
              className={`${inputCls} lg:col-span-2`}
            />
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }} className={inputCls} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); resetPage(); }} className={inputCls} aria-label="Filter by category">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.name}` : c.name}</option>)}
            </select>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); resetPage(); }} className={inputCls} aria-label="Filter by type">
              <option value="all">All types</option>
              {TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select value={flagFilter} onChange={(e) => { setFlagFilter(e.target.value); resetPage(); }} className={inputCls} aria-label="Filter by flag">
              <option value="all">Any flag</option>
              <option value="featured">Featured</option>
              <option value="offer">On offer</option>
              <option value="rate_card">On rate card</option>
              <option value="commission_excluded">Commission excluded</option>
              <option value="tiered">Tiered pricing</option>
              <option value="untiered">Non-tiered pricing</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); resetPage(); }} className="rounded-lg bg-paper ring-1 ring-line px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-accent" aria-label="Sort listings">
                <option value="newest">Newest first</option>
                <option value="title">Title A–Z</option>
                <option value="price_asc">Price low → high</option>
                <option value="price_desc">Price high → low</option>
                <option value="status">Status</option>
                <option value="sort_order">Sort order</option>
                <option value="id">ID descending</option>
              </select>
              <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); resetPage(); }} className="rounded-lg bg-paper ring-1 ring-line px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-accent" aria-label="Rows per page">
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              {hasFilters && <button onClick={clearFilters} className="text-xs font-bold text-accent hover:underline">Clear filters</button>}
              <span className="text-xs text-muted">{selected.size} selected</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)} className="rounded-lg bg-paper ring-1 ring-line px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-accent" aria-label="Bulk action">
                <option value="publish">Publish</option>
                <option value="unpublish">Move to draft</option>
                <option value="archive">Archive</option>
                <option value="duplicate">Duplicate</option>
                <option value="feature">Mark featured</option>
                <option value="unfeature">Remove featured</option>
                <option value="show_rate_card">Show on rate card</option>
                <option value="hide_rate_card">Hide from rate card</option>
                <option value="clear_offers">Clear offer flag</option>
                <option value="delete">Delete</option>
              </select>
              <button
                onClick={() => runBulk(bulkAction, Array.from(selected))}
                disabled={bulkBusy || selected.size === 0}
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
              >
                {bulkBusy ? 'Working…' : `Apply to ${selected.size || 'selected'}`}
              </button>
              {selected.size > 0 && (
                <button onClick={() => setSelected(new Set())} className="text-xs font-semibold text-muted hover:text-ink">Clear</button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="py-2 pr-2 w-8">
                    <input type="checkbox" checked={allPageSelected} onChange={togglePage} aria-label="Select visible page" className="accent-accent" />
                  </th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Price</th>
                  <th className="py-2 pr-3">Commission</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((l) => (
                  <tr key={l.id} className={`border-t border-line ${selected.has(l.id) ? 'bg-accent/[0.04]' : ''}`}>
                    <td className="py-2.5 pr-2 align-top">
                      <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggleSelect(l.id)} aria-label={`Select ${l.title}`} className="accent-accent" />
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold">{l.title}</p>
                      <p className="text-xs text-muted font-mono">{l.sku ? `${l.sku} · ` : ''}{l.slug}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {l.featured && <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold text-accent">Featured</span>}
                        {l.offer && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">Offer</span>}
                        {l.show_on_rate_card && <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[10px] font-bold text-cyan-800">Rate card</span>}
                        {l.price_tiers.length > 0 && <span className="rounded bg-paper px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-line">{l.price_tiers.length} tiers</span>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-muted">{catName(l.category_id)}{l.category_id && l.subcategory_id ? ' / ' + catName(l.subcategory_id) : ''}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">{formatMoney(l.discounted_price ?? l.normal_price)}{l.discounted_price != null && l.discounted_price !== l.normal_price && <span className="block text-[10px] font-normal text-muted line-through">{formatMoney(l.normal_price)}</span>}</td>
                    <td className="py-2.5 pr-3 text-xs">
                      {l.commission_eligible ? (l.commission_rate !== null ? `${l.commission_rate}%` : 'Default') : 'Excluded'}
                    </td>
                    <td className="py-2.5 pr-3"><Badge tone={statusTone(l.status)}>{l.status}</Badge></td>
                    <td className="py-2.5 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1.5">
                        <button onClick={() => setEditing(l)} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Edit</button>
                        <button onClick={() => runBulk('duplicate', [l.id])} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Duplicate</button>
                        {l.status === 'published' ? (
                          <button onClick={() => runBulk('unpublish', [l.id])} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Unpublish</button>
                        ) : (
                          <button onClick={() => runBulk('publish', [l.id])} className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100">Publish</button>
                        )}
                        {l.status !== 'archived' && (
                          <button onClick={() => runBulk('archive', [l.id])} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Archive</button>
                        )}
                        <button onClick={() => deleteListing(l)} className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!pageRows.length && <tr><td colSpan={7} className="py-8 text-center text-muted">{listings.length ? 'No listings match these filters.' : 'No listings yet. Create one or import a CSV.'}</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
            <span>
              Showing {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} filtered · {listings.length} total
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="rounded-lg bg-paper px-3 py-1.5 font-bold ring-1 ring-line disabled:opacity-40">← Prev</button>
              <span className="font-semibold text-ink">Page {safePage} of {totalPages}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="rounded-lg bg-paper px-3 py-1.5 font-bold ring-1 ring-line disabled:opacity-40">Next →</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'categories' && <CategoryManager categories={categories} onMessage={setMessage} />}

      {tab === 'domains' && <DomainHostingManager items={inventory} onMessage={setMessage} />}

      {tab === 'orders' && <OrdersManager orders={orders} onMessage={setMessage} />}

      {tab === 'tools' && <ToolsPanel onMessage={setMessage} />}
    </div>
  );
}

/* ---------------------------- Listing editor ---------------------------- */

type StoredFile = { name: string; url: string; size?: number; type?: string };
type LinkRow = { label: string; url: string };

function ListingEditor({
  listing,
  categories,
  inventory = [],
  defaultCategoryId = null,
  onCancel,
  onSaved,
}: {
  listing: AdminListing | null;
  categories: AdminCategory[];
  inventory?: DomainHostingItem[];
  defaultCategoryId?: number | null;
  onCancel: () => void;
  onSaved: (msg: string) => void;
}) {
  const initialConfig = listing?.delivery_config ?? {};
  const [title, setTitle] = useState(listing?.title ?? '');
  const [slug, setSlug] = useState(listing?.slug ?? '');
  const [sku, setSku] = useState(listing?.sku ?? '');
  const [listingType, setListingType] = useState<CanonicalListingType>(() => normalizeListingType(listing?.listing_type, 'simple_product'));
  const [status, setStatus] = useState(listing?.status ?? 'draft');
  const [categoryId, setCategoryId] = useState(listing?.category_id ? String(listing.category_id) : defaultCategoryId ? String(defaultCategoryId) : '');
  const [subcategoryId, setSubcategoryId] = useState(listing?.subcategory_id ? String(listing.subcategory_id) : '');
  const [shortDesc, setShortDesc] = useState(listing?.short_description ?? '');
  const [fullDesc, setFullDesc] = useState(listing?.full_description ?? '');
  const [normalPrice, setNormalPrice] = useState(listing ? String(listing.normal_price) : '');
  const [discountedPrice, setDiscountedPrice] = useState(listing?.discounted_price != null ? String(listing.discounted_price) : '');
  const [cost, setCost] = useState(listing?.cost != null ? String(listing.cost) : '');
  const [stock, setStock] = useState(listing?.stock != null ? String(listing.stock) : '');
  const [sortOrder, setSortOrder] = useState(listing ? String(listing.sort_order) : '0');
  const [commissionEligible, setCommissionEligible] = useState(listing?.commission_eligible ?? true);
  const [commissionRate, setCommissionRate] = useState(listing?.commission_rate != null ? String(listing.commission_rate) : '');
  const [showOnRateCard, setShowOnRateCard] = useState(listing?.show_on_rate_card ?? true);
  const [rateCardNote, setRateCardNote] = useState(listing?.rate_card_note ?? '');
  const [featured, setFeatured] = useState(listing?.featured ?? false);
  const [offer, setOffer] = useState(listing?.offer ?? false);
  const [offerStart, setOfferStart] = useState(toLocalInput(listing?.offer_starts_at ?? null));
  const [offerEnd, setOfferEnd] = useState(toLocalInput(listing?.offer_ends_at ?? null));
  const [negotiationEnabled, setNegotiationEnabled] = useState(listing?.negotiation_enabled ?? false);
  const [deliveryMethod, setDeliveryMethod] = useState(listing?.delivery_method ?? 'manual');
  const [instructions, setInstructions] = useState(listing?.instructions ?? '');
  const [deliveryLink, setDeliveryLink] = useState(typeof initialConfig.link === 'string' ? initialConfig.link : '');
  const [deliveryFiles, setDeliveryFiles] = useState<StoredFile[]>(
    Array.isArray(initialConfig.files) ? (initialConfig.files as StoredFile[]) : []
  );
  const [expiryDays, setExpiryDays] = useState(initialConfig.expiry_days != null ? String(initialConfig.expiry_days) : '');
  const [maxDownloads, setMaxDownloads] = useState(initialConfig.max_downloads != null ? String(initialConfig.max_downloads) : '');
  const [extraConfig] = useState<Record<string, unknown>>(() => {
    const copy: Record<string, unknown> = { ...initialConfig };
    delete copy.link;
    delete copy.files;
    delete copy.expiry_days;
    delete copy.max_downloads;
    delete copy.instructions;
    return copy;
  });

  const [images, setImages] = useState<string[]>(listing?.images ?? []);
  const [imageUrl, setImageUrl] = useState('');
  const [attachments, setAttachments] = useState<StoredFile[]>(listing?.attachments ?? []);
  const [links, setLinks] = useState<LinkRow[]>(listing?.links ?? []);
  const [addons, setAddons] = useState<AddonDraft[]>(() => addonDraftsFromListing(listing?.addons ?? []));
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => questionDraftsFromListing(listing?.required_fields ?? []));
  const [packages, setPackages] = useState<PackageDraft[]>(() => packageDraftsFromListing(listing?.packages ?? []));
  const [typeConfig, setTypeConfig] = useState<ListingTypeConfig>(() =>
    (listing?.type_config && typeof listing.type_config === 'object' ? listing.type_config : {}) as ListingTypeConfig
  );
  const [quoteRequired, setQuoteRequired] = useState(listing?.quote_required ?? false);
  const [couponEligible, setCouponEligible] = useState(listing?.coupon_eligible ?? true);
  const [tiers, setTiers] = useState<{ min: string; max: string; price: string }[]>(
    (listing?.price_tiers ?? []).map((t) => ({ min: String(t.min), max: t.max != null ? String(t.max) : '', price: String(t.price) }))
  );

  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const deliveryInputRef = useRef<HTMLInputElement>(null);

  const roots = categories.filter((c) => !c.parent_id);
  const subcats = categories.filter((c) => c.parent_id === Number(categoryId));
  const adMinPrice = listingType === 'advertising' ? minAdTypePrice(typeConfig) : null;

  async function uploadMany(fileList: FileList | null, folder: string): Promise<StoredFile[]> {
    const files = Array.from(fileList ?? []);
    if (!files.length) return [];
    const out: StoredFile[] = [];
    for (const file of files) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Upload failed: ${file.name}`);
      out.push({ name: file.name, url: String(data.url), size: file.size, type: file.type });
    }
    return out;
  }

  async function handleUpload(kind: 'image' | 'attachment' | 'delivery', fileList: FileList | null) {
    if (!fileList || !fileList.length) return;
    setError(null);
    setUploading(kind);
    try {
      const uploaded = await uploadMany(fileList, kind === 'delivery' ? 'deliveries' : 'marketplace');
      if (kind === 'image') setImages((prev) => [...prev, ...uploaded.map((f) => f.url)]);
      else if (kind === 'attachment') setAttachments((prev) => [...prev, ...uploaded]);
      else setDeliveryFiles((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(null);
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const pkgPayload = packagePayload(packages);
    if (listingType === 'configurable_package' && pkgPayload.length === 0) {
      setError('Add at least one package for a configurable package.');
      return;
    }
    if (listingType === 'advertising') {
      const adTypes = Array.isArray(typeConfig.ad_types) ? typeConfig.ad_types : [];
      const named = adTypes.filter((t) => t && String(t.name ?? '').trim());
      if (!named.length) {
        setError('Add at least one advertising type.');
        return;
      }
      if (!named.some((t) => Array.isArray(t.durations) && t.durations.length > 0)) {
        setError('Add at least one duration price for your advertising types.');
        return;
      }
    }
    const defaultPkg = pkgPayload.find((p) => p.is_default) ?? pkgPayload[0];
    const computedBasePrice =
      listingType === 'advertising'
        ? adMinPrice ?? 0
        : pkgPayload.length
          ? Number(defaultPkg?.price) || 0
          : quoteRequired ? 0 : Number(normalPrice);
    if (!Number.isFinite(computedBasePrice) || computedBasePrice < 0) {
      setError('Enter a valid base price.');
      return;
    }
    const basePrice = computedBasePrice;
    const parsedTiers = tiers
      .filter((t) => t.min !== '' && t.price !== '')
      .map((t) => ({ min: Number(t.min), max: t.max === '' ? null : Number(t.max), price: Number(t.price) }))
      .filter((t) => Number.isFinite(t.min) && t.min > 0 && Number.isFinite(t.price) && t.price >= 0);
    const questionPayload = questionsPayload(questions);

    setBusy(true);
    try {
      const deliveryConfig: Record<string, unknown> = {
        ...extraConfig,
        ...(deliveryLink.trim() ? { link: deliveryLink.trim() } : {}),
        ...(deliveryFiles.length ? { files: deliveryFiles } : {}),
        ...(expiryDays !== '' && Number.isFinite(Number(expiryDays)) ? { expiry_days: Number(expiryDays) } : {}),
        ...(maxDownloads !== '' && Number.isFinite(Number(maxDownloads)) ? { max_downloads: Number(maxDownloads) } : {}),
      };
      const payload: Record<string, unknown> = {
        title: title.trim(),
        slug: slug.trim() || slugify(title),
        sku: sku.trim() || null,
        listing_type: listingType,
        status,
        category_id: categoryId ? Number(categoryId) : null,
        subcategory_id: subcategoryId ? Number(subcategoryId) : null,
        short_description: shortDesc,
        full_description: fullDesc,
        normal_price: basePrice,
        discounted_price: discountedPrice === '' ? null : Number(discountedPrice),
        cost: cost === '' ? null : Number(cost),
        stock: stock === '' ? null : Math.floor(Number(stock)),
        sort_order: Number(sortOrder) || 0,
        commission_eligible: commissionEligible,
        commission_rate: commissionRate === '' ? null : Number(commissionRate),
        show_on_rate_card: showOnRateCard,
        rate_card_note: rateCardNote,
        featured,
        offer,
        negotiation_enabled: negotiationEnabled,
        offer_starts_at: offerStart ? new Date(offerStart).toISOString() : null,
        offer_ends_at: offerEnd ? new Date(offerEnd).toISOString() : null,
        delivery_method: deliveryMethod,
        delivery_config: deliveryConfig,
        instructions,
        images,
        attachments,
        links: links
          .map((l) => ({ label: l.label.trim() || l.url.trim(), url: l.url.trim() }))
          .filter((l) => /^(https?:\/\/|\/)/.test(l.url)),
        addons: addonsPayload(addons),
        required_fields: questionPayload,
        packages: pkgPayload,
        type_config: typeConfig,
        quote_required: quoteRequired,
        coupon_eligible: couponEligible,
        price_tiers: parsedTiers,
      };
      const res = await fetch(listing ? `/api/marketplace/listings/${listing.id}` : '/api/marketplace/listings', {
        method: listing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      onSaved(listing ? `Listing "${title}" updated.` : `Listing "${title}" created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const summaryCls = 'cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-muted';
  const subCard = 'rounded-xl bg-card ring-1 ring-line p-4 space-y-3';
  const tinyBtn = 'rounded-lg bg-card px-3 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50';
  const removeBtn = 'rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200';

  return (
    <form onSubmit={submit} className="rounded-2xl bg-paper ring-1 ring-accent/30 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold">{listing ? `Edit: ${listing.title}` : 'New listing'}</h3>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-muted hover:text-ink">Close</button>
      </div>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Basics <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">title, category, description</span></summary>
        <div className="mt-4 space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Slug (auto from title if empty)</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(title) || 'my-listing'} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>SKU</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <select value={listingType} onChange={(e) => setListingType(normalizeListingType(e.target.value, 'simple_product'))} className={inputCls}>
                {TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubcategoryId(''); }} className={inputCls}>
                <option value="">— None —</option>
                {roots.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Subcategory</label>
              <select value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} className={inputCls} disabled={!categoryId}>
                <option value="">— None —</option>
                {subcats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Sort order</label>
              <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Short description</label>
              <textarea rows={2} value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Full description</label>
              <textarea rows={2} value={fullDesc} onChange={(e) => setFullDesc(e.target.value)} className={inputCls} />
            </div>
          </div>
        </div>
      </details>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Pricing &amp; inventory <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">base price, quantity tiers, stock</span></summary>
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {listingType === 'advertising' ? (
              <div>
                <label className={labelCls}>Display price (₦)</label>
                <div className={`${inputCls} bg-paper/60`}>
                  {adMinPrice != null ? formatMoney(adMinPrice) : 'Set duration prices'}
                </div>
              </div>
            ) : (
              <div>
                <label className={labelCls}>Base price (₦) {listingType !== 'configurable_package' && packages.length === 0 && !quoteRequired ? '*' : ''}</label>
                <input type="number" step="0.01" min="0" value={normalPrice} onChange={(e) => setNormalPrice(e.target.value)} required={listingType !== 'configurable_package' && packages.length === 0 && !quoteRequired} disabled={listingType === 'configurable_package' && packages.length > 0} className={inputCls} />
              </div>
            )}
            <div>
              <label className={labelCls}>Discounted price (₦)</label>
              <input type="number" step="0.01" min="0" value={discountedPrice} onChange={(e) => setDiscountedPrice(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Cost (internal)</label>
              <input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Stock (empty = unlimited)</label>
              <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={quoteRequired} onChange={(e) => setQuoteRequired(e.target.checked)} className="accent-accent" />
              Quote required (enquiry only)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={couponEligible} onChange={(e) => setCouponEligible(e.target.checked)} className="accent-accent" />
              Coupon / offer eligible
            </label>
          </div>
          <div className="rounded-xl bg-paper ring-1 ring-line p-3 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Price tiers (quantity discounts / per-unit pricing)</p>
              <button type="button" onClick={() => setTiers((t) => [...t, { min: '', max: '', price: '' }])} className={tinyBtn}>+ Add tier</button>
            </div>
            {tiers.length === 0 && <p className="text-xs text-muted">No tiers — the base / discounted price applies to every quantity.</p>}
            {tiers.map((t, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                <div>
                  <label className={labelCls}>Min qty</label>
                  <input type="number" min="1" value={t.min} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, min: e.target.value } : x))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Max qty (blank = ∞)</label>
                  <input type="number" min="1" value={t.max} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, max: e.target.value } : x))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Unit price (₦)</label>
                  <input type="number" min="0" step="0.01" value={t.price} onChange={(e) => setTiers((arr) => arr.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} className={inputCls} />
                </div>
                <button type="button" onClick={() => setTiers((arr) => arr.filter((_, j) => j !== i))} className={removeBtn}>Remove</button>
              </div>
            ))}
          </div>
        </div>
      </details>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Media, links &amp; attachments <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">real uploads and URLs</span></summary>
        <div className="mt-4 grid lg:grid-cols-3 gap-3">
          <div className={subCard}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Images</p>
              <button type="button" disabled={uploading !== null} onClick={() => imageInputRef.current?.click()} className={tinyBtn}>
                {uploading === 'image' ? 'Uploading…' : '+ Upload images'}
              </button>
              <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const files = e.target.files; void handleUpload('image', files).then(() => { if (imageInputRef.current) imageInputRef.current.value = ''; }); }} />
            </div>
            {images.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {images.map((url, i) => (
                  <div key={`${url}-${i}`} className="relative group overflow-hidden rounded-lg ring-1 ring-line bg-paper">
                    <img src={url} alt="" className="h-16 w-full object-cover" />
                    <button type="button" onClick={() => setImages((arr) => arr.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-[10px] font-bold text-white opacity-90 hover:bg-red-600" aria-label="Remove image">✕</button>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-muted">No images yet.</p>}
            <div className="flex gap-2">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="or paste image URL" className={inputCls} />
              <button type="button" onClick={() => { const v = imageUrl.trim(); if (v) { setImages((arr) => [...arr, v]); setImageUrl(''); } }} className={tinyBtn}>Add</button>
            </div>
          </div>

          <div className={subCard}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">External links</p>
              <button type="button" onClick={() => setLinks((arr) => [...arr, { label: '', url: '' }])} className={tinyBtn}>+ Add link</button>
            </div>
            {links.length === 0 && <p className="text-xs text-muted">No links yet. Add a label and URL (e.g. live preview, documentation, demo).</p>}
            {links.map((l, i) => (
              <div key={i} className="space-y-1.5 rounded-lg bg-paper p-2 ring-1 ring-line">
                <input value={l.label} onChange={(e) => setLinks((arr) => arr.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} placeholder="Link label" className={inputCls} />
                <div className="flex gap-2">
                  <input value={l.url} onChange={(e) => setLinks((arr) => arr.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} placeholder="https://…" className={inputCls} />
                  <button type="button" onClick={() => setLinks((arr) => arr.filter((_, j) => j !== i))} className={removeBtn}>✕</button>
                </div>
              </div>
            ))}
          </div>

          <div className={subCard}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">File attachments</p>
              <button type="button" disabled={uploading !== null} onClick={() => attachmentInputRef.current?.click()} className={tinyBtn}>
                {uploading === 'attachment' ? 'Uploading…' : '+ Upload files'}
              </button>
              <input ref={attachmentInputRef} type="file" multiple className="hidden" onChange={(e) => { const files = e.target.files; void handleUpload('attachment', files).then(() => { if (attachmentInputRef.current) attachmentInputRef.current.value = ''; }); }} />
            </div>
            {attachments.length === 0 && <p className="text-xs text-muted">No attachments yet. Upload PDFs, ZIPs, docs, etc.</p>}
            <ul className="space-y-1.5">
              {attachments.map((f, i) => (
                <li key={`${f.url}-${i}`} className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-2 text-xs ring-1 ring-line">
                  <a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-accent hover:underline">{f.name}</a>
                  <button type="button" onClick={() => setAttachments((arr) => arr.filter((_, j) => j !== i))} className="font-bold text-red-600">✕</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Packages &amp; type configuration <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">{packages.length} package(s) · {LISTING_TYPE_CARDS.find((t) => t.value === listingType)?.label}</span></summary>
        <div className="mt-4 space-y-4">
          <div className="rounded-xl bg-paper ring-1 ring-line p-3 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Type-specific details</p>
            <TypeSpecificFields listingType={listingType} value={typeConfig} onChange={setTypeConfig} inventory={inventory} />
          </div>
          <div className="rounded-xl bg-paper ring-1 ring-line p-3">
            <PackageBuilder
              packages={packages}
              onChange={setPackages}
              inventory={inventory}
              addons={addons}
              required={listingType === 'configurable_package'}
              title="Packages"
              hint="Packages a customer chooses from on the product page. The default package is used for display pricing."
            />
          </div>
        </div>
      </details>

      <details className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Add-ons <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">{addons.length} configured</span></summary>
        <div className="mt-4">
          <AddonBuilder addons={addons} onChange={setAddons} />
        </div>
      </details>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Custom questions <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">{questions.length} saved with each order</span></summary>
        <div className="mt-4">
          <QuestionBuilder
            questions={questions}
            onChange={setQuestions}
            fileQuestionKeys={questions.filter((q) => q.type === 'file').map((q) => q.key || slugify(q.label).replace(/-/g, '_'))}
          />
        </div>
      </details>

      <details open className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Delivery <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">method, files, link &amp; instructions</span></summary>
        <div className="mt-4 space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Delivery method</label>
              <select value={deliveryMethod} onChange={(e) => setDeliveryMethod(e.target.value)} className={inputCls}>
                {DELIVERY_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Access link (optional)</label>
              <input value={deliveryLink} onChange={(e) => setDeliveryLink(e.target.value)} placeholder="https://…" className={inputCls} />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className={labelCls}>Delivery files</label>
                <button type="button" disabled={uploading !== null} onClick={() => deliveryInputRef.current?.click()} className={`${tinyBtn} w-full py-2.5`}>
                  {uploading === 'delivery' ? 'Uploading…' : '+ Upload delivery files'}
                </button>
              </div>
              <input ref={deliveryInputRef} type="file" multiple className="hidden" onChange={(e) => { const files = e.target.files; void handleUpload('delivery', files).then(() => { if (deliveryInputRef.current) deliveryInputRef.current.value = ''; }); }} />
            </div>
          </div>
          {deliveryFiles.length > 0 && (
            <ul className="space-y-1.5">
              {deliveryFiles.map((f, i) => (
                <li key={`${f.url}-${i}`} className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-2 text-xs ring-1 ring-line">
                  <a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-accent hover:underline">{f.name}</a>
                  <button type="button" onClick={() => setDeliveryFiles((arr) => arr.filter((_, j) => j !== i))} className="font-bold text-red-600">✕</button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Access expiry (days, optional)</label>
              <input type="number" min="1" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Max downloads (optional)</label>
              <input type="number" min="1" value={maxDownloads} onChange={(e) => setMaxDownloads(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Instructions (shown after purchase and on order tracking)</label>
            <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={inputCls} />
          </div>
        </div>
      </details>

      <details className="rounded-xl bg-card/60 ring-1 ring-line p-4">
        <summary className={summaryCls}>Affiliate &amp; merchandising <span className="text-[10px] font-semibold normal-case tracking-normal text-muted">commission, offers, rate card</span></summary>
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <div className={subCard}>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Affiliate commission</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={commissionEligible} onChange={(e) => setCommissionEligible(e.target.checked)} className="accent-accent" />
              Eligible for affiliate commission
            </label>
            <div>
              <label className={labelCls}>Commission rate % override (blank = category / default)</label>
              <input type="number" step="0.01" min="0" max="100" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} disabled={!commissionEligible} className={inputCls} />
            </div>
            <p className="text-[11px] text-muted">Hosting &amp; domain listings should stay non-commissionable (0%).</p>
          </div>
          <div className={subCard}>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Merchandising</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-accent" /> Featured</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} className="accent-accent" /> Offer</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showOnRateCard} onChange={(e) => setShowOnRateCard(e.target.checked)} className="accent-accent" /> Show on rate card</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={negotiationEnabled} onChange={(e) => setNegotiationEnabled(e.target.checked)} className="accent-accent" /> Let buyers propose a price (optional — admin may create a coupon)</label>
            </div>
            {negotiationEnabled && (
              <p className="text-[11px] text-muted">
                Buyers can send a price proposal and follow up on WhatsApp 09154681851. Proposals never change checkout price on their own — create a coupon from the proposal under Negotiations if you want to offer a discount.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Offer starts</label>
                <input type="datetime-local" value={offerStart} onChange={(e) => setOfferStart(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Offer ends</label>
                <input type="datetime-local" value={offerEnd} onChange={(e) => setOfferEnd(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Rate card note</label>
              <input value={rateCardNote} onChange={(e) => setRateCardNote(e.target.value)} placeholder="e.g. per page, per month…" className={inputCls} />
            </div>
          </div>
        </div>
      </details>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg bg-card px-4 py-2 text-sm font-semibold ring-1 ring-line">Cancel</button>
        <button type="submit" disabled={busy || uploading !== null} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
          {busy ? 'Saving…' : listing ? 'Save changes' : 'Create listing'}
        </button>
      </div>
    </form>
  );
}

/* ---------------------------- Categories ---------------------------- */

function CategoryManager({
  categories,
  onMessage,
}: {
  categories: AdminCategory[];
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [commission, setCommission] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [busy, setBusy] = useState(false);

  const roots = categories.filter((c) => !c.parent_id);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch('/api/marketplace/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || slugify(name),
          parent_id: parentId ? Number(parentId) : null,
          commission_rate: commission === '' ? null : Number(commission),
          sort_order: Number(sortOrder) || 0,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      setName(''); setSlug(''); setParentId(''); setCommission(''); setSortOrder('0');
      onMessage({ type: 'success', text: 'Category created.' });
      router.refresh();
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Create failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={create} className="rounded-2xl bg-card ring-1 ring-line p-5">
        <h2 className="font-display font-bold text-lg mb-3">New category / subcategory</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className={labelCls}>Name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Slug</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(name)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Parent</label>
            <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={inputCls}>
              <option value="">— Top-level —</option>
              {roots.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Commission % override</label>
            <input type="number" step="0.01" min="0" max="100" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="Default" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Sort order</label>
            <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="submit" disabled={busy} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
            {busy ? 'Creating…' : 'Add category'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-card ring-1 ring-line divide-y divide-line">
        {categories.map((c) => (
          <CategoryRow key={c.id} category={c} roots={roots} onMessage={onMessage} />
        ))}
        {!categories.length && <p className="p-8 text-center text-muted">No categories yet.</p>}
      </div>
    </div>
  );
}

function CategoryRow({
  category,
  roots,
  onMessage,
}: {
  category: AdminCategory;
  roots: AdminCategory[];
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(category.name);
  const [slug, setSlug] = useState(category.slug);
  const [commission, setCommission] = useState(category.commission_rate != null ? String(category.commission_rate) : '');
  const [sortOrder, setSortOrder] = useState(String(category.sort_order ?? 0));
  const [active, setActive] = useState(category.is_active);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/marketplace/categories/${category.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug,
          commission_rate: commission === '' ? null : Number(commission),
          sort_order: Number(sortOrder) || 0,
          is_active: active,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      onMessage({ type: 'success', text: `Category "${name}" saved.` });
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete category "${category.name}"?`)) return;
    onMessage(null);
    try {
      const res = await fetch(`/api/marketplace/categories/${category.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      onMessage({ type: 'success', text: `Category "${category.name}" deleted.` });
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Delete failed' });
    }
  };

  return (
    <div className={`p-4 grid grid-cols-2 lg:grid-cols-[1.4fr_1.2fr_1fr_0.7fr_0.9fr_auto] gap-2 items-end ${category.parent_id ? 'bg-paper/40' : ''}`}>
      <div>
        <label className={labelCls}>{category.parent_id ? 'Subcategory' : 'Category'}{category.parent_id ? ` under ${roots.find((r) => r.id === category.parent_id)?.name ?? ''}` : ''}</label>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Slug</label>
        <input value={slug} onChange={(e) => setSlug(e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Commission % (blank = default)</label>
        <input type="number" step="0.01" min="0" max="100" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="Default" className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Sort</label>
        <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={inputCls} />
      </div>
      <label className="flex items-center gap-2 text-sm pb-2">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-accent" /> Active
      </label>
      <div className="flex gap-1.5">
        <button onClick={save} disabled={busy} className="rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? '…' : 'Save'}</button>
        <button onClick={remove} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200">Delete</button>
      </div>
    </div>
  );
}

/* ---------------------------- Orders ---------------------------- */

function OrdersManager({
  orders,
  onMessage,
}: {
  orders: AdminOrder[];
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [processingFilter, setProcessingFilter] = useState('all');
  const [sort, setSort] = useState<'date-desc' | 'date-asc' | 'total-desc' | 'total-asc'>('date-desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const q = filter.toLowerCase();
  const matched = orders.filter((o) => {
    if (paymentFilter !== 'all' && o.payment_status !== paymentFilter) return false;
    if (processingFilter !== 'all' && o.processing_status !== processingFilter) return false;
    if (!filter) return true;
    return o.tracking_id.toLowerCase().includes(q) || o.customer_email.toLowerCase().includes(q) || (o.customer_name ?? '').toLowerCase().includes(q);
  });

  const sorted = [...matched].sort((a, b) => {
    if (sort === 'date-asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (sort === 'date-desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sort === 'total-asc') return a.total - b.total;
    return b.total - a.total;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const start = (page - 1) * pageSize;
  const visible = sorted.slice(start, start + pageSize);
  if (page > totalPages && totalPages > 0) setPage(1);

  const toggleRow = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => {
    if (visible.every((o) => selected.includes(o.id))) setSelected((s) => s.filter((x) => !visible.some((o) => o.id === x)));
    else setSelected((s) => [...new Set([...s, ...visible.map((o) => o.id)])]);
  };

  const deleteOrder = async (id: number) => {
    const order = orders.find((o) => o.id === id);
    const label = order?.tracking_id ?? `#${id}`;
    const paidWarning = order?.payment_status === 'completed' ? ' This order is marked paid — deleting it does NOT issue a refund.' : '';
    if (!confirm(`Delete order ${label}? Inventory items will be restocked.${paidWarning} This cannot be undone.`)) return false;
    setBulkBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/marketplace/orders/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      onMessage({ type: 'success', text: `Order ${label} deleted.` });
      setSelected((s) => s.filter((x) => x !== id));
      if (openId === id) setOpenId(null);
      router.refresh();
      return true;
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Delete failed' });
      return false;
    } finally {
      setBulkBusy(false);
    }
  };

  const deleteSelected = async () => {
    if (!selected.length) return;
    const hasPaid = orders.some((o) => selected.includes(o.id) && o.payment_status === 'completed');
    if (!confirm(`Delete ${selected.length} selected order${selected.length === 1 ? '' : 's'}? Inventory items will be restocked.${hasPaid ? ' Paid orders will NOT be refunded.' : ''} This cannot be undone.`)) return;
    setBulkBusy(true);
    onMessage(null);
    const failures: string[] = [];
    let done = 0;
    try {
      for (const id of selected) {
        const order = orders.find((o) => o.id === id);
        const label = order?.tracking_id ?? `#${id}`;
        try {
          const res = await fetch(`/api/marketplace/orders/${id}`, { method: 'DELETE' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'Delete failed');
          done++;
        } catch {
          failures.push(label);
        }
      }
      if (failures.length) onMessage({ type: 'error', text: `Deleted ${done}, failed: ${failures.slice(0, 5).join(', ')}${failures.length > 5 ? '…' : ''}` });
      else onMessage({ type: 'success', text: `Deleted ${done} order${done === 1 ? '' : 's'}.` });
      setSelected([]);
      router.refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const applyBulk = async () => {
    if (!bulkStatus || !selected.length) return;
    if (!confirm(`Set processing status to "${bulkStatus.replace(/_/g, ' ')}" on ${selected.length} order${selected.length === 1 ? '' : 's'}?`)) return;
    setBulkBusy(true);
    onMessage(null);
    const failures: string[] = [];
    let done = 0;
    try {
      for (const id of selected) {
        const order = orders.find((o) => o.id === id);
        if (!order || order.processing_status === bulkStatus) continue;
        try {
          const res = await fetch(`/api/marketplace/orders/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ processing_status: bulkStatus }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Update failed');
          done++;
        } catch {
          failures.push(order.tracking_id);
        }
      }
      if (failures.length) onMessage({ type: 'error', text: `Updated ${done}, failed: ${failures.slice(0, 5).join(', ')}${failures.length > 5 ? '…' : ''}` });
      else onMessage({ type: 'success', text: `Updated ${done} order${done === 1 ? '' : 's'} to ${bulkStatus.replace(/_/g, ' ')}.` });
      setSelected([]);
      router.refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display font-bold text-lg">Orders</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} placeholder="Search tracking ID, email or name…" className={`${inputCls} max-w-xs`} />
          <select value={paymentFilter} onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }} className={inputCls}>
            <option value="all">Any payment</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <select value={processingFilter} onChange={(e) => { setProcessingFilter(e.target.value); setPage(1); }} className={inputCls}>
            <option value="all">Any processing</option>
            {PROCESSING_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={inputCls}>
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="total-desc">Total high→low</option>
            <option value="total-asc">Total low→high</option>
          </select>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className={inputCls}>
            <option value="25">25/page</option>
            <option value="50">50/page</option>
            <option value="100">100/page</option>
          </select>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-paper p-3 ring-1 ring-line">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">{selected.length} selected</p>
          <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className={`${inputCls} max-w-xs`}>
            <option value="">Bulk set processing status…</option>
            {PROCESSING_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
          <button onClick={applyBulk} disabled={bulkBusy || !bulkStatus} className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
            {bulkBusy ? 'Applying…' : 'Apply to selected'}
          </button>
          <button onClick={deleteSelected} disabled={bulkBusy} className="rounded-lg bg-red-50 px-4 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50">
            {bulkBusy ? 'Working…' : 'Delete selected'}
          </button>
          <button onClick={() => setSelected([])} className="rounded-lg bg-paper px-3 py-2 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Clear</button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="py-2 pr-3">
                <input type="checkbox" checked={visible.length > 0 && visible.every((o) => selected.includes(o.id))} onChange={toggleAll} className="accent-accent" aria-label="Select all orders on this page" />
              </th>
              <th className="py-2 pr-3">Tracking</th>
              <th className="py-2 pr-3">Customer</th>
              <th className="py-2 pr-3">Items</th>
              <th className="py-2 pr-3 text-right">Total</th>
              <th className="py-2 pr-3">Payment</th>
              <th className="py-2 pr-3">Processing</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {visible.map((o) => (
              <OrderRows
                key={o.id}
                order={o}
                open={openId === o.id}
                onToggle={() => setOpenId(openId === o.id ? null : o.id)}
                onMessage={onMessage}
                selected={selected.includes(o.id)}
                onSelect={() => toggleRow(o.id)}
                deleting={bulkBusy}
                onDelete={() => deleteOrder(o.id)}
              />
            ))}
            {!visible.length && <tr><td colSpan={8} className="py-8 text-center text-muted">No orders found.</td></tr>}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <p className="text-muted">{sorted.length} order{sorted.length === 1 ? '' : 's'} · page {page} of {totalPages}</p>
          <div className="flex gap-1">
            <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="rounded-lg bg-paper px-3 py-1.5 font-bold ring-1 ring-line disabled:opacity-40">‹ Prev</button>
            <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="rounded-lg bg-paper px-3 py-1.5 font-bold ring-1 ring-line disabled:opacity-40">Next ›</button>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderRows({
  order,
  open,
  onToggle,
  onMessage,
  selected = false,
  onSelect,
  deleting = false,
  onDelete,
}: {
  order: AdminOrder;
  open: boolean;
  onToggle: () => void;
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
  selected?: boolean;
  onSelect?: () => void;
  deleting?: boolean;
  onDelete?: () => Promise<boolean> | boolean | void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(order.processing_status);
  const [expected, setExpected] = useState(order.expected_completion_date ? new Date(order.expected_completion_date).toISOString().slice(0, 10) : '');
  const [notes, setNotes] = useState(order.internal_notes ?? '');
  const [question, setQuestion] = useState(order.question ?? '');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refundAmount, setRefundAmount] = useState(String(order.total));
  const [refundReason, setRefundReason] = useState('');
  const [refundRestock, setRefundRestock] = useState(true);
  const [refundBusy, setRefundBusy] = useState(false);

  const refund = async () => {
    if (!confirm(`Refund ${formatMoney(Number(refundAmount) || 0)} for order ${order.tracking_id}? Commissions on this order will be reversed.`)) return;
    setRefundBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/admin/marketplace/orders/${order.id}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: Number(refundAmount), reason: refundReason, restock: refundRestock }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Refund failed');
      onMessage({ type: 'success', text: `Refund of ${formatMoney(data.amount)} recorded for ${order.tracking_id}.` });
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Refund failed' });
    } finally {
      setRefundBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/marketplace/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          processing_status: status,
          expected_completion_date: expected || null,
          internal_notes: notes,
          event_title: eventTitle.trim() || undefined,
          event_description: eventDesc.trim() || undefined,
          customer_visible: visible,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setEventTitle('');
      setEventDesc('');
      onMessage({ type: 'success', text: `Order ${order.tracking_id} updated.` });
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Update failed' });
    } finally {
      setBusy(false);
    }
  };

  const items = Array.isArray(order.items) ? order.items : [];
  const displayValue = (v: unknown): string => {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    try { return JSON.stringify(v); } catch { return String(v); }
  };
  const customerEntries = Object.entries(order.customer_data ?? {}).filter(([, v]) => displayValue(v).trim());
  const itemEntries = items
    .map((it, idx) => ({
      idx,
      title: `${it.quantity ?? 1}× ${it.component_name || it.title || it.listing_title || 'Item'}${it.package_name ? ` · ${it.package_name}` : ''}${it.billing_interval && it.billing_interval !== 'one-time' ? ` · ${it.billing_interval}` : ''}`,
      meta: `${formatMoney(Number(it.total_price ?? it.line_total ?? ((it.unit_price ?? it.price ?? 0) * (it.quantity ?? 1))) || 0)}${typeof it.commission_rate === 'number' && it.commission_rate > 0 ? ` · commission ${it.commission_rate}% (${formatMoney(Number(it.commission_amount) || 0)})` : ''}${it.commission_eligible === false ? ' · non-commissionable' : ''}`,
      entries: Object.entries(it.custom_data ?? {}).filter(([, v]) => displayValue(v).trim()),
    }))
    .filter((it) => it.entries.length > 0);

  return (
    <>
      <tr className="border-t border-line align-top">
        <td className="py-2.5 pr-2">
          <input type="checkbox" checked={selected} onChange={onSelect} onClick={(e) => e.stopPropagation()} className="accent-accent" aria-label={`Select order ${order.tracking_id}`} />
        </td>
        <td className="py-2.5 pr-3">
          <p className="font-mono text-xs font-semibold">{order.tracking_id}</p>
          <p className="text-xs text-muted">{new Date(order.created_at).toLocaleDateString()}</p>
          {order.affiliate_code && <p className="text-[10px] text-accent font-bold">ref: {order.affiliate_code}</p>}
        </td>
        <td className="py-2.5 pr-3">
          <p className="font-medium">{order.customer_name || '—'}</p>
          <p className="text-xs text-muted">{order.customer_email}</p>
        </td>
        <td className="py-2.5 pr-3 max-w-[280px]">
          {items.map((it, i) => (
            <p key={i} className="text-xs truncate">
              {it.quantity ?? 1}× {it.component_name || it.title || it.listing_title || 'Item'}
              {it.component_type && it.component_type !== 'item' && it.component_type !== 'package' ? ` (${it.component_type})` : ''}
              {it.package_name ? ` · ${it.package_name}` : ''}
            </p>
          ))}
        </td>
        <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">{formatMoney(order.total)}</td>
        <td className="py-2.5 pr-3"><Badge tone={statusTone(order.payment_status)}>{order.payment_status}</Badge></td>
        <td className="py-2.5 pr-3"><Badge tone={statusTone(order.processing_status)}>{order.processing_status.replace('_', ' ')}</Badge></td>
        <td className="py-2.5 text-right whitespace-nowrap">
          <div className="inline-flex flex-wrap justify-end gap-1.5">
            <button onClick={onToggle} className="rounded-lg bg-paper px-3 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50">{open ? 'Close' : 'Manage'}</button>
            {onDelete && (
              <button
                onClick={() => void onDelete()}
                disabled={deleting}
                className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-40"
              >
                Delete
              </button>
            )}
          </div>
        </td>
      </tr>
      {open && (
        <tr className="bg-paper/50">
          <td colSpan={8} className="px-4 py-4 border-t border-line">
            {(customerEntries.length > 0 || itemEntries.length > 0) && (
              <div className="mb-4 rounded-xl bg-card p-4 ring-1 ring-line space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Customer answers &amp; requirements</p>
                {customerEntries.length > 0 && (
                  <div className="space-y-1 text-sm">
                    {customerEntries.map(([k, v]) => (
                      <p key={k} className="break-words"><span className="font-semibold text-ink">{k.replace(/_/g, ' ')}:</span> <span className="text-muted whitespace-pre-wrap">{displayValue(v)}</span></p>
                    ))}
                  </div>
                )}
                {itemEntries.map((it) => (
                  <div key={it.idx} className="rounded-lg bg-paper p-3 ring-1 ring-line">
                    <p className="text-xs font-bold text-ink mb-0.5">{it.title}</p>
                    <p className="text-[11px] text-muted mb-1.5">{it.meta}</p>
                    <div className="space-y-1 text-sm">
                      {it.entries.map(([k, v]) => {
                        const text = displayValue(v);
                        const isLink = /^(https?:\/\/|\/api\/image\/)/.test(text);
                        return (
                          <p key={k} className="break-words">
                            <span className="font-semibold text-ink">{k.replace(/_/g, ' ')}:</span>{' '}
                            {isLink ? (
                              <a href={text} target="_blank" rel="noopener noreferrer" className="text-accent underline break-all">{text}</a>
                            ) : (
                              <span className="text-muted whitespace-pre-wrap">{text}</span>
                            )}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Processing status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                    {PROCESSING_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Expected completion date</label>
                  <input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Internal notes (not shown to customer)</label>
                <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Optional timeline update</p>
                <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event title (e.g. Files sent to client)" className={inputCls} />
                <textarea rows={2} value={eventDesc} onChange={(e) => setEventDesc(e.target.value)} placeholder="Description (optional)" className={inputCls} />
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="accent-accent" /> Visible to customer
                </label>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button onClick={save} disabled={busy} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
                {busy ? 'Saving…' : 'Save order update'}
              </button>
            </div>
            {order.payment_status === 'completed' && (
              <div className="mt-4 rounded-xl bg-card ring-1 ring-red-200 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-red-700">Refund this order</p>
                <div className="grid sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className={labelCls}>Refund amount (₦)</label>
                    <input type="number" min="0.01" max={order.total} step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Reason</label>
                    <input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="e.g. Customer request" className={inputCls} />
                  </div>
                  <label className="flex items-center gap-2 text-xs pb-2">
                    <input type="checkbox" checked={refundRestock} onChange={(e) => setRefundRestock(e.target.checked)} className="accent-accent" /> Restock inventory items
                  </label>
                </div>
                <p className="text-xs text-muted">
                  {order.payment_status === 'completed'
                    ? 'If Paystack is configured the refund is sent via Paystack; otherwise it is recorded as a manual refund. Affiliate commissions are reversed automatically.'
                    : ''}
                </p>
                <button onClick={refund} disabled={refundBusy} className="rounded-lg bg-red-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50 hover:bg-red-700">
                  {refundBusy ? 'Processing refund…' : 'Process refund'}
                </button>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

/* ---------------------------- Tools ---------------------------- */

function ToolsPanel({ onMessage }: { onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{
    fileName: string;
    totalRows: number;
    validRows: number;
    invalidRows: number;
    warnings: number;
    sample: { row: number; title: string; slug: string; status: string; price: number; category: string }[];
    errors: string[];
  } | null>(null);

  const runPreview = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { onMessage({ type: 'error', text: 'Choose a CSV file first.' }); return; }
    setBusy(true);
    onMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('preview', '1');
      const res = await fetch('/api/admin/marketplace/import', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Preview failed');
      setPreview({
        fileName: file.name,
        totalRows: data.totalRows ?? 0,
        validRows: data.validRows ?? 0,
        invalidRows: data.invalidRows ?? 0,
        warnings: data.warnings ?? 0,
        sample: Array.isArray(data.sample) ? data.sample : [],
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Preview failed' });
    } finally {
      setBusy(false);
    }
  };

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { onMessage({ type: 'error', text: 'Choose a CSV file first.' }); return; }
    setBusy(true);
    onMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/marketplace/import', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      const errs = Array.isArray(data.errors) && data.errors.length ? ` Issues: ${data.errors.join('; ')}` : '';
      onMessage({
        type: data.skipped ? 'error' : 'success',
        text: `Import complete: ${data.inserted} inserted, ${data.updated} updated, ${data.skipped} skipped.${errs}`,
      });
      setPreview(null);
      if (fileRef.current) fileRef.current.value = '';
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Import failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-5">
      <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
        <h2 className="font-display font-bold text-lg">Export listings</h2>
        <p className="text-sm text-muted">Download all marketplace listings as a CSV file (includes price tiers, add-ons, delivery config, commission and rate-card flags).</p>
        <a href="/api/admin/marketplace/export" className="inline-block rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white hover:bg-accent/90">
          Download all listings (export)
        </a>
      </div>
      <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
        <h2 className="font-display font-bold text-lg">Import listings</h2>
        <p className="text-sm text-muted">Upload a CSV, XLSX, or XLS file with the same columns as the export. Existing listings are matched by slug and updated; new slugs are created. Preview validates the file before anything is saved.</p>
        <div className="flex items-start gap-3 mb-3">
          <div>
            <a href="/api/admin/marketplace/import" className="inline-block rounded-lg bg-paper px-5 py-2 text-sm font-bold ring-1 ring-line text-ink hover:bg-accent/5">
              📄 Download CSV template
            </a>
            <p className="text-[11px] text-muted mt-1">Template includes every column (packages, tiers, domains, custom questions). Image column is optional — add URLs later.</p>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="block text-sm"
          onChange={() => setPreview(null)}
        />
        <div className="flex flex-wrap gap-2">
          <button onClick={runPreview} disabled={busy} className="rounded-lg bg-paper px-4 py-2 text-sm font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50">
            {busy ? 'Checking…' : 'Preview'}
          </button>
          <button onClick={upload} disabled={busy || !preview || preview.validRows === 0} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-40">
            {busy ? 'Importing…' : preview ? `Import ${preview.validRows} valid row${preview.validRows === 1 ? '' : 's'}` : 'Import CSV'}
          </button>
        </div>

        {preview && (
          <div className="rounded-xl bg-paper ring-1 ring-line p-4 space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">Preview: {preview.fileName}</p>
              <button onClick={() => setPreview(null)} className="text-xs font-bold text-muted hover:text-ink">Dismiss</button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-card p-2 ring-1 ring-line"><p className="text-lg font-bold">{preview.totalRows}</p><p className="text-[11px] text-muted uppercase tracking-wide">Data rows</p></div>
              <div className="rounded-lg bg-card p-2 ring-1 ring-line"><p className="text-lg font-bold text-emerald-700">{preview.validRows}</p><p className="text-[11px] text-muted uppercase tracking-wide">Valid</p></div>
              <div className="rounded-lg bg-card p-2 ring-1 ring-line"><p className="text-lg font-bold text-red-600">{preview.invalidRows}</p><p className="text-[11px] text-muted uppercase tracking-wide">Invalid</p></div>
            </div>
            {preview.sample.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-left text-[10px] uppercase tracking-wider text-muted">
                    <tr><th className="py-1 pr-2">Row</th><th className="py-1 pr-2">Title</th><th className="py-1 pr-2">Slug</th><th className="py-1 pr-2">Category</th><th className="py-1 pr-2 text-right">Price</th><th className="py-1">Status</th></tr>
                  </thead>
                  <tbody>
                    {preview.sample.map((s) => (
                      <tr key={s.row} className="border-t border-line">
                        <td className="py-1 pr-2 text-muted">{s.row}</td>
                        <td className="py-1 pr-2 font-medium">{s.title}</td>
                        <td className="py-1 pr-2 font-mono text-[11px]">{s.slug}</td>
                        <td className="py-1 pr-2">{s.category}</td>
                        <td className="py-1 pr-2 text-right">{formatMoney(s.price)}</td>
                        <td className="py-1 capitalize">{s.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.validRows > preview.sample.length && <p className="text-[11px] text-muted mt-1">Showing first {preview.sample.length} of {preview.validRows} valid rows.</p>}
              </div>
            )}
            {preview.warnings > 0 && (
              <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200 text-xs text-amber-900 space-y-1">
                <p className="font-bold">{preview.warnings} warning{preview.warnings === 1 ? '' : 's'} — invalid rows will be skipped during import:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {preview.errors.slice(0, 8).map((err, i) => <li key={i}>{err}</li>)}
                </ul>
                {preview.warnings > 8 && <p className="text-[11px]">…and {preview.warnings - 8} more.</p>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}