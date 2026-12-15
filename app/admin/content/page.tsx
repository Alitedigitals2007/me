'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type TableRow = Record<string, unknown> & { id: number };

interface TableConfig {
  label: string;
  fields: { name: string; label: string; type?: 'text' | 'select' }[];
  options?: Record<string, string[]>;
}

const TABLES: Record<string, TableConfig> = {
  blog_posts: {
    label: 'Posts',
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'slug', label: 'Slug' },
      { name: 'excerpt', label: 'Excerpt' },
      { name: 'content', label: 'Content' },
      { name: 'cover_image', label: 'Cover Image URL' },
      { name: 'tags', label: 'Tags' },
      { name: 'status', label: 'Status', type: 'select' }
    ],
    options: { status: ['draft', 'published', 'scheduled'] }
  },
  roles: {
    label: 'Roles',
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'org', label: 'Organization' },
      { name: 'start_date', label: 'Start Date' },
      { name: 'end_date', label: 'End Date' },
      { name: 'description', label: 'Description' }
    ]
  },
  certs: {
    label: 'Certifications & Awards',
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'issuer', label: 'Issuer' },
      { name: 'date', label: 'Date' },
      { name: 'credential_id', label: 'Credential ID' },
      { name: 'image_url', label: 'Image URL' },
      { name: 'type', label: 'Type', type: 'select' }
    ],
    options: { type: ['certification', 'award'] }
  }
};

export default function AdminContentPage() {
  const [data, setData] = useState<Record<string, TableRow[]>>({});
  const [loading, setLoading] = useState(true);
  const [activeTable, setActiveTable] = useState<string>('blog_posts');
  const [addError, setAddError] = useState<string>('');

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    const results: Record<string, TableRow[]> = {};
    for (const table of Object.keys(TABLES)) {
      try {
        const res = await fetch(`/api/admin/content/${table}`);
        if (res.ok) results[table] = (await res.json()) as TableRow[];
      } catch {
        results[table] = [];
      }
    }
    setData(results);
    setLoading(false);
  }

  async function addItem(table: string, values: Record<string, string>): Promise<boolean> {
    setAddError('');
    const fields = TABLES[table].fields;
    const fd = new FormData();
    fields.forEach((f) => {
      fd.append(f.name, values[f.name] || '');
    });
    fd.append('order_index', '0');

    try {
      const res = await fetch(`/api/admin/content/${table}`, { method: 'POST', body: fd });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setAddError(err?.error || 'Failed to add');
        return false;
      }
      loadAll();
      return true;
    } catch {
      setAddError('Failed to add');
      return false;
    }
  }

  async function deleteItem(table: string, id: number) {
    if (!confirm('Delete this item?')) return;
    try {
      const res = await fetch(`/api/admin/content/${table}/delete/${id}`, { method: 'POST' });
      if (res.ok) loadAll();
    } catch {
      // ignore
    }
  }

  const cfg = TABLES[activeTable];
  const items = data[activeTable] || [];

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20 text-ink">
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link href="/admin" className="text-muted hover:text-accent">
            ← Back to Admin
          </Link>
          <h1 className="font-display font-bold uppercase text-2xl mb-2">Bulk Content Manager</h1>
          <p className="text-muted">Add and delete posts, roles, certifications, and awards.</p>
        </div>
      </div>

      {/* Table selector */}
      <div className="flex flex-wrap gap-2 mb-8">
        {Object.entries(TABLES).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setActiveTable(key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTable === key
                ? 'bg-accent text-white shadow-[0_4px_12px_rgba(79,70,229,0.25)]'
                : 'bg-paper ring-1 ring-line hover:bg-accent/10 hover:text-accent'
            }`}
          >
            {cfg.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-muted">Loading…</p>}

      {!loading && (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Add form */}
          <div className="lg:col-span-4">
            <AddForm key={activeTable} cfg={cfg} table={activeTable} onAdd={addItem} error={addError} />
          </div>

          {/* List */}
          <div className="lg:col-span-8">
            <ItemList table={activeTable} cfg={cfg} items={items} onDelete={deleteItem} />
          </div>
        </div>
      )}
    </div>
  );
}

function AddForm({
  cfg,
  table,
  onAdd,
  error
}: {
  cfg: TableConfig;
  table: string;
  onAdd: (table: string, values: Record<string, string>) => Promise<boolean>;
  error: string;
}) {
  const [values, setValues] = useState<Record<string, string>>({});

  return (
    <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
      <h2 className="font-display font-bold uppercase text-lg mb-4">Add {cfg.label}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await onAdd(table, values);
          if (ok) setValues({});
        }}
        className="space-y-3"
      >
        {cfg.fields.map((f) => {
          if (f.type === 'select') {
            return (
              <div key={f.name}>
                <label className="text-xs font-semibold text-muted block mb-1">{f.label}</label>
                <select
                  value={values[f.name] || ''}
                  onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                  className="w-full rounded-xl border border-line p-2 text-sm focus:ring-accent focus:border-accent outline-none"
                >
                  <option value="">{f.label}</option>
                  {(cfg.options?.[f.name] ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            );
          }
          return (
            <div key={f.name}>
              <label className="text-xs font-semibold text-muted block mb-1">{f.label}</label>
              <input
                value={values[f.name] || ''}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                placeholder={f.label}
                className="w-full rounded-xl border border-line p-2 text-sm focus:ring-accent focus:border-accent outline-none"
              />
            </div>
          );
        })}
        <button
          type="submit"
          disabled={!values[cfg.fields[0].name]}
          className="w-full rounded-xl bg-gradient-cta text-white font-semibold py-2.5 hover:shadow-[0_8px_24px_rgba(79,70,229,0.25)] transition-all disabled:opacity-60"
        >
          Add {cfg.label}
        </button>
        {error && <p className="text-[11px] text-danger mt-2">{error}</p>}
      </form>
    </div>
  );
}

function ItemList({
  table,
  cfg,
  items,
  onDelete
}: {
  table: string;
  cfg: TableConfig;
  items: TableRow[];
  onDelete: (table: string, id: number) => void;
}) {
  return (
    <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
      <h2 className="font-display font-bold uppercase text-lg mb-4">Existing {cfg.label}</h2>
      {items.length === 0 ? (
        <p className="text-muted">No {cfg.label.toLowerCase()} yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {cfg.fields.map((f) => (
                  <th key={f.name} className="pb-2 font-semibold text-muted uppercase text-[10px] tracking-wider">
                    {f.label}
                  </th>
                ))}
                <th className="pb-2 font-semibold text-muted uppercase text-[10px] tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-line/50 hover:bg-paper transition-colors">
                  {cfg.fields.map((f) => (
                    <td key={f.name} className="py-3">
                      {String(item[f.name] || '').slice(0, 40)}
                    </td>
                  ))}
                  <td className="py-3">
                    <button
                      onClick={() => onDelete(table, item.id as number)}
                      className="text-xs font-bold text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
