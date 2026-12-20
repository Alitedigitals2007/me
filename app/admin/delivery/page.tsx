import { PageHeader, StatCard } from '@/components/app/UiKit';
import DeliveryManager, { type AdminDeliveryRow, type DeliveryConfigRow } from '@/components/admin/DeliveryManager';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';

export const metadata = { title: 'Delivery Files · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminDeliveryPage() {
  await ensureMarketplaceSchema();
  const pool = getPool();

  const [deliveriesRes, configsRes] = await Promise.all([
    pool.query(
      `SELECT d.id, d.order_id, d.delivery_type, d.access_token, d.access_url, d.expires_at,
              d.max_downloads, d.download_count, d.revoked, d.revoked_at, d.created_at,
              o.tracking_id, o.customer_email, l.title AS listing_title
       FROM marketplace_deliveries d
       JOIN marketplace_orders o ON o.id = d.order_id
       JOIN marketplace_listings l ON l.id = d.listing_id
       ORDER BY d.created_at DESC LIMIT 300`
    ).catch(() => ({ rows: [] as Record<string, unknown>[] })),
    pool.query(
      `SELECT id, title, status, delivery_method, delivery_config, instructions
       FROM marketplace_listings
       WHERE delivery_method IS NOT NULL AND delivery_method <> ''
       ORDER BY delivery_method ASC, title ASC LIMIT 300`
    ).catch(() => ({ rows: [] as Record<string, unknown>[] })),
  ]);

  const deliveries: AdminDeliveryRow[] = deliveriesRes.rows.map((d) => ({
    id: Number(d.id),
    order_id: Number(d.order_id),
    tracking_id: String(d.tracking_id ?? ''),
    customer_email: String(d.customer_email ?? ''),
    listing_title: String(d.listing_title ?? ''),
    delivery_type: String(d.delivery_type ?? ''),
    access_token: String(d.access_token ?? ''),
    access_url: String(d.access_url ?? ''),
    expires_at: d.expires_at ? new Date(d.expires_at).toISOString() : null,
    max_downloads: d.max_downloads != null ? Number(d.max_downloads) : null,
    download_count: Number(d.download_count) || 0,
    revoked: !!d.revoked,
    revoked_at: d.revoked_at ? new Date(d.revoked_at).toISOString() : null,
    created_at: new Date(d.created_at).toISOString(),
  }));

  const configs: DeliveryConfigRow[] = configsRes.rows.map((c) => ({
    id: Number(c.id),
    title: String(c.title ?? ''),
    status: String(c.status ?? 'draft'),
    delivery_method: String(c.delivery_method ?? ''),
    config: c.delivery_config && typeof c.delivery_config === 'object' ? c.delivery_config as Record<string, unknown> : {},
    instructions: String(c.instructions ?? ''),
  }));

  const now = Date.now();
  const active = deliveries.filter((d) => !d.revoked && (!d.expires_at || new Date(d.expires_at).getTime() > now)).length;
  const revoked = deliveries.filter((d) => d.revoked).length;
  const downloads = deliveries.reduce((s, d) => s + d.download_count, 0);
  const misconfigured = configs.filter((c) => (c.delivery_method === 'file' || c.delivery_method === 'link') && !c.config.link && c.config.file_id == null).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Marketplace"
        title="Delivery Files"
        subtitle="Monitor delivered digital files and links, expiry limits, download counts, revocation, and listing delivery configuration."
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active deliveries" value={active} icon="🔓" hint="Not revoked or expired" />
        <StatCard label="Revoked" value={revoked} icon="🚫" hint="Customer access blocked" />
        <StatCard label="Total downloads" value={downloads} icon="⬇️" hint="Across shown deliveries" />
        <StatCard label="Needs configuration" value={misconfigured} icon="⚠️" hint="File/link listings missing source" />
      </div>
      <DeliveryManager deliveries={deliveries} configs={configs} />
    </div>
  );
}
