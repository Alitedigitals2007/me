'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/app/UiKit';

interface NotificationRow {
  id: number;
  type: string;
  kind: 'notification' | 'task';
  recipient_id: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

export default function NotificationsPanel() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      const data = await res.json();
      if (res.status === 401) {
        throw new Error('Sign in to view your notifications.');
      }
      if (!res.ok) throw new Error(data?.error || 'Failed to load notifications');
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(n: NotificationRow) {
    setBusyId(n.id);
    setError('');
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: n.id, read: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to update notification');
      setItems((prev) => prev.map((item) => (item.id === n.id ? (data as NotificationRow) : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notification');
    } finally {
      setBusyId(null);
    }
  }

  const unread = items.filter((n) => !n.read).length;

  if (loading) {
    return <p className="py-4 text-sm text-muted">Loading notifications…</p>;
  }

  if (error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger ring-1 ring-danger/25">
        <span>{error}</span>
        <button type="button" onClick={() => void load()} className="text-xs font-bold underline">
          Try again
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-muted ring-1 ring-line">
        No notifications yet. Tasks and messages from the ALITE team will appear here.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted">
          {items.length} message{items.length === 1 ? '' : 's'}
          {unread > 0 ? ` · ${unread} unread` : ' · all read'}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink-soft ring-1 ring-line hover:ring-accent/40"
        >
          Refresh
        </button>
      </div>
      {items.map((n) => (
        <article
          key={n.id}
          className={`rounded-2xl bg-paper p-4 ring-1 transition-all ${
            n.read ? 'ring-line' : 'border-l-4 border-accent ring-accent/30'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={n.kind === 'task' ? 'warning' : 'accent'}>
                {n.kind === 'task' ? 'Task' : 'Notification'}
              </Badge>
              {!n.read && <Badge tone="warning">New</Badge>}
            </div>
            <time className="text-[11px] font-medium text-muted" dateTime={n.created_at}>
              {new Date(n.created_at).toLocaleString()}
            </time>
          </div>
          <h3 className="mt-2 font-display text-base font-bold">{n.title}</h3>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{n.body}</p>
          {!n.read && (
            <button
              type="button"
              disabled={busyId === n.id}
              onClick={() => void markRead(n)}
              className="mt-3 rounded-full bg-accent/10 px-3.5 py-1.5 text-xs font-bold text-accent ring-1 ring-accent/25 hover:bg-accent/15 disabled:opacity-50"
            >
              {busyId === n.id ? 'Saving…' : 'Mark as read'}
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
