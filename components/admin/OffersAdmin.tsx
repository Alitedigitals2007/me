'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';

export interface OfferRowData {
  id: number;
  title: string;
  category: string;
  normal_price: number;
  discounted_price: number | null;
  offer: boolean;
  offer_starts_at: string | null;
  offer_ends_at: string | null;
  status: string;
}

const inputCls = 'w-full rounded-lg bg-paper ring-1 ring-line px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-accent';

function local(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function OfferRow({ row }: { row: OfferRowData }) {
  const router = useRouter();
  const [offer, setOffer] = useState(row.offer);
  const [starts, setStarts] = useState(local(row.offer_starts_at));
  const [ends, setEnds] = useState(local(row.offer_ends_at));
  const [discounted, setDiscounted] = useState(row.discounted_price != null ? String(row.discounted_price) : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/marketplace/listings/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offer,
          offer_starts_at: starts ? new Date(starts).toISOString() : null,
          offer_ends_at: ends ? new Date(ends).toISOString() : null,
          discounted_price: discounted === '' ? null : Number(discounted),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setMsg('Saved');
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-t border-line">
      <td className="py-2.5 pr-3">
        <p className="font-semibold">{row.title}</p>
        <p className="text-xs text-muted">{row.category} · Base {formatMoney(row.normal_price)} · <span className="capitalize">{row.status}</span></p>
      </td>
      <td className="py-2.5 pr-3 w-32">
        <input type="number" step="0.01" min="0" value={discounted} onChange={(e) => setDiscounted(e.target.value)} placeholder="Offer price" className={inputCls} />
      </td>
      <td className="py-2.5 pr-3">
        <input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} className={inputCls} />
      </td>
      <td className="py-2.5 pr-3">
        <input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} className={inputCls} />
      </td>
      <td className="py-2.5 pr-3 text-center">
        <input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} className="accent-accent" />
      </td>
      <td className="py-2.5 text-right whitespace-nowrap">
        <button onClick={save} disabled={busy} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
        {msg && <span className={`ml-2 text-xs ${msg === 'Saved' ? 'text-emerald-600' : 'text-red-600'}`}>{msg}</span>}
      </td>
    </tr>
  );
}

export default function OffersAdmin({ rows }: { rows: OfferRowData[] }) {
  return (
    <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg">Offers</h2>
          <p className="text-xs text-muted">Enable an offer, set the offer price and optionally schedule a start and end window. The marketplace shows active offers automatically.</p>
        </div>
        <Link href="/marketplace?offer=true" target="_blank" className="rounded-lg bg-paper px-4 py-2 text-xs font-bold ring-1 ring-line hover:ring-accent/50">View offers ↗</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="py-2 pr-3">Listing</th>
              <th className="py-2 pr-3">Offer price (₦)</th>
              <th className="py-2 pr-3">Starts</th>
              <th className="py-2 pr-3">Ends</th>
              <th className="py-2 pr-3 text-center">Offer</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => <OfferRow key={r.id} row={r} />)}
            {!rows.length && <tr><td colSpan={6} className="py-8 text-center text-muted">No published listings yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
