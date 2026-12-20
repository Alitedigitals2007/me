'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';

export interface RateCardRowData {
  id: number;
  title: string;
  slug: string;
  category: string;
  subcategory: string;
  normal_price: number;
  discounted_price: number | null;
  show_on_rate_card: boolean;
  rate_card_note: string;
  status: string;
  sort_order: number;
  tierCount: number;
  offer: boolean;
}

const inputCls = 'w-full rounded-lg bg-paper ring-1 ring-line px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-accent';

function RateCardRow({ row }: { row: RateCardRowData }) {
  const router = useRouter();
  const [show, setShow] = useState(row.show_on_rate_card);
  const [note, setNote] = useState(row.rate_card_note);
  const [sort, setSort] = useState(String(row.sort_order));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/marketplace/listings/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ show_on_rate_card: show, rate_card_note: note, sort_order: Number(sort) || 0 }),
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
        <p className="text-xs text-muted">{row.category}{row.subcategory ? ` / ${row.subcategory}` : ''} · {row.tierCount > 0 ? `${row.tierCount} price tiers` : formatMoney(row.discounted_price ?? row.normal_price)}</p>
        {row.status !== 'published' && <p className="text-[11px] text-amber-700 font-semibold mt-0.5">Status: {row.status} — not visible publicly until published</p>}
        {row.offer && <span className="inline-block mt-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">Offer</span>}
      </td>
      <td className="py-2.5 pr-3">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Unit / billing note" className={inputCls} />
      </td>
      <td className="py-2.5 pr-3 w-24">
        <input type="number" value={sort} onChange={(e) => setSort(e.target.value)} className={inputCls} />
      </td>
      <td className="py-2.5 pr-3 text-center">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-accent" />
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

export default function RateCardAdmin({ rows, title, description }: { rows: RateCardRowData[]; title: string; description: string }) {
  return (
    <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg">{title}</h2>
          <p className="text-xs text-muted">{description}</p>
        </div>
        <Link href="/rate-card" target="_blank" className="rounded-lg bg-paper px-4 py-2 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Preview rate card ↗</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="py-2 pr-3">Listing</th>
              <th className="py-2 pr-3">Rate card note</th>
              <th className="py-2 pr-3">Sort</th>
              <th className="py-2 pr-3 text-center">Show</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => <RateCardRow key={r.id} row={r} />)}
            {!rows.length && <tr><td colSpan={5} className="py-8 text-center text-muted">No listings match this view.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
