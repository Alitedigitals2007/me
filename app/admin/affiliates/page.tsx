import Link from 'next/link';
import { PageHeader, Panel, StatCard, ui } from '@/components/app/UiKit';
import AffiliateSettingsForm from '@/components/admin/AffiliateSettingsForm';
import AdminAffiliatesManager from '@/components/admin/AdminAffiliatesManager';
import { adminListAffiliates, adminListCommissions, adminListTransfers, getAffiliateSettings } from '@/lib/affiliates';
import { formatMoney } from '@/lib/utils';

export const metadata = { title: 'Affiliates · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminAffiliatesPage() {
  const [affiliates, commissions, transfers, settings] = await Promise.all([
    adminListAffiliates(),
    adminListCommissions(),
    adminListTransfers(),
    getAffiliateSettings(),
  ]);

  const serializedAffiliates = affiliates.map((a) => ({
    id: Number(a.id),
    name: String(a.name),
    email: String(a.email),
    phone: a.phone ?? null,
    referral_code: String(a.referral_code),
    status: String(a.status),
    bank_name: a.bank_name ?? null,
    account_number: a.account_number ?? null,
    account_name: a.account_name ?? null,
    created_at: new Date(a.created_at).toISOString(),
    clicks: Number(a.clicks) || 0,
    orders: Number(a.orders) || 0,
    unpaid: Number(a.unpaid) || 0,
    paid: Number(a.paid) || 0,
  }));

  const serializedCommissions = commissions.map((c) => ({
    id: Number(c.id),
    affiliate_name: String(c.affiliate_name),
    affiliate_email: String(c.affiliate_email),
    listing_title: String(c.listing_title || '—'),
    tracking_id: c.tracking_id ?? null,
    base_amount: Number(c.base_amount) || 0,
    commission_rate: Number(c.commission_rate) || 0,
    amount: Number(c.amount) || 0,
    status: String(c.status),
    created_at: new Date(c.created_at).toISOString(),
  }));

  const serializedTransfers = transfers.map((t) => ({
    id: Number(t.id),
    affiliate_id: Number(t.affiliate_id),
    affiliate_name: String(t.affiliate_name),
    affiliate_email: String(t.affiliate_email),
    amount: Number(t.amount) || 0,
    reference: String(t.reference),
    status: String(t.status),
    reason: t.reason ?? null,
    created_at: new Date(t.created_at).toISOString(),
  }));

  const totalClicks = serializedAffiliates.reduce((a, x) => a + x.clicks, 0);
  const totalUnpaid = serializedAffiliates.reduce((a, x) => a + Number(x.unpaid), 0);
  const totalPaid = serializedAffiliates.reduce((a, x) => a + Number(x.paid), 0);
  const pendingTransfers = serializedTransfers.filter((t) => t.status === 'pending').length;

  return (
    <div className="space-y-8">
<PageHeader
      eyebrow="Growth"
      title="Affiliates"
      subtitle={`${serializedAffiliates.length} affiliate${serializedAffiliates.length === 1 ? '' : 's'} · ${pendingTransfers} payout${pendingTransfers === 1 ? '' : 's'} awaiting approval`}
    />
    <div className="mt-3">
      <Link href="/admin/notifications?type=affiliate" className={ui.btnGhost}>
        🔔 Notifications
      </Link>
    </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Affiliates" value={serializedAffiliates.length} icon="🤝" hint={`${totalClicks} referral clicks`} />
        <StatCard label="Unpaid commissions" value={formatMoney(totalUnpaid)} icon="⏳" hint="Pending + available" />
        <StatCard label="Paid out" value={formatMoney(totalPaid)} icon="💸" hint="Completed transfers" />
        <StatCard label="Pending payouts" value={pendingTransfers} icon="🏦" hint={`Min payout ${formatMoney(settings.min_payout)}`} alert={pendingTransfers > 0} />
      </div>

      <Panel title="Program settings" subtitle="Commission defaults apply when no product or category rate overrides them">
        <AffiliateSettingsForm
          initial={{
            commission_default: settings.commission_default,
            hold_days: settings.hold_days,
            min_payout: settings.min_payout,
            attribution_days: settings.attribution_days,
            auto_payout: settings.auto_payout,
          }}
        />
      </Panel>

      <AdminAffiliatesManager
        affiliates={serializedAffiliates}
        commissions={serializedCommissions}
        transfers={serializedTransfers}
      />
    </div>
  );
}
