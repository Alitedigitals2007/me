'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/utils';

interface Affiliate {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  referral_code: string;
  status: string;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  created_at: string;
  clicks: number;
  orders: number;
  unpaid: number | string;
  paid: number | string;
}

interface Commission {
  id: number;
  affiliate_name: string;
  affiliate_email: string;
  listing_title: string;
  tracking_id: string | null;
  base_amount: number | string;
  commission_rate: number | string;
  amount: number | string;
  status: string;
  created_at: string;
}

interface Transfer {
  id: number;
  affiliate_id: number;
  affiliate_name: string;
  affiliate_email: string;
  amount: number | string;
  reference: string;
  status: string;
  reason: string | null;
  created_at: string;
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-800',
  available: 'bg-emerald-100 text-emerald-800',
  paid: 'bg-cyan-100 text-cyan-800',
  reversed: 'bg-red-100 text-red-800',
  processing: 'bg-blue-100 text-blue-800',
  success: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
};

export default function AdminAffiliatesManager({
  affiliates,
  commissions,
  transfers,
}: {
  affiliates: Affiliate[];
  commissions: Commission[];
  transfers: Transfer[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [tab, setTab] = useState<'affiliates' | 'transfers' | 'commissions'>('affiliates');

  const toggleStatus = async (a: Affiliate) => {
    setBusy(`aff-${a.id}`);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/affiliates/${a.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: a.status === 'active' ? 'suspended' : 'active' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      router.refresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Failed' });
    } finally {
      setBusy(null);
    }
  };

  const removeAffiliate = async (a: Affiliate) => {
    if (
      !confirm(
        `Delete affiliate "${a.name}" (${a.email})? Their referral clicks, commissions and payout requests will also be deleted. Existing orders keep their referral code. This cannot be undone.`
      )
    ) {
      return;
    }
    setBusy(`del-${a.id}`);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/affiliates/${a.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setMessage({ type: 'success', text: `Affiliate "${a.name}" deleted.` });
      router.refresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setBusy(null);
    }
  };

  const approve = async (t: Transfer) => {
    setBusy(`tr-${t.id}`);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/affiliates/transfers/${t.id}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transfer failed');
      setMessage({ type: 'success', text: `Transfer ${t.reference} submitted for processing.` });
      router.refresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Transfer failed' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl bg-card ring-1 ring-line p-5">
      <div className="flex flex-wrap gap-2 mb-4">
        {(['affiliates', 'transfers', 'commissions'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-colors ${tab === t ? 'bg-accent text-white' : 'bg-paper ring-1 ring-line text-ink-soft hover:ring-accent/50'}`}
          >
            {t} ({t === 'affiliates' ? affiliates.length : t === 'transfers' ? transfers.length : commissions.length})
          </button>
        ))}
      </div>

      {message && (
        <p className={`mb-4 rounded-lg p-3 text-sm ring-1 ${message.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>
          {message.text}
        </p>
      )}

      {tab === 'affiliates' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Affiliate</th>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3 text-right">Clicks</th>
                <th className="py-2 pr-3 text-right">Orders</th>
                <th className="py-2 pr-3 text-right">Unpaid</th>
                <th className="py-2 pr-3 text-right">Paid</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {affiliates.map((a) => (
                <tr key={a.id} className="border-t border-line">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-xs text-muted">{a.email}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs">{a.referral_code}</td>
                  <td className="py-2.5 pr-3 text-right">{a.clicks}</td>
                  <td className="py-2.5 pr-3 text-right">{a.orders}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(Number(a.unpaid))}</td>
                  <td className="py-2.5 pr-3 text-right text-muted">{formatMoney(Number(a.paid))}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[a.status] ?? 'bg-gray-100'}`}>{a.status}</span>
                  </td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => toggleStatus(a)}
                        disabled={busy === `aff-${a.id}` || busy === `del-${a.id}`}
                        className="rounded-lg bg-paper px-3 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50"
                      >
                        {busy === `aff-${a.id}` ? '…' : a.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        onClick={() => void removeAffiliate(a)}
                        disabled={busy === `del-${a.id}` || busy === `aff-${a.id}`}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50"
                      >
                        {busy === `del-${a.id}` ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!affiliates.length && <tr><td colSpan={8} className="py-8 text-center text-muted">No affiliates yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'transfers' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Affiliate</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {transfers.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{new Date(t.created_at).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{t.affiliate_name}</p>
                    <p className="text-xs text-muted">{t.affiliate_email}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs">{t.reference}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(Number(t.amount))}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[t.status] ?? 'bg-gray-100'}`}>{t.status}</span>
                    {t.reason && <p className="text-xs text-muted mt-0.5 max-w-[220px]">{t.reason}</p>}
                  </td>
                  <td className="py-2.5">
                    {(t.status === 'pending' || t.status === 'failed') && (
                      <button
                        onClick={() => approve(t)}
                        disabled={busy === `tr-${t.id}`}
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white hover:bg-accent/90 disabled:opacity-50"
                      >
                        {busy === `tr-${t.id}` ? 'Sending…' : 'Approve & send'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!transfers.length && <tr><td colSpan={6} className="py-8 text-center text-muted">No payout requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'commissions' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Affiliate</th>
                <th className="py-2 pr-3">Item / Order</th>
                <th className="py-2 pr-3 text-right">Base</th>
                <th className="py-2 pr-3 text-right">Rate</th>
                <th className="py-2 pr-3 text-right">Commission</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {commissions.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{new Date(c.created_at).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{c.affiliate_name}</p>
                    <p className="text-xs text-muted">{c.affiliate_email}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{c.listing_title}</p>
                    <p className="text-xs font-mono text-muted">{c.tracking_id ?? '—'}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-right">{formatMoney(Number(c.base_amount))}</td>
                  <td className="py-2.5 pr-3 text-right">{Number(c.commission_rate)}%</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(Number(c.amount))}</td>
                  <td className="py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[c.status] ?? 'bg-gray-100'}`}>{c.status}</span>
                  </td>
                </tr>
              ))}
              {!commissions.length && <tr><td colSpan={7} className="py-8 text-center text-muted">No commissions recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
