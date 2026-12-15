'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CertItem } from '@/lib/types';
import ImageUploader from '@/components/admin/ImageUploader';
import ActionButton from '@/components/admin/ActionButton';
import CinematicImage from '@/components/site/CinematicImage';
import { Badge, EmptyState, Panel, ui } from '@/components/app/UiKit';

type CertType = 'certification' | 'award';

export default function CertManager({
  items,
  initialType = 'certification'
}: {
  items: CertItem[];
  initialType?: CertType;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<CertType>(initialType);
  const [formType, setFormType] = useState<CertType>(initialType);
  const [editing, setEditing] = useState<CertItem | null>(null);
  const [formNonce, setFormNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const certs = useMemo(() => items.filter((c) => c.type === 'certification'), [items]);
  const awards = useMemo(() => items.filter((c) => c.type === 'award'), [items]);
  const shown = tab === 'certification' ? certs : awards;

  function switchTab(next: CertType) {
    setTab(next);
    setFormType(next);
    setEditing(null);
    setError('');
    setFormNonce((n) => n + 1);
  }

  function startEdit(item: CertItem) {
    setEditing(item);
    setFormType(item.type === 'award' ? 'award' : 'certification');
    setTab(item.type === 'award' ? 'award' : 'certification');
    setError('');
    setFormNonce((n) => n + 1);
    document.getElementById('cert-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fd = new FormData(e.currentTarget);
    fd.set('type', formType);
    try {
      const res = await fetch(
        editing ? `/api/admin/content/certs/edit/${editing.id}` : '/api/admin/content/certs',
        { method: 'POST', body: fd }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Save failed');
      setEditing(null);
      setFormNonce((n) => n + 1);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
    setBusy(false);
  }

  const inputCls = ui.input;
  const labelCls = 'block text-xs font-semibold text-muted mb-1';

  const bulkLines = bulkText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  function parseBulkLine(line: string) {
    const parts = (line.includes('|') ? line.split('|') : line.split(',')).map((p) => p.trim());
    const [title = '', issuer = '', date = '', credential_id = '', type = '', image_url = ''] = parts;
    return { title, issuer, date, credential_id, type: type || tab, image_url };
  }

  async function importBulk() {
    if (!bulkLines.length) {
      setBulkMsg({ ok: false, text: 'Paste at least one line first.' });
      return;
    }
    setBulkBusy(true);
    setBulkMsg(null);
    try {
      const res = await fetch('/api/admin/content/certs/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: bulkLines.map(parseBulkLine), defaultType: tab })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Import failed');
      const skippedTxt =
        data.skipped?.length > 0
          ? ` Skipped ${data.skipped.length}: ${data.skipped.map((s: { index: number; reason: string }) => `line ${s.index} (${s.reason})`).join(', ')}.`
          : '';
      setBulkMsg({ ok: true, text: `Imported ${data.inserted} item${data.inserted === 1 ? '' : 's'} successfully.${skippedTxt}` });
      if (data.inserted > 0) setBulkText('');
      router.refresh();
    } catch (err) {
      setBulkMsg({ ok: false, text: err instanceof Error ? err.message : 'Import failed' });
    }
    setBulkBusy(false);
  }

  async function onBulkFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setBulkText(await file.text());
      setShowBulk(true);
    } catch {
      setBulkMsg({ ok: false, text: 'Could not read that file.' });
    }
    e.target.value = '';
  }

  return (
    <div className="space-y-6">
      {/* Type tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'certification' as CertType, label: 'Certifications', count: certs.length, publicHref: '/certifications' },
            { key: 'award' as CertType, label: 'Awards', count: awards.length, publicHref: '/certifications#awards' }
          ] as const
        ).map((t) => (
          <div key={t.key} className="inline-flex items-center">
            <button
              type="button"
              onClick={() => switchTab(t.key)}
              aria-pressed={tab === t.key}
              className={`rounded-l-full px-5 py-2.5 text-sm font-semibold transition-all ${
                tab === t.key
                  ? 'bg-gradient-cta text-white shadow-[0_6px_18px_rgba(79,70,229,0.35)]'
                  : 'bg-card text-muted ring-1 ring-line hover:text-ink'
              }`}
            >
              {t.key === 'certification' ? '🏅' : '🏆'} {t.label} ({t.count})
            </button>
            <Link
              href={t.publicHref}
              target="_blank"
              rel="noopener noreferrer"
              title="View on public page"
              aria-label={`View ${t.label.toLowerCase()} on the public page`}
              className={`rounded-r-full px-3 py-2.5 text-sm transition-all ${
                tab === t.key ? 'bg-accent-2/90 text-white' : 'bg-card text-muted ring-1 ring-line hover:text-accent'
              }`}
            >
              ↗
            </Link>
          </div>
        ))}
        <p className="text-xs text-muted">
          These appear on <Link href="/certifications" className="font-semibold text-accent hover:underline">/certifications</Link> and the About page.
        </p>
      </div>

      {/* Bulk import */}
      <div className="overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-line">
        <button
          type="button"
          onClick={() => setShowBulk((v) => !v)}
          aria-expanded={showBulk}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-paper"
        >
          <span className="font-display text-sm font-bold">
            📥 Bulk import {tab === 'award' ? 'awards' : 'certifications'}
            <span className="ml-2 text-xs font-medium normal-case text-muted">paste lines or load a .txt/.csv file</span>
          </span>
          <span className={`text-muted transition-transform duration-300 ${showBulk ? 'rotate-180' : ''}`} aria-hidden>⌄</span>
        </button>

        {showBulk && (
          <div className="space-y-4 border-t border-line/70 p-5">
            <p className="text-xs leading-relaxed text-muted">
              One item per line — <span className="font-mono font-semibold text-ink">Title | Issuer | Date | Credential ID | Type | Image URL</span>
              <br />
              Only <span className="font-semibold text-ink">Title</span> and <span className="font-semibold text-ink">Issuer</span> are required; the rest can be left empty.
              Type is <span className="font-mono">certification</span> or <span className="font-mono">award</span> (blank = current tab). Commas also work instead of pipes.
            </p>

            <label htmlFor="cert-bulk-text" className={labelCls}>Items to import</label>
            <textarea
              id="cert-bulk-text"
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={7}
              spellCheck={false}
              placeholder={'AWS Certified Cloud Practitioner | Amazon Web Services | 2025 | ABC123 | certification |\nBest Graduating Student | University of Ibadan | 2024 | | award |'}
              className={`${inputCls} font-mono text-xs leading-relaxed`}
            />

            {bulkMsg && (
              <p
                role="status"
                className={`rounded-xl px-4 py-3 text-sm font-medium ${bulkMsg.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}
              >
                {bulkMsg.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={importBulk} disabled={bulkBusy || !bulkLines.length} className={`${ui.btn} disabled:opacity-60`}>
                {bulkBusy ? 'Importing…' : `Import ${bulkLines.length} item${bulkLines.length === 1 ? '' : 's'}`}
              </button>
              <label className={`${ui.iconBtn} cursor-pointer focus-within:ring-2 focus-within:ring-accent`}>
                📄 Load .txt / .csv file
                <input type="file" accept=".txt,.csv,text/plain,text/csv" aria-label="Load bulk import file" className="sr-only" onChange={onBulkFile} />
              </label>
              <button
                type="button"
                onClick={() =>
                  setBulkText(
                    `AWS Certified Cloud Practitioner | Amazon Web Services | 2025 | ABC123 | certification |\nBest Graduating Student | University of Ibadan | 2024 | | award |`
                  )
                }
                className={ui.iconBtn}
              >
                Insert sample
              </button>
              {bulkText && (
                <button type="button" onClick={() => { setBulkText(''); setBulkMsg(null); }} className="text-xs font-semibold text-danger hover:underline">
                  Clear
                </button>
              )}
            </div>
            <p className="text-[11px] text-muted">
              Tip: use the single-add form above when each item needs its own uploaded logo; bulk import takes image URLs.
            </p>
          </div>
        )}
      </div>

      {/* Add / edit form */}
      <div id="cert-form-panel" className="scroll-mt-24">
        <Panel
          title={editing ? `Edit ${editing.type === 'award' ? 'award' : 'certification'}` : `Add a ${tab === 'award' ? 'new award' : 'new certification'}`}
          subtitle={editing ? 'Update the details and save changes.' : 'It goes live on the public page immediately after saving.'}
          actions={
            editing ? (
              <button
                type="button"
                onClick={() => { setEditing(null); setFormNonce((n) => n + 1); }}
                className={ui.btnGhost}
              >
                Cancel edit
              </button>
            ) : undefined
          }
        >
          <form key={formNonce} onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger sm:col-span-2" role="alert">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="cert-title" className={labelCls}>Title *</label>
              <input id="cert-title" name="title" required defaultValue={editing?.title || ''} placeholder={tab === 'award' ? 'e.g. Best Graduating Student' : 'e.g. AWS Certified Cloud Practitioner'} className={inputCls} />
            </div>
            <div>
              <label htmlFor="cert-issuer" className={labelCls}>Issuer *</label>
              <input id="cert-issuer" name="issuer" required defaultValue={editing?.issuer || ''} placeholder="e.g. Amazon Web Services" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cert-date" className={labelCls}>Date</label>
              <input id="cert-date" name="date" defaultValue={editing?.date || ''} placeholder="e.g. 2025 or Mar 2025" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cert-credential" className={labelCls}>Credential ID (optional)</label>
              <input id="cert-credential" name="credential_id" defaultValue={editing?.credential_id || ''} placeholder="Shown publicly if filled" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cert-type" className={labelCls}>Type</label>
              <select
                id="cert-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as CertType)}
                className={inputCls}
              >
                <option value="certification">🏅 Certification</option>
                <option value="award">🏆 Award</option>
              </select>
            </div>
            <div>
              <label htmlFor="cert-order" className={labelCls}>Order</label>
              <input id="cert-order" name="order_index" type="number" defaultValue={editing?.order_index ?? items.length} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <ImageUploader
                key={`img-${editing?.id ?? 'new'}-${formNonce}`}
                name="image_url"
                label="Logo / image (optional)"
                folder="certs"
                defaultValue={editing?.image_url || ''}
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className={`${ui.btn} disabled:opacity-60`}>
                {busy ? 'Saving…' : editing ? 'Save changes' : `Add ${formType === 'award' ? 'award' : 'certification'}`}
              </button>
            </div>
          </form>
        </Panel>
      </div>

      {/* List */}
      <Panel
        title={`All ${tab === 'certification' ? 'certifications' : 'awards'}`}
        subtitle={`${shown.length} item${shown.length === 1 ? '' : 's'} · shown in this order on the public page`}
      >
        {shown.length === 0 ? (
          <EmptyState
            icon={tab === 'award' ? '🏆' : '🏅'}
            title={`No ${tab === 'award' ? 'awards' : 'certifications'} yet`}
            hint={`Use the form above to add your first ${tab === 'award' ? 'award' : 'certification'} — it appears on /certifications instantly.`}
          />
        ) : (
          <div className="space-y-3">
            {shown.map((c) => (
              <div
                key={c.id}
                className="group flex flex-wrap items-center gap-4 rounded-2xl bg-paper p-4 ring-1 ring-line transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card hover:ring-accent/40"
              >
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-card ring-1 ring-line">
                  <CinematicImage
                    src={c.image_url}
                    alt={c.title}
                    hoverZoom={false}
                    fallback={
                      <span className="font-display text-xl font-extrabold text-accent/50">
                        {(c.title || '?').trim().slice(0, 2).toUpperCase()}
                      </span>
                    }
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold">{c.title}</p>
                  <p className="truncate text-xs text-muted">
                    {c.issuer}
                    {c.date ? ` · ${c.date}` : ''}
                    {c.credential_id ? <span className="font-mono"> · ID: {c.credential_id}</span> : null}
                  </p>
                </div>
                <Badge tone={c.type === 'award' ? 'accent' : 'cyan'}>{c.type === 'award' ? '🏆 Award' : '🏅 Certification'}</Badge>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    aria-label={`Edit ${c.title}`}
                    className={ui.iconBtn}
                  >
                    Edit
                  </button>
                  <ActionButton
                    url={`/api/admin/content/certs/delete/${c.id}`}
                    label="Delete"
                    tone="danger"
                    confirmText={`Delete "${c.title}"? This removes it from the public page.`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
