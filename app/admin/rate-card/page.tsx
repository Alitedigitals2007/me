import { PageHeader, StatCard } from '@/components/app/UiKit';
import RateCardAdmin, { type RateCardRowData } from '@/components/admin/RateCardAdmin';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';

export const metadata = { title: 'Services Rate Card Management · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminRateCardPage() {
  await ensureMarketplaceSchema();
  const { rows } = await getPool().query(
    `SELECT ml.id, ml.title, ml.slug, ml.normal_price, ml.discounted_price, ml.show_on_rate_card,
            ml.rate_card_note, ml.status, ml.sort_order, ml.price_tiers, ml.offer,
            mc.name AS category_name, msc.name AS subcategory_name
     FROM marketplace_listings ml
     LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
     LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
     ORDER BY COALESCE(ml.sort_order, 0) ASC, mc.sort_order ASC NULLS LAST, ml.title ASC`
  ).catch(() => ({ rows: [] as Record<string, unknown>[] }));

  const listings: RateCardRowData[] = rows.map((l) => ({
    id: Number(l.id),
    title: String(l.title ?? ''),
    slug: String(l.slug ?? ''),
    category: String(l.category_name ?? 'Uncategorised'),
    subcategory: String(l.subcategory_name ?? ''),
    normal_price: Number(l.normal_price) || 0,
    discounted_price: l.discounted_price != null ? Number(l.discounted_price) : null,
    show_on_rate_card: l.show_on_rate_card !== false,
    rate_card_note: String(l.rate_card_note ?? ''),
    status: String(l.status ?? 'draft'),
    sort_order: Number(l.sort_order) || 0,
    tierCount: Array.isArray(l.price_tiers) ? l.price_tiers.length : 0,
    offer: !!l.offer,
  }));

  const shown = listings.filter((l) => l.show_on_rate_card && l.status === 'published').length;
  const hidden = listings.filter((l) => !l.show_on_rate_card).length;
  const drafts = listings.filter((l) => l.status !== 'published').length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Services"
        title="Rate Card Management"
        subtitle="Control which listings appear on the public Services Rate Card, their display notes and ordering."
      />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Visible on rate card" value={shown} icon="📋" hint="Published & enabled" />
        <StatCard label="Hidden" value={hidden} icon="🙈" hint="Excluded from rate card" />
        <StatCard label="Not published" value={drafts} icon="📝" hint="Draft or archived listings" />
      </div>
      <RateCardAdmin
        rows={listings}
        title="All listings"
        description="Toggle visibility, add a billing/unit note (e.g. 'per page', 'per month') and adjust ordering. Edit prices, tiers and add-ons in Marketplace."
      />
    </div>
  );
}
