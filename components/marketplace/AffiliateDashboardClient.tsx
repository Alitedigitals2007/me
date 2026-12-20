'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/utils';
import NotificationsPanel from '@/components/notifications/NotificationsPanel';

interface DashboardData {
  clicks: { total: number; last7: number; last30: number };
  orders: { total: number; paid: number; volume: number };
  conversion?: { paidOrders: number; totalOrders: number; clickToOrderRate: number };
  commissions: { pending: number; available: number; paid: number; reversed: number; withheld: number; withdrawable: number };
  transfers: TransferRow[];
  referrals: { id: number; tracking_id: string; customer: string; total: number; payment_status: string; processing_status: string; commission_total: number; created_at: string }[];
}

interface TransferRow {
  id: number;
  amount: number | string;
  reference: string;
  status: string;
  reason?: string | null;
  created_at: string;
}

interface CommissionRow {
  id: number;
  listing_title: string;
  order_id: number;
  tracking_id?: string | null;
  base_amount: number | string;
  commission_rate: number | string;
  amount: number | string;
  status: string;
  hold_until?: string | null;
  created_at: string;
}

interface ClickRow {
  id: number;
  path: string;
  referrer: string;
  created_at: string;
}

interface AffiliateInfo {
  name: string;
  email: string;
  phone: string;
  referral_code: string;
  bank_name: string | null;
  bank_code: string | null;
  account_number: string | null;
  account_name: string | null;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  available: 'bg-emerald-100 text-emerald-800',
  paid: 'bg-cyan-100 text-cyan-800',
  reversed: 'bg-red-100 text-red-800',
  rejected: 'bg-red-100 text-red-800',
  processing: 'bg-blue-100 text-blue-800',
  success: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
};

