'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Panel, ui } from '@/components/app/UiKit';

type NotificationType = 'affiliate' | 'writer' | 'user';
type NotificationKind = 'notification' | 'task';

interface NotificationRow {
  id: number;
  type: NotificationType;
  kind: NotificationKind;
  recipient_id: string;
  sender_id: number;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

interface Recipient {
  id: string;
  name: string;
  email: string;
}

const TYPE_LABELS: Record<NotificationType, string> = {
  affiliate: 'Affiliate',
  writer: 'Writer',
  user: 'Customer',
};

const EMPTY_FORM = (type: NotificationType, recipient = ''): {
  type: NotificationType;
  kind: NotificationKind;
  recipient_id: string;
  title: string;
  body: string;
} => ({ type, kind: 'notification', recipient_id: recipient, title: '', body: '' });

export default function NotificationsManager({
  initialType = 'affiliate',
  initialRecipient = '',
}: {
  initialType?: NotificationType;
  initialRecipient?: string;
}) {
  const [form, setForm] = useState(() => EMPTY_FORM(initialType, initialRecipient));
  const [filter, setFilter] = useState<{ type: 'all' | NotificationType; recipient_id: string }>({
    type: initialType,
    recipient_id: initialRecipient,
  });
  const [appliedFilter, setAppliedFilter] = useState(filter);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchNotifications = useCallback(async (nextFilter: { type: 'all' | NotificationType; recipient_id: string }) => {
    setLoading(true);
    setError('');
    const query = new URLSearchParams();
    if (nextFilter.type !== 'all') query.set('type', nextFilter.type);
    if (nextFilter.recipient_id.trim()) query.set('recipient_id', nextFilter.recipient_id.trim());
    try {
      const res = await fetch(`/api/admin/notifications?${query.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to load notifications');
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications(appliedFilter);
  }, [appliedFilter, fetchNotifications]);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/notifications/recipients?type=${form.type}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active) setRecipients(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setRecipients([]);
      });
    return () => {
      active = false;
    };
  }, [form.type]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.recipient_id.trim() || !form.title.trim() || !form.body.trim()) {
      setError('Choose a recipient and fill in both the title and the message.');
      return;
    }
    setSending(true);
    try {
      const recipientId = form.recipient_id.trim();
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: form.type,
          kind: form.kind,
          recipient_id: recipientId,
          title: form.title.trim(),
          body: form.body.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to send');
      const nextFilter = { type: form.type, recipient_id: recipientId.toLowerCase() };
      setForm((prev) => ({ ...prev, title: '', body: '' }));
      setNotice(`${form.kind === 'task' ? 'Task' : 'Notification'} sent to ${TYPE_LABELS[form.type].toLowerCase()} ${recipientId}.`);
      setFilter(nextFilter);
      setAppliedFilter({ ...nextFilter });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  async function toggleRead(n: NotificationRow) {
    setBusyId(n.id);
    setError('');
    try {
      const res = await fetch(`/api/admin/notifications/${n.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: !n.read }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to update notification');
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? (data as NotificationRow) : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notification');
    } finally {
      setBusyId(null);
    }
  }

  async function removeNotification(n: NotificationRow) {
    if (!window.confirm('Delete this notification for the recipient too?')) return;
    setBusyId(n.id);
    setError('');
    try {
      const res = await fetch(`/api/admin/notifications/${n.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to delete notification');
      }
      setNotifications((prev) => prev.filter((item) => item.id !== n.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete notification');
    } finally {
      setBusyId(null);
    }
  }

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <Panel
        title="Compose"
        subtitle="Send a notification or an actionable task to an affiliate, writer or customer."
      >
        <form onSubmit={handleSubmit} className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted">Recipient type</span>
              <select
                value={form.type}
                onChange={(e) => {
                  const nextType = e.target.value as NotificationType;
                  setForm((prev) => ({ ...prev, type: nextType, recipient_id: '' }));
                  setRecipients([]);
                }}
                className={ui.input}
              >
                <option value="affiliate">Affiliate</option>
                <option value="writer">Writer</option>
                <option value="user">Customer (user)</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted">Kind</span>
              <select
                value={form.kind}
                onChange={(e) => setForm((prev) => ({ ...prev, kind: e.target.value as NotificationKind }))}
                className={ui.input}
              >
                <option value="notification">Notification</option>
                <option value="task">Task</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted">
                Recipient {recipients.length > 0 ? `(${recipients.length})` : ''}
              </span>
              <input
                list="notification-recipients"
                type="text"
                value={form.recipient_id}
                onChange={(e) => setForm((prev) => ({ ...prev, recipient_id: e.target.value }))}
                placeholder={form.type === 'user' ? 'customer@email.com' : `Select ${form.type} ID or email`}
                className={ui.input}
                autoComplete="off"
              />
              <datalist id="notification-recipients">
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name ? `${r.name}${r.email ? ` — ${r.email}` : ''}` : r.email}
                  </option>
                ))}
              </datalist>
            </label>
          </div>

          {recipients.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {recipients.slice(0, 40).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, recipient_id: r.id }))}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ring-1 transition-all ${
                    form.recipient_id === r.id
                      ? 'bg-accent text-white ring-accent'
                      : 'bg-paper text-ink-soft ring-line hover:ring-accent/40'
                  }`}
                >
                  {r.name || r.email}
                  {r.email && r.name ? ` · ${r.email}` : ''}
                </button>
              ))}
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted">Title</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={form.kind === 'task' ? 'e.g. Upload your payout invoice' : 'Short headline'}
              maxLength={160}
              className={ui.input}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted">Message</span>
            <textarea
              rows={4}
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              placeholder="Write the notification or task details…"
              maxLength={2000}
              className={ui.input}
            />
          </label>

          {error && (
            <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger ring-1 ring-danger/25">{error}</p>
          )}
          {notice && (
            <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-500/25">{notice}</p>
          )}

          <div className="flex items-center gap-3">
            <button type="submit" disabled={sending} className={ui.btn}>
              {sending ? 'Sending…' : form.kind === 'task' ? 'Send task' : 'Send notification'}
            </button>
            <button
              type="button"
              onClick={() => setForm(EMPTY_FORM(form.type))}
              disabled={sending}
              className={ui.btnGhost}
            >
              Clear
            </button>
          </div>
        </form>
      </Panel>

      <Panel
        title="Sent notifications & tasks"
        subtitle={`${notifications.length} shown${unread > 0 ? ` · ${unread} unread` : ''}`}
        actions={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedFilter({ ...filter });
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <select
              value={filter.type}
              onChange={(e) => setFilter((prev) => ({ ...prev, type: e.target.value as 'all' | NotificationType }))}
              className="rounded-xl bg-paper px-3 py-2 text-xs font-semibold ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
              aria-label="Filter by recipient type"
            >
              <option value="all">All types</option>
              <option value="affiliate">Affiliates</option>
              <option value="writer">Writers</option>
              <option value="user">Customers</option>
            </select>
            <input
              type="text"
              value={filter.recipient_id}
              onChange={(e) => setFilter((prev) => ({ ...prev, recipient_id: e.target.value }))}
              placeholder="Recipient ID / email"
              className="w-40 rounded-xl bg-paper px-3 py-2 text-xs ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
              aria-label="Filter by recipient"
            />
            <button type="submit" className={ui.iconBtn}>
              Filter
            </button>
            {(filter.type !== 'all' || filter.recipient_id) && (
              <button
                type="button"
                onClick={() => {
                  const reset = { type: 'all' as const, recipient_id: '' };
                  setFilter(reset);
                  setAppliedFilter(reset);
                }}
                className={ui.iconBtn}
              >
                Reset
              </button>
            )}
          </form>
        }
      >
        {loading ? (
          <p className="py-6 text-center text-sm text-muted">Loading notifications…</p>
        ) : notifications.length === 0 ? (
          <p className="rounded-xl bg-paper px-4 py-8 text-center text-sm text-muted ring-1 ring-line">
            No notifications match this filter yet.
          </p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <article
                key={n.id}
                className={`rounded-2xl bg-paper p-4 ring-1 transition-all ${
                  n.read ? 'ring-line' : 'border-l-4 border-accent ring-accent/30'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={n.kind === 'task' ? 'warning' : 'accent'}>{n.kind === 'task' ? 'Task' : 'Notification'}</Badge>
                    <Badge tone="neutral">{TYPE_LABELS[n.type] ?? n.type}</Badge>
                    <span className="text-xs font-semibold text-ink-soft">To: {n.recipient_id}</span>
                    {!n.read && <Badge tone="warning">Unread</Badge>}
                  </div>
                  <time className="text-[11px] font-medium text-muted" dateTime={n.created_at}>
                    {new Date(n.created_at).toLocaleString()}
                  </time>
                </div>
                <h3 className="mt-2 font-display text-base font-bold">{n.title}</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{n.body}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => void toggleRead(n)}
                    className={ui.iconBtn}
                  >
                    {busyId === n.id ? 'Saving…' : n.read ? 'Mark unread' : 'Mark read'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => void removeNotification(n)}
                    className={ui.dangerBtn}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
