import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAffiliate } from '@/lib/affiliate-session';
import { getAffiliateSettings } from '@/lib/affiliates';
import { formatMoney } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Affiliate Program | ALITE',
  description: 'Earn commissions by referring customers to ALITE marketplace products, services and courses.',
};

export default async function AffiliatesPage() {
  const session = await getAffiliate();
  if (session) redirect('/affiliates/dashboard');

  let settings = { commission_default: 10, hold_days: 7, min_payout: 2000, auto_payout: false, attribution_days: 30 };
  try {
    settings = await getAffiliateSettings();
  } catch {
    /* defaults */
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:py-16">
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-10 items-start">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600">ALITE Partners</p>
          <h1 className="mt-2 font-display text-3xl md:text-5xl font-extrabold tracking-tight">Affiliate Program</h1>
          <p className="mt-4 text-lg text-muted leading-relaxed">
            Share ALITE products, services and courses with your audience. When someone buys through your unique
            referral link, you earn a commission on eligible items — automatically tracked and paid out to your bank account.
          </p>

          <div className="mt-8 grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="font-display text-3xl font-bold text-amber-600">{settings.commission_default}%</p>
              <p className="mt-1 text-sm font-semibold">Default commission</p>
              <p className="text-xs text-muted mt-1">Varies by product or category. Some items (hosting/domains) are excluded.</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="font-display text-3xl font-bold text-amber-600">{settings.attribution_days} days</p>
              <p className="mt-1 text-sm font-semibold">Referral window</p>
              <p className="text-xs text-muted mt-1">Your referral is remembered on the visitor&apos;s browser for this period.</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="font-display text-3xl font-bold text-amber-600">{formatMoney(settings.min_payout)}</p>
              <p className="mt-1 text-sm font-semibold">Minimum payout</p>
              <p className="text-xs text-muted mt-1">Commissions become available after {settings.hold_days} day{settings.hold_days === 1 ? '' : 's'}.</p>
            </div>
          </div>

          <div className="mt-8 space-y-4">
            {[
              ['1. Join free', 'Create your affiliate account in less than a minute and get your unique referral link.'],
              ['2. Share your link', 'Share products, services and courses from the marketplace using your link.'],
              ['3. Earn commissions', 'When a referred customer completes an eligible paid order, your commission is recorded automatically.'],
              ['4. Get paid', 'After the holding period, request a payout to your Nigerian bank account. Payouts are processed via Paystack.'],
            ].map(([title, text]) => (
              <div key={title} className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-amber-100">
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-muted mt-0.5">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-100 text-sm text-amber-900">
            <p className="font-semibold">What is excluded?</p>
            <p className="mt-1 text-muted">
              Hosting plans, domain registration and other listings marked non-commissionable do not earn commission.
              Commissions may be reversed if an order is refunded. Self-referrals and fraudulent clicks are not allowed.
            </p>
          </div>
        </div>

        <div className="lg:sticky lg:top-24 rounded-3xl bg-white p-6 ring-1 ring-amber-100 shadow-lg">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600">Join the program</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold">Earn while you share</h2>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            Register with the same ALITE account system used across the site. One login for your affiliate dashboard,
            writer dashboard and marketplace orders.
          </p>
          <div className="mt-5 space-y-2">
            <a
              href="/login?mode=signup&role=affiliate"
              className="block w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-center text-sm font-bold text-white"
            >
              Create affiliate account
            </a>
            <a
              href="/login?role=affiliate"
              className="block w-full rounded-xl py-3 text-center text-sm font-bold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-50"
            >
              Affiliate login
            </a>
          </div>
          <p className="mt-4 text-[11px] text-muted">
            Already signed in? Open your <a href="/affiliates/dashboard" className="font-semibold text-amber-700">affiliate dashboard</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
