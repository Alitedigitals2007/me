import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAffiliate } from '@/lib/affiliate-session';
import { getAffiliateDashboard, getAffiliateCommissions, getAffiliateClicks, getAffiliateById, getAffiliateSettings } from '@/lib/affiliates';
import AffiliateDashboardClient from '@/components/marketplace/AffiliateDashboardClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Affiliate Dashboard | ALITE',
  robots: { index: false, follow: false },
};

export default async function AffiliateDashboardPage() {
  const session = await getAffiliate();
  if (!session) redirect('/affiliates');
  const affiliate = await getAffiliateById(session.id);
  if (!affiliate || affiliate.status !== 'active') redirect('/affiliates');

  const [dashboard, commissions, clicks, settings] = await Promise.all([
    getAffiliateDashboard(affiliate.id),
    getAffiliateCommissions(affiliate.id),
    getAffiliateClicks(affiliate.id),
    getAffiliateSettings(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-14">
      <AffiliateDashboardClient
        affiliate={{
          name: affiliate.name,
          email: affiliate.email,
          phone: affiliate.phone,
          referral_code: affiliate.referral_code,
          bank_name: affiliate.bank_name,
          bank_code: affiliate.bank_code,
          account_number: affiliate.account_number,
          account_name: affiliate.account_name,
        }}
        dashboard={dashboard}
        commissions={commissions as Parameters<typeof AffiliateDashboardClient>[0]['commissions']}
        clicks={clicks}
        minPayout={settings.min_payout}
      />
    </div>
  );
}
