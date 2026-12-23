'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DomainHostingItem } from '@/lib/types';
import { BILLING_INTERVALS } from '@/lib/marketplace-input';
import { BILLING_LABELS, inputCls, labelCls, removeBtn, tinyBtn } from './ListingBuilderParts';
import { formatMoney } from '@/lib/utils';

type FormState = {
  kind: 'domain' | 'hosting';
  name: string;
  description: string;
  new_price: string;
  renewal_price: string;
  billing_interval: string;
  status: 'available' | 'unavailable';
  is_active: boolean;
  notes: string;
  sort_order: string;
};

const BLANK: FormState = {
  kind: 'domain',
  name: '',
  description: '',
  new_price: '',
  renewal_price: '',
  billing_interval: 'yearly',
  status: 'available',
  is_active: true,
  notes: '',
  sort_order: '0',
};

export default function DomainHostingManager({
  items,
  onMessage,
}: {
  items: DomainHostingItem[];
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(BLANK);
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch('/api/admin/domain-hosting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          new_price: Number(form.new_price) || 0,
          renewal_price: Number(form.renewal_price) || 0,
          sort_order: Number(form.sort_order) || 0,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save inventory item.');
      onMessage({ type: 'success', text: `${form.kind === 'domain' ? 'Domain' : 'Hosting option'} "${form.name}" added.` });
      setForm({ ...BLANK, kind: form.kind, billing_interval: form.kind === 'domain' ? 'yearly' : 'monthly' });
      router.refresh();
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not save inventory item.' });
    } finally {
      setBusy(false);
    }
  };

  const domains = items.filter((i) => i.kind === 'domain');
  const hosting = items.filter((i) => i.kind === 'hosting');

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
        <div>
          <h2 className="font-display font-bold text-lg">Domains &amp; Hosting inventory</h2>
          <p className="text-xs text-muted mt-1">
            Central reusable inventory for configurable website packages. Set a <strong>New</strong> price and a <strong>Renewal</strong> price for every domain and hosting option — buyers choose which applies. Always <strong>zero affiliate commission</strong>.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Type</label>
            <select
              value={form.kind}
              onChange={(e) => {
                const kind = e.target.value as 'domain' | 'hosting';
                setForm((f) => ({ ...f, kind, billing_interval: kind === 'domain' ? 'yearly' : 'monthly' }));
              }}
              className={inputCls}
            >
              <option value="domain">Domain</option>
              <option value="hosting">Hosting</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Name *</label>
            <input value={form.name} onChange={(e) => update('name', e.target.value)} required placeholder="e.g. .com domain registration" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>New price (₦) *</label>
            <input type="number" min="0" step="0.01" value={form.new_price} onChange={(e) => update('new_price', e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Renewal price (₦) *</label>
            <input type="number" min="0" step="0.01" value={form.renewal_price} onChange={(e) => update('renewal_price', e.target.value)} required className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <input value={form.description} onChange={(e) => update('description', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Billing interval</label>
            <select value={form.billing_interval} onChange={(e) => update('billing_interval', e.target.value)} className={inputCls}>
              {BILLING_INTERVALS.map((b) => <option key={b} value={b}>{BILLING_LABELS[b] || b}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Availability</label>
            <select value={form.status} onChange={(e) => update('status', e.target.value as FormState['status'])} className={inputCls}>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Notes (internal / shown with option)</label>
            <input value={form.notes} onChange={(e) => update('notes', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Sort order</label>
            <input type="number" value={form.sort_order} onChange={(e) => update('sort_order', e.target.value)} className={inputCls} />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => update('is_active', e.target.checked)} className="accent-accent" />
            Enabled (available to attach to packages)
          </label>
          <div className="sm:col-span-4 flex justify-end">
            <button type="submit" disabled={busy} className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'Saving…' : 'Add inventory item'}
            </button>
          </div>
        </div>
      </form>

      {[
        { title: 'Domains', rows: domains },
        { title: 'Hosting options', rows: hosting },
      ].map((section) => (
        <div key={section.title} className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
          <h3 className="font-display font-bold">{section.title} ({section.rows.length})</h3>
          {section.rows.length === 0 && <p className="text-xs text-muted">No {section.title.toLowerCase()} added yet.</p>}
          <div className="space-y-2">
            {section.rows.map((item) => (
              <InventoryRow key={item.id} item={item} onMessage={onMessage} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function InventoryRow({
  item,
  onMessage,
}: {
  item: DomainHostingItem;
  onMessage: (m: { type: 'error' | 'success'; text: string } | null) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description);
  const [newPrice, setNewPrice] = useState(String(item.new_price ?? item.price ?? 0));
  const [renewalPrice, setRenewalPrice] = useState(String(item.renewal_price ?? item.price ?? 0));
  const [billing, setBilling] = useState(item.billing_interval);
  const [status, setStatus] = useState(item.status);
  const [active, setActive] = useState(item.is_active);
  const [notes, setNotes] = useState(item.notes);
  const [busy, setBusy] = useState(false);

  const payload = () => ({
    kind: item.kind,
    name,
    description,
    price: Number(newPrice) || 0,
    new_price: Number(newPrice) || 0,
    renewal_price: Number(renewalPrice) || 0,
    billing_interval: billing,
    status,
    is_active: active,
    notes,
    sort_order: item.sort_order,
  });

  const save = async (patch?: Record<string, unknown>) => {
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/admin/domain-hosting/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload(), ...(patch ?? {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      onMessage({ type: 'success', text: `"${name}" saved.` });
      setEditing(false);
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Remove "${item.name}" from inventory? Existing orders keep their snapshot.`)) return;
    setBusy(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/admin/domain-hosting/${item.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      onMessage({ type: 'success', text: `"${item.name}" removed.` });
      router.refresh();
    } catch (e) {
      onMessage({ type: 'error', text: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper p-3 ring-1 ring-line">
        <div className="min-w-0">
          <p className="font-semibold">
            {item.name}
            <span className="ml-2 text-xs font-semibold text-accent">
              New {formatMoney(item.new_price ?? item.price)} · Renewal {formatMoney(item.renewal_price ?? item.price)} · {BILLING_LABELS[item.billing_interval] || item.billing_interval}
            </span>
          </p>
          {(item.description || item.notes) && <p className="text-xs text-muted truncate">{[item.description, item.notes].filter(Boolean).join(' · ')}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.is_active && item.status === 'available' ? 'bg-success/10 text-success' : 'bg-ink/5 text-muted'}`}>
            {!item.is_active ? 'Disabled' : item.status === 'available' ? 'Available' : 'Unavailable'}
          </span>
          <button type="button" onClick={() => setEditing(true)} className={tinyBtn}>Edit</button>
          <button type="button" disabled={busy} onClick={() => void save({ is_active: !item.is_active })} className={tinyBtn}>
            {item.is_active ? 'Disable' : 'Enable'}
          </button>
          <button type="button" disabled={busy} onClick={() => void remove()} className={removeBtn}>Remove</button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-paper p-3 ring-1 ring-accent/40 space-y-3">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="sm:col-span-2">
          <label className={labelCls}>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>New price (₦)</label>
          <input type="number" min="0" step="0.01" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Renewal price (₦)</label>
          <input type="number" min="0" step="0.01" value={renewalPrice} onChange={(e) => setRenewalPrice(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Billing interval</label>
          <select value={billing} onChange={(e) => setBilling(e.target.value as DomainHostingItem['billing_interval'])} className={inputCls}>
            {BILLING_INTERVALS.map((b) => <option key={b} value={b}>{BILLING_LABELS[b] || b}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value as DomainHostingItem['status'])} className={inputCls}>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold sm:pt-5">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-accent" /> Enabled
        </label>
        <div className="sm:col-span-4">
          <label className={labelCls}>Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setEditing(false)} className={tinyBtn}>Cancel</button>
        <button type="button" disabled={busy} onClick={() => void save()} className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
