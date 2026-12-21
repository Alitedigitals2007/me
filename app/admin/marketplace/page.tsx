import { PageHeader, Panel, StatCard } from '@/components/app/UiKit';
import MarketplaceAdmin, {
  type AdminCategory,
  type AdminListing,
  type AdminOrder,
} from '@/components/admin/MarketplaceAdmin';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { listDomainHosting } from '@/lib/domain-hosting';
import { formatMoney } from '@/lib/utils';

export const metadata = { title: 'Marketplace · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminMarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string; category?: string }>;
}) {
  await ensureMarketplaceSchema();
  const sp = await searchParams;
  const initialEditId = sp.edit && /^\d+$/.test(sp.edit) ? Number(sp.edit) : null;
  const initialNewCategoryId = sp.new && sp.category && /^\d+$/.test(sp.category) ? Number(sp.category) : null;

  const [listingRes, catRes, orderRes, inventory] = await Promise.all([
    getPool().query('SELECT * FROM marketplace_listings ORDER BY created_at DESC'),
    getPool().query('SELECT * FROM marketplace_categories ORDER BY sort_order ASC, name ASC'),
    getPool().query('SELECT * FROM marketplace_orders ORDER BY created_at DESC LIMIT 300'),
    listDomainHosting({ includeInactive: true }).catch(() => []),
  ]);

  const categories: AdminCategory[] = catRes.rows.map((c) => ({
    id: Number(c.id),
    name: String(c.name),
    slug: String(c.slug),
    description: String(c.description ?? ''),
    parent_id: c.parent_id ? Number(c.parent_id) : null,
    commission_rate: c.commission_rate != null ? Number(c.commission_rate) : null,
    is_active: c.is_active !== false,
    sort_order: Number(c.sort_order) || 0,
  }));

  const listings: AdminListing[] = listingRes.rows.map((l) => ({
    id: Number(l.id),
    title: String(l.title ?? ''),
    slug: String(l.slug ?? ''),
    sku: l.sku ?? null,
    category_id: l.category_id ? Number(l.category_id) : null,
    subcategory_id: l.subcategory_id ? Number(l.subcategory_id) : null,
    short_description: String(l.short_description ?? ''),
    full_description: String(l.full_description ?? ''),
    images: Array.isArray(l.images) ? l.images.map(String) : [],
    listing_type: String(l.listing_type ?? 'digital'),
    normal_price: Number(l.normal_price) || 0,
    discounted_price: l.discounted_price != null ? Number(l.discounted_price) : null,
    cost: l.cost != null ? Number(l.cost) : null,
    quantity_settings: l.quantity_settings && typeof l.quantity_settings === 'object' ? l.quantity_settings : { min: 1, max: null, step: 1 },
    stock: l.stock != null ? Number(l.stock) : null,
    addons: Array.isArray(l.addons) ? l.addons : [],
    required_fields: Array.isArray(l.required_fields) ? l.required_fields : [],
    attachments: Array.isArray(l.attachments) ? l.attachments : [],
    links: Array.isArray(l.links) ? l.links : [],
    instructions: String(l.instructions ?? ''),
    delivery_method: String(l.delivery_method ?? 'manual'),
    delivery_config: l.delivery_config && typeof l.delivery_config === 'object' ? l.delivery_config : {},
    featured: !!l.featured,
    offer: !!l.offer,
    offer_starts_at: l.offer_starts_at ? new Date(l.offer_starts_at).toISOString() : null,
    offer_ends_at: l.offer_ends_at ? new Date(l.offer_ends_at).toISOString() : null,
    commission_eligible: l.commission_eligible !== false,
    commission_rate: l.commission_rate != null ? Number(l.commission_rate) : null,
    status: String(l.status ?? 'draft'),
    sort_order: Number(l.sort_order) || 0,
    price_tiers: Array.isArray(l.price_tiers)
      ? l.price_tiers.map((t: { min?: unknown; max?: unknown; price?: unknown }) => ({
          min: Number(t.min) || 0,
          max: t.max != null ? Number(t.max) : null,
          price: Number(t.price) || 0,
        }))
      : [],
    show_on_rate_card: l.show_on_rate_card !== false,
    rate_card_note: String(l.rate_card_note ?? ''),
    negotiation_enabled: l.negotiation_enabled !== false,
    packages: Array.isArray(l.packages) ? l.packages : [],
    type_config: l.type_config && typeof l.type_config === 'object' ? l.type_config : {},
    quote_required: !!l.quote_required,
    coupon_eligible: l.coupon_eligible !== false,
    billing_interval: String(l.billing_interval ?? 'one-time'),
    created_at: l.created_at ? new Date(l.created_at).toISOString() : undefined,
    updated_at: l.updated_at ? new Date(l.updated_at).toISOString() : undefined,
  }));

  const orders: AdminOrder[] = orderRes.rows.map((o) => ({
    id: Number(o.id),
    tracking_id: String(o.tracking_id ?? ''),
    customer_email: String(o.customer_email ?? ''),
    customer_name: o.customer_name ?? null,
    items: Array.isArray(o.items) ? o.items : [],
    total: Number(o.total) || 0,
    payment_status: String(o.payment_status ?? 'pending'),
    processing_status: String(o.processing_status ?? 'received'),
    expected_completion_date: o.expected_completion_date ? new Date(o.expected_completion_date).toISOString() : null,
    internal_notes: o.internal_notes ?? null,
    created_at: o.created_at ? new Date(o.created_at).toISOString() : '',
    affiliate_code: o.affiliate_code || undefined,
    coupon_code: o.coupon_code ?? null,
    question: o.customer_data?.question ?? undefined,
    customer_data: o.customer_data && typeof o.customer_data === 'object' ? (o.customer_data as Record<string, unknown>) : {},
  }));

  const paidOrders = orders.filter((o) => o.payment_status === 'completed');
  const revenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
  const openOrders = orders.filter((o) => o.payment_status === 'completed' && !['completed', 'cancelled', 'refunded'].includes(o.processing_status)).length;
  const published = listings.filter((l) => l.status === 'published').length;
  const rateCard = listings.filter((l) => l.show_on_rate_card && l.status === 'published').length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Marketplace"
        subtitle={`${listings.length} listing${listings.length === 1 ? '' : 's'} · ${categories.length} categories · ${orders.length} order${orders.length === 1 ? '' : 's'}`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Paid revenue" value={formatMoney(revenue)} icon="💰" hint={`${paidOrders.length} paid order${paidOrders.length === 1 ? '' : 's'}`} />
        <StatCard label="Open orders" value={openOrders} icon="📦" hint="Paid, not yet completed" alert={openOrders > 0} />
        <StatCard label="Published listings" value={published} icon="🟢" hint={`${listings.length} total`} />
        <StatCard label="On rate card" value={rateCard} icon="📋" hint="Published & visible on rate card" />
      </div>

      <Panel title="Marketplace manager" subtitle="Listings, categories, orders and CSV tools">
        <MarketplaceAdmin listings={listings} categories={categories} orders={orders} inventory={inventory} initialEditId={initialEditId} initialNewCategoryId={initialNewCategoryId} />
      </Panel>
    </div>
  );
}
