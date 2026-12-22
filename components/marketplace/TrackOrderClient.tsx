'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Reveal from '@/components/site/Reveal';
import { formatMoney } from '@/lib/utils';
import type { MarketplaceOrder, OrderEvent, MarketplaceDelivery } from '@/lib/types';

type TrackedOrder = MarketplaceOrder & {
  customer_email?: string | null;
  customer_phone?: string | null;
};
type TrackedItem = MarketplaceOrder['items'][number] & {
  delivery_notes?: string | null;
  expiry_days?: number | null;
};

function humanize(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function isUrl(value: unknown): value is string {
  return typeof value === 'string' && /^(https?:\/\/|\/api\/image\/)\S+$/i.test(value);
}

function mediaKind(value: string): 'image' | 'video' | 'file' | null {
  if (!isUrl(value)) return null;
  if (/\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)(\?|#|$)/i.test(value)) return 'image';
  if (/\.(mp4|m4v|webm|mov|ogv|ogg)(\?|#|$)/i.test(value)) return 'video';
  return 'file';
}

function AnswerValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return <span className="text-muted">—</span>;
  if (typeof value === 'boolean') return <>{value ? 'Yes' : 'No'}</>;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (isUrl(text)) {
    const kind = mediaKind(text);
    return (
      <div className="space-y-2">
        {kind === 'image' && <img src={text} alt="Buyer uploaded image" className="max-h-52 w-auto rounded-lg ring-1 ring-line object-contain" />}
        {kind === 'video' && <video src={text} controls playsInline preload="metadata" className="max-h-72 w-full max-w-xl rounded-lg bg-black" />}
        <a href={text} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-accent underline">
          {kind === 'file' ? 'Open uploaded file' : 'Open full media'} ↗
        </a>
      </div>
    );
  }
  return <span className="break-words whitespace-pre-wrap">{text}</span>;
}

function DetailRows({ data, omit = [] }: { data?: Record<string, unknown> | null; omit?: string[] }) {
  if (!data) return null;
  const rows = Object.entries(data).filter(([key, value]) => !omit.includes(key) && value !== '' && value !== null && value !== undefined);
  if (!rows.length) return null;
  return (
    <dl className="space-y-2 rounded-xl bg-paper p-4 text-sm ring-1 ring-line">
      {rows.map(([key, value]) => (
        <div key={key} className="grid gap-0.5 sm:grid-cols-[150px_1fr] sm:gap-3">
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">{humanize(key)}</dt>
          <dd className="min-w-0 text-ink"><AnswerValue value={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

export default function TrackOrderClient() {
  const searchParams = useSearchParams();
  const initialTrackingId = (searchParams.get('tracking_id') ?? '').trim().toUpperCase();

  const [trackingId, setTrackingId] = useState(initialTrackingId);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [deliveries, setDeliveries] = useState<MarketplaceDelivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/marketplace/orders?tracking_id=${encodeURIComponent(id)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setOrder(data.order);
      setEvents(data.events ?? []);
      setDeliveries(data.deliveries ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load order');
      setOrder(null);
      setEvents([]);
      setDeliveries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTrackingId) void fetchOrder(initialTrackingId);
  }, [initialTrackingId, fetchOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = trackingId.trim().toUpperCase();
    if (id) void fetchOrder(id);
  };

  const statusConfig: Record<string, { label: string; color: string; icon: string }> = {
    received: { label: 'Order Received', color: 'bg-cyan-500', icon: '📥' },
    confirmed: { label: 'Payment Confirmed', color: 'bg-emerald-500', icon: '✅' },
    processing: { label: 'Processing', color: 'bg-amber-500', icon: '⚙️' },
    awaiting_info: { label: 'Awaiting Information', color: 'bg-blue-500', icon: '📋' },
    completed: { label: 'Completed', color: 'bg-emerald-600', icon: '🎉' },
    cancelled: { label: 'Cancelled', color: 'bg-red-500', icon: '❌' },
    refunded: { label: 'Refunded', color: 'bg-orange-500', icon: '💰' },
    on_hold: { label: 'On Hold', color: 'bg-gray-500', icon: '⏸️' },
  };
  const getStatusInfo = (status: string) => statusConfig[status] ?? { label: status, color: 'bg-gray-400', icon: '❓' };
  const dateLabel = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:py-18">
      <Reveal className="mb-9 text-center">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-accent">Order tracking</p>
        <h1 className="mt-2 font-display font-extrabold text-3xl md:text-4xl tracking-tight">Track Your Order</h1>
        <p className="mt-3 text-muted max-w-xl mx-auto">
          Enter your tracking ID to see your contact details, items, submitted answers, progress updates and delivery access.
        </p>
      </Reveal>

      <Reveal delay={0.08} className="mb-9">
        <form onSubmit={handleSubmit} className="max-w-lg mx-auto">
          <label htmlFor="tracking-id" className="sr-only">Tracking ID</label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-bold text-accent">AL-</span>
              <input
                id="tracking-id"
                type="text"
                value={trackingId.replace(/^AL-/i, '')}
                onChange={(e) => setTrackingId(`AL-${e.target.value.toUpperCase()}`)}
                placeholder="XXXXXXXXXX"
                className="w-full pl-14 pr-4 py-3.5 font-mono text-base bg-card ring-1 ring-line rounded-xl outline-none focus:ring-2 focus:ring-accent/50 transition-all"
                autoComplete="off"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={loading || !trackingId.trim()}
              className="rounded-xl px-6 py-3.5 text-sm font-bold bg-gradient-cta text-white shadow-card hover:opacity-90 transition disabled:opacity-50"
            >
              {loading ? 'Looking up…' : 'Track Order'}
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-muted">Your tracking ID appears on your confirmation page and receipt.</p>
        </form>
      </Reveal>

      {error && (
        <Reveal className="mb-8">
          <div role="alert" className="max-w-lg mx-auto p-4 rounded-xl bg-red-50 ring-1 ring-red-200 text-red-700 text-center text-sm font-medium">
            {error}
          </div>
        </Reveal>
      )}

      {order && (
        <div className="space-y-7">
          <Reveal delay={0.12}>
            <div className="rounded-3xl bg-card ring-1 ring-line overflow-hidden shadow-card">
              <div className="bg-gradient-cta px-6 py-5 text-white">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">Tracking ID</p>
                    <p className="font-mono font-bold text-xl">{order.tracking_id}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">Order Date</p>
                    <p className="font-medium">{dateLabel(order.created_at)}</p>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Status</p>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${getStatusInfo(order.processing_status).color} text-white`}>
                        {getStatusInfo(order.processing_status).icon} {getStatusInfo(order.processing_status).label}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ring-1 ${order.payment_status === 'completed' ? 'bg-success/10 text-success ring-success/20' : 'bg-paper text-muted ring-line'}`}>
                        Payment: {order.payment_status}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Total</p>
                    <p className="font-display font-bold text-2xl text-accent">{formatMoney(order.total)}</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {order.expected_completion_date && (
                    <div className="rounded-xl bg-accent/5 p-4 ring-1 ring-accent/15">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted">Expected Completion</p>
                      <p className="mt-1 font-semibold text-accent">{dateLabel(order.expected_completion_date)}</p>
                    </div>
                  )}
                  {order.payment_method && (
                    <div className="rounded-xl bg-paper p-4 ring-1 ring-line">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted">Payment Method</p>
                      <p className="mt-1 font-semibold capitalize">{order.payment_method.replace(/_/g, ' ')}</p>
                    </div>
                  )}
                </div>

                <div className="border-t border-line pt-5">
                  <h2 className="font-display font-bold text-lg">Customer details</h2>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-3 text-sm">
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wide text-muted">Name</dt>
                      <dd className="mt-0.5 font-medium break-words">{order.customer_name || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wide text-muted">Email</dt>
                      <dd className="mt-0.5 font-medium break-all">{order.customer_email || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wide text-muted">Phone</dt>
                      <dd className="mt-0.5 font-medium break-words">{order.customer_phone || '—'}</dd>
                    </div>
                  </dl>
                  {order.customer_data && Object.keys(order.customer_data).length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted">Additional order details</p>
                      <DetailRows data={order.customer_data} omit={['email', 'name', 'phone']} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.16}>
            <h2 className="font-display font-bold text-xl mb-3">Order Items</h2>
            <div className="space-y-3">
              {(order.items as TrackedItem[]).map((item, i) => {
                const answers = Object.entries(item.custom_data ?? {}).filter(([key, value]) =>
                  !['email', 'name', 'phone', 'ad_type_id'].includes(key) && value !== '' && value !== null && value !== undefined
                );
                const isComponent = !!item.component_type && item.component_type !== 'item';
                return (
                  <article key={`${item.listing_id}-${i}`} className="rounded-2xl bg-card ring-1 ring-line p-5 shadow-card">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        {item.listing_image ? (
                          <img src={item.listing_image} alt="" className="w-20 h-20 rounded-xl object-cover ring-1 ring-line shrink-0" />
                        ) : (
                          <div className="w-20 h-20 rounded-xl bg-paper ring-1 ring-line flex items-center justify-center text-2xl shrink-0" aria-hidden>📦</div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display font-bold leading-snug">
                            {isComponent ? (
                              <>
                                {item.component_name || item.listing_title}
                                <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                                  {item.component_type === 'package' ? 'Package' : item.component_type}
                                </span>
                              </>
                            ) : item.listing_slug ? (
                              <Link href={`/marketplace/${item.listing_slug}`} className="hover:text-accent transition-colors">{item.listing_title}</Link>
                            ) : item.listing_title}
                          </h3>
                          {isComponent && <p className="text-xs text-muted mt-0.5">{item.listing_title}{item.package_name && item.component_type !== 'package' ? ` · ${item.package_name}` : ''}</p>}
                          <p className="text-sm text-muted mt-1 capitalize">
                            {(item.component_type && item.component_type !== 'item' ? item.component_type : item.listing_type?.replace(/_/g, ' '))} · Qty {item.quantity}
                            {item.billing_interval && item.billing_interval !== 'one-time' ? ` · ${item.billing_interval}` : ''}
                          </p>
                          <p className="text-xs text-muted mt-0.5">{item.quantity} × {formatMoney(item.unit_price)}</p>
                          {Array.isArray(item.addons) && item.addons.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.addons.map((addon, ai) => {
                                const label = typeof addon === 'string' ? addon : addon.title;
                                const price = typeof addon === 'string' ? 0 : Number(addon.price) || 0;
                                return (
                                  <span key={`${label}-${ai}`} className="rounded-full bg-accent/8 px-2.5 py-1 text-[11px] font-semibold text-accent ring-1 ring-accent/15">
                                    + {label}{price > 0 ? ` · ${formatMoney(price)}` : ''}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className="font-display font-bold text-lg text-accent">{formatMoney(item.total_price)}</p>
                      </div>
                    </div>

                    {answers.length > 0 && !isComponent && (
                      <div className="mt-4 border-t border-line pt-4">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-muted mb-2">Your submitted answers</h4>
                        <dl className="space-y-2.5 rounded-xl bg-paper p-4 ring-1 ring-line text-sm">
                          {answers.map(([key, value]) => (
                            <div key={key} className="grid gap-1 sm:grid-cols-[160px_1fr] sm:gap-3">
                              <dt className="text-xs font-bold uppercase tracking-wide text-muted">{humanize(key)}</dt>
                              <dd className="min-w-0"><AnswerValue value={value} /></dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}

                    {!isComponent && (item.delivery_method || item.delivery_notes) && (
                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                        {item.delivery_method && <span>Delivery: <strong className="text-ink capitalize">{String(item.delivery_method).replace(/_/g, ' ')}</strong></span>}
                        {item.delivery_notes && <span>Notes: <strong className="text-ink">{item.delivery_notes}</strong></span>}
                        {item.expiry_days != null && <span>Access: <strong className="text-ink">{item.expiry_days} days</strong></span>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <div className="mt-3 rounded-2xl bg-card ring-1 ring-line p-5 shadow-card">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatMoney(order.subtotal)}</dd></div>
                {Number(order.discount_amount) > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt>
                    <dd>−{formatMoney(order.discount_amount)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-line pt-3 font-display text-xl font-bold">
                  <dt>Order Total</dt>
                  <dd className="text-accent">{formatMoney(order.total)}</dd>
                </div>
              </dl>
            </div>
          </Reveal>

          <Reveal delay={0.2}>
            <h2 className="font-display font-bold text-xl mb-3">Progress Timeline</h2>
            <div className="relative">
              <div className="absolute left-5 top-2 bottom-2 w-0.5 bg-line" aria-hidden />
              {events.map((event, i) => {
                const info = getStatusInfo(event.status);
                const isCurrent = i === events.length - 1;
                return (
                  <div key={event.id} className="relative pl-14 pb-5 last:pb-0">
                    <div className={`absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-card ring-2 z-10 ${isCurrent ? 'ring-accent' : 'ring-line'}`}>
                      <span className="text-lg" aria-hidden>{info.icon}</span>
                    </div>
                    <div className="rounded-xl bg-card ring-1 ring-line p-4 shadow-card">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div>
                          <p className="font-semibold text-ink">{event.title}</p>
                          {event.description && <p className="text-sm text-muted mt-1">{event.description}</p>}
                        </div>
                        <time className="text-xs text-muted whitespace-nowrap">
                          {new Date(event.created_at).toLocaleString('en-NG', {
                            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                          })}
                        </time>
                      </div>
                    </div>
                  </div>
                );
              })}
              {events.length === 0 && <p className="py-8 text-center text-muted">No timeline events yet.</p>}
            </div>
          </Reveal>

          {deliveries.length > 0 && (
            <Reveal delay={0.24}>
              <h2 className="font-display font-bold text-xl mb-3">Digital Delivery</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {deliveries.map((delivery) => (
                  <div key={delivery.access_token} className="rounded-2xl bg-card ring-1 ring-line p-5 shadow-card">
                    <p className="font-display font-bold">Delivery Access</p>
                    <p className="text-sm text-muted mt-1 capitalize">Type: {String(delivery.delivery_type).replace(/_/g, ' ')}</p>
                    {delivery.expires_at && (
                      <p className="text-sm text-muted mt-1">Expires: {dateLabel(delivery.expires_at)}</p>
                    )}
                    <p className="text-xs text-muted mt-1">Downloads: {delivery.download_count} / {delivery.max_downloads ?? '∞'}</p>
                    <a
                      href={`/api/marketplace/delivery?token=${delivery.access_token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-gradient-cta px-4 py-2.5 text-sm font-bold text-white shadow-card hover:opacity-90 transition"
                    >
                      Access Delivery ↗
                    </a>
                  </div>
                ))}
              </div>
            </Reveal>
          )}

          <Reveal delay={0.28}>
            <div className="rounded-2xl bg-gradient-to-r from-accent/8 to-cyan-accent/10 ring-1 ring-line p-6 text-center">
              <h2 className="font-display font-bold text-lg">Need help?</h2>
              <p className="text-muted text-sm mt-1.5 mb-4">
                Contact support with your tracking ID: <span className="font-mono font-bold text-ink">{order.tracking_id}</span>
              </p>
              <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl bg-gradient-cta px-5 py-2.5 text-sm font-bold text-white shadow-card hover:opacity-90 transition">
                Contact Support →
              </Link>
            </div>
          </Reveal>
        </div>
      )}
    </div>
  );
}
