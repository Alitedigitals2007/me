import { PageHeader, StatCard } from '@/components/app/UiKit';
import OffersAdmin, { type OfferRowData } from '@/components/admin/OffersAdmin';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';

export const metadata = { title: 'Offers · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminOffersPage() {
  await ensureMarketplaceSchema();
  const { rows } = await getPool().query(
    `SELECT ml.id, ml.title, ml.normal_price, ml.discounted_price, ml.offer, ml.offer_starts_at, ml.offer_ends_at, ml.status,
            mc.name AS category_name
     FROM marketplace_listings ml
     LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
     ORDER BY ml.offer DESC, ml.updated_at DESC LIMIT 300`
  ).catch(() => ({ rows: [] as Record<string, unknown>[] }));

  const listings: OfferRowData[] = rows.map((l) => ({
    id: Number(l.id),
    title: String(l.title ?? ''),
    category: String(l.category_name ?? 'Uncategorised'),
    normal_price: Number(l.normal_price) || 0,
    discounted_price: l.discounted_price != null ? Number(l.discounted_price) : null,
    offer: !!l.offer,
    offer_starts_at: l.offer_starts_at ? new Date(l.offer_starts_at).toISOString() : null,
    offer_ends_at: l.offer_ends_at ? new Date(l.offer_ends_at).toISOString() : null,
    status: String(l.status ?? 'draft'),
  }));

  const now = Date.now();
  const active = listings.filter((l) => l.offer && l.status === 'published' && (!l.offer_ends_at || new Date(l.offer_ends_at).getTime() > now) && (!l.offer_starts_at || new Date(l.offer_starts_at).getTime() <= now)).length;
  const scheduled = listings.filter((l) => l.offer && l.offer_starts_at && new Date(l.offer_starts_at).getTime() > now).length;
  const offered = listings.filter((l) => l.offer).length;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Marketing" title="Offers" subtitle="Manage discounted offers and their scheduling windows" />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Active offers" value={active} icon="🔥" hint="Live within schedule" />
        <StatCard label="Scheduled" value={scheduled} icon="🗓️" hint="Starting later" />
        <StatCard label="Flagged as offer" value={offered} icon="🏷️" hint="Across all listings" />
      </div>
      <OffersAdmin rows={listings} />
    </div>
  );
}
