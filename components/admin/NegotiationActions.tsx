'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/utils';

export default function NegotiationActions({
  id,
  status,
  couponCode,
  basePrice,
  proposedPrice,
  proposedQuantity,
  customerPhone,
  listingTitle,
}: {
  id: string;
  status: string;
  couponCode?: string | null;
  /** Listed unit price for the option the buyer proposed on. */
  basePrice: number;
  proposedPrice: number;
  proposedQuantity: number;
  customerPhone?: string | null;
  listingTitle?: string | null;
}) {
  const router = useRouter();
  const waDigits = String(customerPhone ?? '').replace(/\D/g, '');
  const waPhone = waDigits
    ? waDigits.startsWith('234')
      ? waDigits
      : waDigits.startsWith('0')
        ? `234${waDigits.slice(1)}`
        : waDigits.length === 10
          ? `234${waDigits}`
          : waDigits
    : '';
  const qty = Math.max(1, Math.floor(Number(proposedQuantity) || 1));
  const suggested = Math.max(
    0,
    Math.round((Number(basePrice) - Number(proposedPrice)) * qty * 100) / 100
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [discount, setDiscount] = useState(suggested > 0 ? String(suggested) : '');
  const [code, setCode] = useState('');
  const [expiryDays, setExpiryDays] = useState('14');
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const activeCode = couponCode || createdCode;

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const amount = Number(discount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a discount amount greater than 0.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/marketplace/negotiations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_coupon',
          discount_value: amount,
          code: code.trim() || undefined,
          expires_in_days: expiryDays.trim() === '' ? undefined : Number(expiryDays),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create coupon');
      setCreatedCode(data.coupon?.code || data.negotiation?.coupon_code || null);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create coupon');
    } finally {
      setBusy(false);
    }
  }

  async function dismissProposal() {
    setError(null);
    setDismissing(true);
    try {
      const res = await fetch(`/api/marketplace/negotiations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not dismiss proposal');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss proposal');
    } finally {
      setDismissing(false);
    }
  }

  async function copyCode() {
    if (!activeCode) return;
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable; the code stays visible.
    }
  }

  if (activeCode) {
    return (
      <div className="flex flex-col items-end gap-1">
        <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
          {activeCode}
        </span>
        <button type="button" onClick={() => void copyCode()} className="text-[11px] font-bold text-accent hover:underline">
          {copied ? 'Copied ✓' : 'Copy code'}
        </button>
        {waPhone && (
          <a
            href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
              `Hello, here is your coupon code ${activeCode} for "${listingTitle || 'your item'}" on ALITE. Apply it at checkout before paying.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#128C7E] hover:underline"
          >
            Send on WhatsApp
          </a>
        )}
      </div>
    );
  }

  const canCreate = status === 'pending' || status === 'accepted' || status === 'declined';
  if (!canCreate) {
    return (
      <span className="text-xs text-muted">
        {status === 'closed' ? 'Dismissed' : status === 'expired' ? 'Expired' : `Status: ${status.replace(/_/g, ' ')}`}
      </span>
    );
  }

  if (!open) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md bg-accent px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
        >
          Create coupon
        </button>
        <button
          type="button"
          onClick={() => void dismissProposal()}
          disabled={dismissing}
          className="text-[11px] font-bold text-muted hover:text-red-600 disabled:opacity-50"
        >
          {dismissing ? 'Dismissing…' : 'Dismiss'}
        </button>
        {error && <p className="text-[11px] font-semibold text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={createCoupon} className="ml-auto w-64 space-y-2 rounded-xl bg-paper p-3 text-left ring-1 ring-line">
      <div>
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">Discount (₦) *</label>
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={discount}
          onChange={(e) => setDiscount(e.target.value)}
          required
          className="w-full rounded-lg bg-card px-2.5 py-1.5 text-xs ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
        />
        <p className="mt-1 text-[10px] text-muted">
          {suggested > 0
            ? `Suggested to match proposal: ${formatMoney(suggested)}`
            : `Customer proposed ${formatMoney(Number(proposedPrice) || 0)} × ${qty}`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">Code (optional)</label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Auto-generate"
            className="w-full rounded-lg bg-card px-2.5 py-1.5 font-mono text-xs uppercase ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">Valid days</label>
          <input
            type="number"
            min="1"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
            placeholder="No expiry"
            className="w-full rounded-lg bg-card px-2.5 py-1.5 text-xs ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
          />
        </div>
      </div>
      {error && <p className="text-[11px] font-semibold text-red-600">{error}</p>}
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => { setOpen(false); setError(null); }}
          disabled={busy}
          className="rounded-md bg-card px-2.5 py-1.5 text-[11px] font-bold ring-1 ring-line disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-accent px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
        >
          {busy ? 'Creating…' : 'Create coupon'}
        </button>
      </div>
    </form>
  );
}