const TABS = [
  { key: 'overview', label: 'Overview', icon: '📊' },
  { key: 'link', label: 'Referral Link', icon: '🔗' },
  { key: 'clicks', label: 'Click Analytics', icon: '👆' },
  { key: 'orders', label: 'Referred Orders', icon: '🧾' },
  { key: 'commissions', label: 'Commissions', icon: '💰' },
  { key: 'payouts', label: 'Wallet & Withdrawals', icon: '🏦' },
  { key: 'bank', label: 'Bank Account', icon: '🏧' },
  { key: 'notifications', label: 'Notifications', icon: '🔔' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const inputCls = 'w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400';

function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-700'}`}>{status}</span>;
}

export default function AffiliateDashboardClient({
  affiliate,
  dashboard,
  commissions,
  clicks,
  minPayout,
}: {
  affiliate: AffiliateInfo;
  dashboard: DashboardData;
  commissions: CommissionRow[];
  clicks: ClickRow[];
  minPayout: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>('overview');
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  const [banks, setBanks] = useState<{ name: string; code: string }[]>([]);
  const [bankCode, setBankCode] = useState(affiliate.bank_code || '');
  const [bankName, setBankName] = useState(affiliate.bank_name || '');
  const [accountNumber, setAccountNumber] = useState(affiliate.account_number || '');
  const [bankBusy, setBankBusy] = useState(false);
  const [bankMsg, setBankMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawMsg, setWithdrawMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [profileName, setProfileName] = useState(affiliate.name);
  const [profilePhone, setProfilePhone] = useState(affiliate.phone);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    fetch('/api/affiliates/banks')
      .then((r) => r.json())
      .then((d) => setBanks(Array.isArray(d.banks) ? d.banks : []))
      .catch(() => setBanks([]));
  }, []);

  const conversionRate = dashboard.conversion?.clickToOrderRate ?? (dashboard.clicks.total > 0 ? (dashboard.orders.paid / dashboard.clicks.total) * 100 : 0);
  const referralLink = origin ? `${origin}/?ref=${affiliate.referral_code}` : `/?ref=${affiliate.referral_code}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const saveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankMsg(null);
    setBankBusy(true);
    try {
      const selected = banks.find((b) => b.code === bankCode);
      const res = await fetch('/api/affiliates/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bank_name: bankName || selected?.name || '', bank_code: bankCode, account_number: accountNumber }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save bank details');
      setBankMsg({ type: 'success', text: 'Bank details saved and verified with Paystack.' });
      router.refresh();
    } catch (err) {
      setBankMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not save bank details' });
    } finally {
      setBankBusy(false);
    }
  };

  const requestWithdrawal = async () => {
    setWithdrawMsg(null);
    setWithdrawBusy(true);
    try {
      const res = await fetch('/api/affiliates/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withdrawAmount ? { amount: Number(withdrawAmount) } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not request withdrawal');
      setWithdrawMsg({ type: 'success', text: 'Withdrawal requested — you will be notified when it is processed.' });
      setWithdrawAmount('');
      router.refresh();
    } catch (err) {
      setWithdrawMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not request withdrawal' });
    } finally {
      setWithdrawBusy(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileBusy(true);
    try {
      const res = await fetch('/api/affiliates/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile');
      setProfileMsg({ type: 'success', text: 'Profile updated.' });
      router.refresh();
    } catch (err) {
      setProfileMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not update profile' });
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw !== confirmPw) { setPwMsg({ type: 'error', text: 'New password and confirmation do not match.' }); return; }
    setPwBusy(true);
    try {
      const res = await fetch('/api/affiliates/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change password');
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      setPwMsg({ type: 'success', text: 'Password changed successfully.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not change password' });
    } finally {
      setPwBusy(false);
    }
  };

  const logout = async () => {
    await fetch('/api/affiliates/logout', { method: 'POST' });
    router.push('/affiliates');
    router.refresh();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600">Affiliate Dashboard</p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-extrabold tracking-tight">Welcome, {affiliate.name}</h1>
          <p className="mt-1 text-sm text-muted">{affiliate.email} · Code <span className="font-mono font-bold">{affiliate.referral_code}</span></p>
        </div>
        <button onClick={logout} className="self-start rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink-soft ring-1 ring-amber-200 hover:bg-amber-50">
          Log out
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${tab === t.key ? 'bg-amber-500 text-white shadow' : 'bg-white text-ink-soft ring-1 ring-amber-200 hover:bg-amber-50'}`}
          >
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Clicks</p>
              <p className="mt-1 font-display text-3xl font-bold">{dashboard.clicks.total}</p>
              <p className="text-xs text-muted mt-1">{dashboard.clicks.last7} in last 7 days · {dashboard.clicks.last30} in 30 days</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Paid orders</p>
              <p className="mt-1 font-display text-3xl font-bold">{dashboard.orders.paid}</p>
              <p className="text-xs text-muted mt-1">{formatMoney(dashboard.orders.volume)} referred volume</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Conversion</p>
              <p className="mt-1 font-display text-3xl font-bold text-cyan-600">{conversionRate.toFixed(1)}%</p>
              <p className="text-xs text-muted mt-1">Paid orders ÷ clicks</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Withdrawable</p>
              <p className="mt-1 font-display text-3xl font-bold text-emerald-600">{formatMoney(dashboard.commissions.withdrawable)}</p>
              <p className="text-xs text-muted mt-1">Lifetime paid: {formatMoney(dashboard.commissions.paid)}</p>
            </div>
          </section>

          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-white p-5 ring-1 ring-amber-200">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Pending</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-700">{formatMoney(dashboard.commissions.pending)}</p>
              <p className="text-xs text-muted mt-1">In holding period before withdrawal</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-white p-5 ring-1 ring-emerald-200">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Available</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700">{formatMoney(dashboard.commissions.available)}</p>
              <p className="text-xs text-muted mt-1">Cleared and ready to withdraw</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-white p-5 ring-1 ring-cyan-200">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-700">Paid</p>
              <p className="mt-1 font-display text-2xl font-bold text-cyan-700">{formatMoney(dashboard.commissions.paid)}</p>
              <p className="text-xs text-muted mt-1">Successfully transferred to your bank</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-red-50 to-white p-5 ring-1 ring-red-200">
              <p className="text-xs font-bold uppercase tracking-widest text-red-700">Reversed</p>
              <p className="mt-1 font-display text-2xl font-bold text-red-700">{formatMoney(dashboard.commissions.reversed)}</p>
              <p className="text-xs text-muted mt-1">Voided due to refunded orders</p>
            </div>
          </section>

          <section className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-100 text-sm text-amber-900">
            <p className="font-bold">How commissions work</p>
            <ul className="mt-2 space-y-1 text-amber-900/80 list-disc pl-5">
              <li><strong>Pending:</strong> earned on a paid order, held for the holding period before it can be withdrawn.</li>
              <li><strong>Available:</strong> cleared for payout; amounts reserved by a pending withdrawal are temporarily withheld.</li>
              <li><strong>Paid:</strong> transfer confirmed successful by Paystack.</li>
              <li><strong>Reversed:</strong> the order was refunded or cancelled, so the commission is voided.</li>
              <li>Hosting and domain items, and add-ons marked non-commissionable, do not earn commission.</li>
            </ul>
          </section>

          <div className="grid lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
              <h2 className="px-5 py-4 font-display font-bold text-lg border-b border-amber-100">Recent commissions</h2>
              <div className="divide-y divide-amber-100">
                {commissions.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{c.listing_title}</p>
                      <p className="text-xs text-muted">{new Date(c.created_at).toLocaleDateString()} · {Number(c.commission_rate)}% of {formatMoney(Number(c.base_amount))}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold">{formatMoney(Number(c.amount))}</p>
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                ))}
                {!commissions.length && <p className="px-5 py-8 text-center text-sm text-muted">No commissions yet. Share your referral link to get started.</p>}
              </div>
              {commissions.length > 5 && (
                <button onClick={() => setTab('commissions')} className="w-full border-t border-amber-100 py-3 text-xs font-bold text-amber-700 hover:bg-amber-50">View all commissions →</button>
              )}
            </section>

            <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
              <h2 className="px-5 py-4 font-display font-bold text-lg border-b border-amber-100">Recent referred orders</h2>
              <div className="divide-y divide-amber-100">
                {dashboard.referrals.slice(0, 5).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <p className="font-medium">{r.customer}</p>
                      <p className="text-xs text-muted font-mono">{r.tracking_id}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatMoney(r.total)}</p>
                      <p className="text-xs text-muted capitalize">{r.payment_status} · {formatMoney(r.commission_total)} commission</p>
                    </div>
                  </div>
                ))}
                {!dashboard.referrals.length && <p className="px-5 py-8 text-center text-sm text-muted">No referred orders yet.</p>}
              </div>
              {dashboard.referrals.length > 5 && (
                <button onClick={() => setTab('orders')} className="w-full border-t border-amber-100 py-3 text-xs font-bold text-amber-700 hover:bg-amber-50">View all referred orders →</button>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'link' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 p-6 text-white shadow-lg">
            <p className="text-xs font-bold uppercase tracking-widest opacity-90">Your referral link</p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <input readOnly value={referralLink} className="flex-1 rounded-lg bg-white/15 px-4 py-2.5 font-mono text-sm text-white outline-none ring-1 ring-white/30" />
              <button onClick={copyLink} className="rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-50">{copied ? 'Copied!' : 'Copy link'}</button>
            </div>
            <p className="mt-3 text-sm text-white/90">
              Add <span className="font-mono font-bold">?ref={affiliate.referral_code}</span> to any page on the site, or share a direct product link with it attached.
              Visitors are attributed to you for {dashboard ? 'the configured attribution window' : ''} after clicking.
            </p>
          </section>
          <section className="grid sm:grid-cols-3 gap-4">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Check out ALITE — products, services and courses I recommend: ${referralLink}`)}`}
              target="_blank" rel="noopener noreferrer"
              className="rounded-2xl bg-white p-5 ring-1 ring-amber-100 hover:ring-amber-300 transition-all"
            >
              <p className="font-display font-bold">Share on WhatsApp</p>
              <p className="text-xs text-muted mt-1">Opens WhatsApp with your link ready to send.</p>
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent('Check out ALITE — products, services and courses:')}&url=${encodeURIComponent(referralLink)}`}
              target="_blank" rel="noopener noreferrer"
              className="rounded-2xl bg-white p-5 ring-1 ring-amber-100 hover:ring-amber-300 transition-all"
            >
              <p className="font-display font-bold">Share on X / Twitter</p>
              <p className="text-xs text-muted mt-1">Post your link to your followers.</p>
            </a>
            <button
              onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent('Check out ALITE')}&body=${encodeURIComponent(`I thought you might like ALITE: ${referralLink}`)}`; }}
              className="rounded-2xl bg-white p-5 ring-1 ring-amber-100 hover:ring-amber-300 transition-all text-left"
            >
              <p className="font-display font-bold">Share by email</p>
              <p className="text-xs text-muted mt-1">Opens your email app with the link.</p>
            </button>
          </section>
        </div>
      )}

      {tab === 'clicks' && (
        <div className="space-y-5">
          <section className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">All-time clicks</p>
              <p className="mt-1 font-display text-3xl font-bold">{dashboard.clicks.total}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Last 30 days</p>
              <p className="mt-1 font-display text-3xl font-bold">{dashboard.clicks.last30}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">Click → paid order</p>
              <p className="mt-1 font-display text-3xl font-bold text-cyan-600">{conversionRate.toFixed(1)}%</p>
            </div>
          </section>
          <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
            <h2 className="px-5 py-4 font-display font-bold text-xl border-b border-amber-100">Recent clicks</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-amber-50 text-left text-xs uppercase tracking-wider text-amber-800">
                  <tr>
                    <th className="px-5 py-3">When</th>
                    <th className="px-5 py-3">Landing page</th>
                    <th className="px-5 py-3">Referrer</th>
                  </tr>
                </thead>
                <tbody>
                  {clicks.map((c) => (
                    <tr key={c.id} className="border-t border-amber-100">
                      <td className="px-5 py-3 text-muted whitespace-nowrap">{new Date(c.created_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="px-5 py-3 font-mono text-xs">{c.path || '/'}</td>
                      <td className="px-5 py-3 text-muted text-xs truncate max-w-[260px]">{c.referrer || 'Direct / none'}</td>
                    </tr>
                  ))}
                  {!clicks.length && <tr><td colSpan={3} className="px-5 py-8 text-center text-muted">No clicks recorded yet. Share your link to start tracking.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'orders' && (
        <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
          <h2 className="px-5 py-4 font-display font-bold text-xl border-b border-amber-100">Referred orders</h2>
          <p className="px-5 pt-3 text-xs text-muted">Customer names are partially masked to protect their privacy.</p>
          <div className="divide-y divide-amber-100 mt-2">
            {dashboard.referrals.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <p className="font-medium">{r.customer}</p>
                  <p className="text-xs text-muted font-mono">{r.tracking_id} · {new Date(r.created_at).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatMoney(r.total)}</p>
                  <p className="text-xs text-muted capitalize">{r.payment_status} · {formatMoney(r.commission_total)} commission</p>
                </div>
              </div>
            ))}
            {!dashboard.referrals.length && <p className="px-5 py-8 text-center text-sm text-muted">No referred orders yet.</p>}
          </div>
        </section>
      )}

      {tab === 'commissions' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
            <h2 className="px-5 py-4 font-display font-bold text-xl border-b border-amber-100">Commission history</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-amber-50 text-left text-xs uppercase tracking-wider text-amber-800">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3 text-right">Base</th>
                    <th className="px-5 py-3 text-right">Rate</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c.id} className="border-t border-amber-100">
                      <td className="px-5 py-3 text-muted whitespace-nowrap">{new Date(c.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td className="px-5 py-3 font-medium">{c.listing_title}</td>
                      <td className="px-5 py-3 font-mono text-xs">{c.tracking_id || `#${c.order_id}`}</td>
                      <td className="px-5 py-3 text-right">{formatMoney(Number(c.base_amount))}</td>
                      <td className="px-5 py-3 text-right">{Number(c.commission_rate)}%</td>
                      <td className="px-5 py-3 text-right font-semibold">{formatMoney(Number(c.amount))}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={c.status} />
                        {c.status === 'pending' && c.hold_until && (
                          <p className="text-[10px] text-muted mt-0.5">Clears {new Date(c.hold_until).toLocaleDateString()}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!commissions.length && <tr><td colSpan={7} className="px-5 py-8 text-center text-muted">No commissions yet. Share your referral link to start earning.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-100 text-sm text-amber-900">
            <p className="font-bold">Commission states explained</p>
            <ul className="mt-2 space-y-1 text-amber-900/80 list-disc pl-5">
              <li><strong>Pending</strong> — order is paid and commission is recorded, but still inside the holding period; it clears to available on the date shown.</li>
              <li><strong>Available</strong> — cleared for withdrawal. If you have requested a payout, the reserved amount is temporarily withheld until the transfer completes.</li>
              <li><strong>Paid</strong> — Paystack confirmed the bank transfer was successful.</li>
              <li><strong>Reversed</strong> — the order was refunded or cancelled; the commission no longer applies.</li>
            </ul>
            <p className="mt-2 text-xs text-amber-900/70">Commission is calculated on the eligible item amount after any discount, at the rate set for each product or category. Hosting, domains and non-commissionable add-ons are excluded.</p>
          </section>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
            <h2 className="font-display font-bold text-xl">Request a withdrawal</h2>
            <p className="mt-1 text-sm text-muted">Minimum payout is {formatMoney(minPayout)}. Available balance: {formatMoney(dashboard.commissions.available)}.</p>
            {dashboard.commissions.withheld > 0 && (
              <p className="mt-1 text-xs text-muted">Currently reserved for pending transfers: {formatMoney(dashboard.commissions.withheld)}</p>
            )}
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <input
                type="number" min={minPayout} step="0.01" value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder={`Amount (default ${formatMoney(dashboard.commissions.withdrawable)})`}
                className={inputCls}
              />
              <button
                onClick={requestWithdrawal}
                disabled={withdrawBusy || dashboard.commissions.withdrawable < minPayout}
                className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50 whitespace-nowrap"
              >
                {withdrawBusy ? 'Requesting…' : 'Request withdrawal'}
              </button>
            </div>
            {dashboard.commissions.withdrawable < minPayout && (
              <p className="mt-2 text-xs text-muted">Earn {formatMoney(Math.max(0, minPayout - dashboard.commissions.withdrawable))} more to reach the minimum payout.</p>
            )}
            {withdrawMsg && (
              <p className={`mt-3 rounded-lg p-3 text-sm ring-1 ${withdrawMsg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{withdrawMsg.text}</p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-[10px] font-bold uppercase text-muted">Pending</p>
                <p className="font-bold text-amber-700 mt-0.5">{formatMoney(dashboard.commissions.pending)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-[10px] font-bold uppercase text-muted">Available</p>
                <p className="font-bold text-emerald-700 mt-0.5">{formatMoney(dashboard.commissions.withdrawable)}</p>
              </div>
              <div className="rounded-xl bg-cyan-50 p-3">
                <p className="text-[10px] font-bold uppercase text-muted">Paid</p>
                <p className="font-bold text-cyan-700 mt-0.5">{formatMoney(dashboard.commissions.paid)}</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
            <h2 className="px-5 py-4 font-display font-bold text-lg border-b border-amber-100">Withdrawal / transfer history</h2>
            <div className="divide-y divide-amber-100">
              {dashboard.transfers.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-semibold">{formatMoney(Number(t.amount))}</p>
                    <p className="text-xs text-muted font-mono">{t.reference}</p>
                    {t.reason && <p className="text-xs text-muted">{t.reason}</p>}
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
              {!dashboard.transfers.length && <p className="px-5 py-8 text-center text-sm text-muted">No payouts requested yet.</p>}
            </div>
          </section>
        </div>
      )}

      {tab === 'bank' && (
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100 max-w-2xl">
          <h2 className="font-display font-bold text-xl">Bank account</h2>
          <p className="mt-1 text-sm text-muted">Payouts are sent to this Nigerian bank account. Account details are verified with Paystack when you save.</p>
          {affiliate.account_name && (
            <div className="mt-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200 text-sm">
              <p className="font-semibold text-emerald-800">{affiliate.account_name}</p>
              <p className="text-xs text-emerald-700">{affiliate.bank_name} · {affiliate.account_number}</p>
            </div>
          )}
          <form onSubmit={saveBank} className="mt-4 space-y-3">
            {banks.length > 0 ? (
              <div>
                <label className="block text-sm font-medium mb-1">Bank</label>
                <select
                  value={bankCode}
                  onChange={(e) => { setBankCode(e.target.value); const b = banks.find((x) => x.code === e.target.value); if (b) setBankName(b.name); }}
                  required className={inputCls}
                >
                  <option value="">Select your bank</option>
                  {banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                </select>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Bank name</label>
                  <input value={bankName} onChange={(e) => setBankName(e.target.value)} required className={inputCls} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Bank code</label>
                  <input value={bankCode} onChange={(e) => setBankCode(e.target.value)} required placeholder="e.g. 058" className={inputCls} />
                </div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium mb-1">Account number (NUBAN)</label>
              <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} required placeholder="10 digits" className={inputCls} />
            </div>
            {bankMsg && (
              <p className={`rounded-lg p-3 text-sm ring-1 ${bankMsg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{bankMsg.text}</p>
            )}
            <button type="submit" disabled={bankBusy} className="rounded-lg bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
              {bankBusy ? 'Verifying & saving…' : 'Save bank details'}
            </button>
          </form>
        </section>
      )}

      {tab === 'settings' && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
            <h2 className="font-display font-bold text-xl">Profile</h2>
            <form onSubmit={saveProfile} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Full name</label>
                <input value={profileName} onChange={(e) => setProfileName(e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input value={affiliate.email} readOnly className={`${inputCls} opacity-70`} />
                <p className="text-xs text-muted mt-1">Email cannot be changed. Contact support if you need help.</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Phone / WhatsApp</label>
                <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className={inputCls} />
              </div>
              {profileMsg && (
                <p className={`rounded-lg p-3 text-sm ring-1 ${profileMsg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{profileMsg.text}</p>
              )}
              <button type="submit" disabled={profileBusy} className="rounded-lg bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
                {profileBusy ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          </section>

          <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
            <h2 className="font-display font-bold text-xl">Security</h2>
            <p className="mt-1 text-sm text-muted">Change your dashboard password. Use at least 8 characters.</p>
            <form onSubmit={changePassword} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Current password</label>
                <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">New password</label>
                <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required minLength={8} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Confirm new password</label>
                <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required minLength={8} className={inputCls} />
              </div>
              {pwMsg && (
                <p className={`rounded-lg p-3 text-sm ring-1 ${pwMsg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{pwMsg.text}</p>
              )}
              <button type="submit" disabled={pwBusy} className="rounded-lg bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
                {pwBusy ? 'Updating…' : 'Change password'}
              </button>
            </form>
          </section>
        </div>
      )}
      {tab === 'notifications' && (
        <section className="rounded-2xl bg-white p-6 ring-1 ring-amber-100">
          <h2 className="font-display font-bold text-xl">Notifications</h2>
          <p className="mt-1 text-sm text-muted">Tasks and messages sent to you by the ALITE team.</p>
          <div className="mt-4">
            <NotificationsPanel />
          </div>
        </section>
      )}
    </div>
  );
}
