'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Reveal from '@/components/site/Reveal';
import { formatMoney } from '@/lib/utils';
import type { MarketplaceOrder, OrderEvent, MarketplaceDelivery } from '@/lib/types';

export default function TrackOrderClient() {
  const searchParams = useSearchParams();
  const initialTrackingId = searchParams.get('tracking_id') ?? '';

  const [trackingId, setTrackingId] = useState(initialTrackingId);
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [deliveries, setDeliveries] = useState<MarketplaceDelivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTrackingId) {
      fetchOrder(initialTrackingId);
    }
  }, [initialTrackingId]);

  const fetchOrder = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/marketplace/orders?tracking_id=${encodeURIComponent(id)}`);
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
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trackingId.trim()) {
      fetchOrder(trackingId.trim());
    }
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

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:py-20">
      <Reveal className="mb-10 text-center">
        <h1 className="font-display font-extrabold text-3xl md:text-4xl tracking-tight">Track Your Order</h1>
        <p className="mt-3 text-muted max-w-xl mx-auto">Enter your tracking ID to see real-time status and delivery information.</p>
      </Reveal>

      {/* Search Form */}
      <Reveal delay={0.1} className="mb-10">
        <form onSubmit={handleSubmit} className="max-w-md mx-auto">
          <div className="relative">
            <input
              type="text"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
              placeholder="AL-XXXXXXXXXX"
              className="w-full px-6 py-4 pl-14 text-lg font-mono bg-white ring-2 ring-amber-200 rounded-xl outline-none focus:ring-amber-400 focus:ring-2 transition-all"
              autoComplete="off"
              autoFocus
            />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500 font-bold text-lg">AL-</span>
          </div>
          <button
            type="submit"
            disabled={loading || !trackingId.trim()}
            className="mt-4 w-full py-3.5 rounded-xl text-base font-bold bg-gradient-to-r from-amber-500 to-amber-600 text-white disabled:opacity-50 hover:from-amber-600 hover:to-amber-700 transition-all shadow-[0_4px_12px_rgba(245,158,11,0.3)]"
          >
            {loading ? 'Looking up…' : 'Track Order'}
          </button>
        </form>
      </Reveal>

      {error && (
        <Reveal className="mb-8">
          <div className="max-w-md mx-auto p-4 rounded-xl bg-red-50 ring-1 ring-red-200 text-red-700 text-center">
            {error}
          </div>
        </Reveal>
      )}

      {order && (
        <>
          {/* Order Header */}
          <Reveal delay={0.15} className="mb-8">
            <div className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden shadow-lg">
              <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-5 text-white">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-widest opacity-90">Tracking ID</p>
                    <p className="font-mono font-bold text-xl">{order.tracking_id}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold uppercase tracking-widest opacity-90">Order Date</p>
                    <p className="font-medium">{new Date(order.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted">Status</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${getStatusInfo(order.processing_status).color} text-white`}>
                        {getStatusInfo(order.processing_status).icon} {getStatusInfo(order.processing_status).label}
                      </span>
                      {order.payment_status !== 'completed' && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-amber-100 text-amber-700">
                          Payment: {order.payment_status}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted">Total</p>
                    <p className="font-display font-bold text-2xl text-amber-600">{formatMoney(order.total)}</p>
                  </div>
                </div>

                {order.expected_completion_date && (
                  <div className="rounded-lg bg-amber-50 p-4 ring-1 ring-amber-100">
                    <p className="text-sm text-muted">Expected Completion</p>
                    <p className="font-semibold text-amber-700">{new Date(order.expected_completion_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                )}

                {order.customer_name && (
                  <div className="border-t border-amber-100 pt-4">
                    <p className="text-sm text-muted">Customer</p>
                    <p className="font-medium">{order.customer_name}</p>
                  </div>
                )}
              </div>
            </div>
          </Reveal>

          {/* Items */}
          <Reveal delay={0.2} className="mb-8">
            <h2 className="font-display font-bold text-xl mb-4">Order Items</h2>
            <div className="rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
              {order.items.map((item, i) => (
                <div key={i} className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 ${i > 0 ? 'border-t border-amber-100' : ''}`}>
                  <div className="flex items-center gap-4 flex-1">
                    <img src={item.listing_image ?? '/placeholder.svg'} alt="" className="w-16 h-16 rounded-lg object-cover" />
                    <div>
                      <p className="font-semibold">{item.listing_title}</p>
                      <p className="text-sm text-muted">{item.listing_type} • Qty: {item.quantity}</p>
                      {(item.addons?.length ?? 0) > 0 && (
                        <p className="text-xs text-muted mt-1">
                          + {(item.addons as Array<string | { title: string }>).map((a) => (typeof a === 'string' ? a : a.title)).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display font-bold text-amber-600">{formatMoney(item.total_price)}</p>
                    <p className="text-xs text-muted">{item.quantity} × {formatMoney(item.unit_price)}</p>
                  </div>
                </div>
              ))}
              <div className="bg-amber-50 px-6 py-4 border-t border-amber-100">
                <div className="flex justify-between text-lg font-bold">
                  <span>Order Total</span>
                  <span className="text-amber-600">{formatMoney(order.total)}</span>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Timeline */}
          <Reveal delay={0.25} className="mb-8">
            <h2 className="font-display font-bold text-xl mb-4">Progress Timeline</h2>
            <div className="relative">
              <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-amber-100" aria-hidden />
              {events.map((event, i) => {
                const info = getStatusInfo(event.status);
                const isCurrent = i === events.length - 1;
                return (
                  <div key={event.id} className="relative pl-14 pb-8 last:pb-0">
                    <div className="absolute left-0 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-white ring-2 ring-amber-200 z-10">
                      <span className={`text-lg ${isCurrent ? 'ring-2 ring-amber-500 ring-offset-2' : ''}`}>{info.icon}</span>
                    </div>
                    <div className="rounded-xl bg-white ring-1 ring-amber-100 p-5 hover:ring-amber-300 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-ink">{event.title}</p>
                          {event.description && <p className="text-sm text-muted mt-1">{event.description}</p>}
                        </div>
                        <time className="text-xs text-muted whitespace-nowrap shrink-0">
                          {new Date(event.created_at).toLocaleString('en-NG', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                      </div>
                    </div>
                  </div>
                );
              })}
              {events.length === 0 && (
                <div className="text-center py-12 text-muted">No timeline events yet</div>
              )}
            </div>
          </Reveal>

          {/* Deliveries */}
          {deliveries.length > 0 && (
            <Reveal delay={0.3} className="mb-8">
              <h2 className="font-display font-bold text-xl mb-4">Digital Delivery</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {deliveries.map((delivery) => (
                  <div key={delivery.access_token} className="rounded-xl bg-white ring-1 ring-amber-100 p-5 hover:ring-amber-300 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">Delivery Access</p>
                        <p className="text-sm text-muted mt-1">Type: {delivery.delivery_type}</p>
                        {delivery.expires_at && (
                          <p className="text-sm text-muted mt-1">Expires: {new Date(delivery.expires_at).toLocaleDateString()}</p>
                        )}
                        <p className="text-xs text-muted mt-1">Downloads: {delivery.download_count} / {delivery.max_downloads ?? '∞'}</p>
                      </div>
                      <a
                        href={`/api/marketplace/delivery?token=${delivery.access_token}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 transition-all shadow-[0_4px_12px_rgba(245,158,11,0.3)]"
                      >
                        Access Delivery
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          )}

          {/* Support */}
          <Reveal delay={0.35}>
            <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-cyan-50 ring-1 ring-amber-100 p-6 text-center">
              <h3 className="font-display font-bold text-lg mb-2">Need Help?</h3>
              <p className="text-muted mb-4">Contact our support team with your tracking ID: <span className="font-mono font-bold">{order.tracking_id}</span></p>
              <a href="/contact" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold bg-amber-500 text-white hover:bg-amber-600 transition-colors">
                Contact Support →
              </a>
            </div>
          </Reveal>
        </>
      )}
    </div>
  );
}