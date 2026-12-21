import CouponManager from '@/components/admin/CouponManager';
import getPool from '@/lib/db';
import { ensureCouponSchema } from '@/lib/coupon-schema';
import { PageHeader, Panel, StatCard } from '@/components/app/UiKit';

export const metadata = { title: 'Coupons · ALITE' };
export const dynamic = 'force-dynamic';

export default async function CouponsPage() {
  await ensureCouponSchema();
  const [{ rows: coupons }, { rows: listings }, { rows: categories }] = await Promise.all([
    getPool().query('SELECT * FROM coupons ORDER BY created_at DESC'),
    getPool().query("SELECT id, title FROM marketplace_listings WHERE status='published' ORDER BY title ASC"),
    getPool().query("SELECT id, name, parent_id FROM marketplace_categories ORDER BY sort_order, name")
  ]);

  const serialized = coupons.map((c) => ({
    ...c,
    discount_value: Number(c.discount_value) || 0,
    max_discount: Number(c.max_discount) || 0,
    min_order: Number(c.min_order) || 0,
    used_count: Number(c.used_count) || 0,
    max_uses: c.max_uses === null ? null : Number(c.max_uses),
    max_uses_per_customer: Number(c.max_uses_per_customer) || 0,
    starts_at: c.starts_at ? new Date(c.starts_at).toISOString() : null,
    expires_at: c.expires_at ? new Date(c.expires_at).toISOString() : null,
    created_at: c.created_at ? new Date(c.created_at).toISOString() : ''
  }));

  const now = Date.now();
  const totalUses = serialized.reduce((acc, c) => acc + c.used_count, 0);
  const activeCount = serialized.filter((c) => {
    const startsOk = !c.starts_at || new Date(c.starts_at).getTime() <= now;
    const expiresOk = !c.expires_at || new Date(c.expires_at).getTime() > now;
    return startsOk && expiresOk;
  }).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Coupons"
        subtitle={`${serialized.length} discount code${serialized.length === 1 ? '' : 's'} for marketplace products, with expiry windows and usage limits.`}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Codes" value={serialized.length} icon="🎟️" hint="All discount codes" />
        <StatCard label="Currently valid" value={activeCount} icon="⚡" hint="Within start / expiry window" />
        <StatCard label="Redemptions" value={totalUses} icon="✅" hint="All-time uses" />
      </div>

      <Panel title="Coupon manager" subtitle="Create, edit, and manage discount codes">
        <CouponManager
          coupons={serialized}
          listings={listings.map((l) => ({ id: Number(l.id), title: String(l.title) }))}
          categories={categories.map((c) => ({ id: Number(c.id), name: `${c.parent_id ? '— ' : ''}${String(c.name)}` }))}
        />
      </Panel>
    </div>
  );
}
