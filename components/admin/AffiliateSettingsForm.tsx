'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AffiliateSettingsForm({
  initial,
}: {
  initial: { commission_default: number; hold_days: number; min_payout: number; attribution_days: number; auto_payout: boolean };
}) {
  const router = useRouter();
  const [commission, setCommission] = useState(String(initial.commission_default));
  const [holdDays, setHoldDays] = useState(String(initial.hold_days));
  const [minPayout, setMinPayout] = useState(String(initial.min_payout));
  const [attributionDays, setAttributionDays] = useState(String(initial.attribution_days));
  const [autoPayout, setAutoPayout] = useState(initial.auto_payout);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/affiliates/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          affiliate_commission_default: Number(commission),
          affiliate_hold_days: Number(holdDays),
          affiliate_min_payout: Number(minPayout),
          affiliate_attribution_days: Number(attributionDays),
          affiliate_auto_payout: autoPayout,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setMsg({ type: 'success', text: 'Affiliate settings saved.' });
      router.refresh();
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1">Default commission %</label>
          <input type="number" step="0.01" min="0" value={commission} onChange={(e) => setCommission(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-paper ring-1 ring-line text-sm outline-none focus:ring-2 focus:ring-accent" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1">Hold days</label>
          <input type="number" min="0" value={holdDays} onChange={(e) => setHoldDays(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-paper ring-1 ring-line text-sm outline-none focus:ring-2 focus:ring-accent" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1">Minimum payout (₦)</label>
          <input type="number" min="0" value={minPayout} onChange={(e) => setMinPayout(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-paper ring-1 ring-line text-sm outline-none focus:ring-2 focus:ring-accent" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1">Attribution days</label>
          <input type="number" min="1" value={attributionDays} onChange={(e) => setAttributionDays(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-paper ring-1 ring-line text-sm outline-none focus:ring-2 focus:ring-accent" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={autoPayout} onChange={(e) => setAutoPayout(e.target.checked)} className="accent-accent" />
        Auto-process payout requests via Paystack Transfers when requested
      </label>
      {msg && (
        <p className={`rounded-lg p-3 text-sm ring-1 ${msg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{msg.text}</p>
      )}
      <button type="submit" disabled={busy} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
        {busy ? 'Saving…' : 'Save affiliate settings'}
      </button>
    </form>
  );
}
