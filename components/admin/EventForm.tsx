'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { slugify } from '@/lib/utils';

export interface EventFormProps {
  initial?: {
    id: number;
    title: string;
    slug: string;
    description: string;
    cover_image: string;
    start_date: string;
    start_time: string;
    end_date: string;
    end_time: string;
    location: string;
    is_featured: boolean;
    status: string;
  } | null;
}

export default function EventForm({ initial }: EventFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'create' | 'edit' | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'success' | 'error' | null }>({ text: '', kind: null });

  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    cover_image: '',
    start_date: '',
    start_time: '',
    end_date: '',
    end_time: '',
    location: '',
    is_featured: false,
    status: 'published'
  });

  useEffect(() => {
    if (initial && mode === null) {
      setMode('edit');
      setForm({
        title: initial.title ?? '',
        slug: initial.slug ?? '',
        description: initial.description ?? '',
        cover_image: initial.cover_image ?? '',
        start_date: initial.start_date ?? '',
        start_time: initial.start_time ?? '',
        end_date: initial.end_date ?? '',
        end_time: initial.end_time ?? '',
        location: initial.location ?? '',
        is_featured: initial.is_featured === true,
        status: initial.status ?? 'published'
      });
    }
  }, [initial, mode]);

  const isEdit = mode === 'edit';
  const id = initial?.id;

  const openCreate = () => {
    setMode('create');
    setForm({
      title: '', slug: '', description: '', cover_image: '', start_date: '', start_time: '',
      end_date: '', end_time: '', location: '', is_featured: false, status: 'published'
    });
    setMsg({ text: '', kind: null });
  };

  const close = () => {
    setMode(null);
    setMsg({ text: '', kind: null });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ text: '', kind: null });
    try {
      const fd = new FormData();
      fd.append('id', id ? String(id) : '');
      fd.append('title', form.title);
      fd.append('slug', form.slug || slugify(form.title));
      fd.append('description', form.description);
      fd.append('cover_image', form.cover_image);
      fd.append('start_date', form.start_date);
      fd.append('start_time', form.start_time);
      fd.append('end_date', form.end_date);
      fd.append('end_time', form.end_time);
      fd.append('location', form.location);
      fd.append('is_featured', form.is_featured ? 'on' : '');
      fd.append('status', form.status);

      const res = await fetch('/api/admin/events', { method: 'POST', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMsg({ text: data?.error || 'Save failed', kind: 'error' });
        setBusy(false);
        return;
      }
      setMsg({ text: isEdit ? 'Event updated.' : 'Event created.', kind: 'success' });
      setBusy(false);
      router.refresh();
    } catch {
      setMsg({ text: 'Save failed', kind: 'error' });
      setBusy(false);
    }
  };

  const field = (
    label: string,
    name: Extract<keyof typeof form, string>,
    type: string,
    placeholder?: string
  ) => (
    <div key={name} className="mb-3">
      <label className="block text-xs font-semibold text-muted mb-1">{label}</label>
      <input
        name={name}
        type={type}
        value={String(form[name])}
        onChange={(ev) => setForm((prev) => ({ ...prev, [name]: ev.target.value }))}
        placeholder={placeholder || ''}
        className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none transition-all"
      />
    </div>
  );

  return (
    <div className="mt-8 rounded-2xl bg-card ring-1 ring-line p-6 md:p-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-display font-bold uppercase text-xl">{isEdit ? 'Edit event' : 'Add new event'}</h2>
          <p className="text-sm text-muted">{"Fill in the event details and publish."}</p>
        </div>
        <button
          onClick={openCreate}
          disabled={mode !== null}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold border border-line bg-paper hover:bg-ink/5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mode !== null ? (isEdit ? 'Editing…' : 'Creating…') : 'Add event'}
        </button>
      </div>

      {mode !== null && (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {field('Event title *', 'title', 'text', 'e.g. Alumni Homecoming 2027')}
              {field('Slug *', 'slug', 'text', 'alumni-homecoming-2027')}
              {field('Start date *', 'start_date', 'date')}
              {field('Start time', 'start_time', 'time')}
              {field('End date', 'end_date', 'date')}
              {field('End time', 'end_time', 'time')}
              {field('Location / venue', 'location', 'text', 'e.g. Main Auditorium')}
              {field('Cover image URL', 'cover_image', 'text', 'https://...')}
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-muted mb-1">Description</label>
              <textarea
                value={form.description}
                onChange={(ev) => setForm((prev) => ({ ...prev, description: ev.target.value }))}
                rows={3}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 items-end">
              <div className="flex items-center gap-2">
                <input
                  id="is_featured"
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(ev) => setForm((prev) => ({ ...prev, is_featured: ev.target.checked }))}
                  className="rounded border-line text-accent focus:ring-accent"
                />
                <label htmlFor="is_featured" className="text-sm font-semibold text-ink">
                  Featured event
                </label>
              </div>
              <div className="flex items-end gap-2">
                <label className="text-xs font-semibold text-muted">Status</label>
                <select
                  value={form.status}
                  onChange={(ev) => setForm((prev) => ({ ...prev, status: ev.target.value }))}
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            {msg.text && (
              <div className={`rounded-lg px-3 py-2 text-sm font-medium ${
                msg.kind === 'success' ? 'bg-success/10 text-success border border-success/20' : 'bg-danger/10 text-danger border border-danger/20'
              }`}>{msg.text}</div>
            )}

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg px-5 py-2.5 text-sm font-semibold bg-accent text-white hover:bg-accent/90 disabled:opacity-60 transition-all"
              >
                {busy ? 'Saving…' : isEdit ? 'Update event' : 'Create event'}
              </button>
              <button type="button" onClick={close} disabled={busy} className="rounded-lg px-5 py-2.5 text-sm font-semibold border border-line bg-paper hover:bg-ink/5 disabled:opacity-60 transition-all">
                Cancel
              </button>
              {isEdit && (
                <a
                  href={`/events/${form.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="rounded-lg px-5 py-2.5 text-sm font-semibold border border-line bg-paper text-ink-soft hover:bg-ink/5 transition-all"
                >
                  View on site
                </a>
              )}
            </div>
          </form>
        </>
      )}
    </div>
  );
}
