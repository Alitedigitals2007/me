import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrderByTrackingId, getOrderEvents, getOrderDeliveries } from '@/lib/marketplace';
import { finalizePayment } from '@/lib/paystack';
import { formatMoney } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Confirmation | ALITE Marketplace',
  robots: { index: false, follow: false },
};

const STATUS_LABELS: Record<string, { label: string; icon: string; className: string }> = {
  received: { label: 'Order received', icon: '📥', className: 'bg-cyan-100 text-cyan-800' },
  confirmed: { label: 'Payment confirmed', icon: '✅', className: 'bg-emerald-100 text-emerald-800' },
  processing: { label: 'Processing', icon: '⚙️', className: 'bg-amber-100 text-amber-800' },
  awaiting_info: { label: 'Awaiting information', icon: '📋', className: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Completed', icon: '🎉', className: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelled', icon: '❌', className: 'bg-red-100 text-red-800' },
  refunded: { label: 'Refunded', icon: '💰', className: 'bg-orange-100 text-orange-800' },
  on_hold: { label: 'On hold', icon: '⏸️', className: 'bg-gray-100 text-gray-700' },
};

interface Props {
  params: Promise<{ trackingId: string }>;
  searchParams: Promise<{ payment?: string; reference?: string; trxref?: string }>;
}

export default async function OrderConfirmationPage({ params, searchParams }: Props) {
  const { trackingId } = await params;
  const sp = await searchParams;

  let order = await getOrderByTrackingId(decodeURIComponent(trackingId));
  if (!order) notFound();

  if (sp.payment === 'complete' && order.payment_status !== 'completed') {
    const reference = sp.reference || sp.trxref || order.payment_ref || '';
    if (reference) {
      try {
        await finalizePayment(reference);
      } catch (e) {
        console.error('order verification failed', e);
      }
      order = (await getOrderByTrackingId(decodeURIComponent(trackingId))) ?? order;
    }
  }

  const events = await getOrderEvents(order.id, true);
  const deliveries = order.payment_status === 'completed' ? await getOrderDeliveries(order.id) : [];
  const statusInfo = STATUS_LABELS[order.processing_status] ?? {
    label: order.processing_status,
    icon: '📦',
    className: 'bg-gray-100 text-gray-700',
  };
  const paid = order.payment_status === 'completed';

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:py-16">
      <div className="rounded-3xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-8 text-white shadow-lg">
        <p className="text-xs font-bold uppercase tracking-widest opacity-90">
          {paid ? 'Order confirmed' : 'Order summary'}
        </p>
        <h1 className="mt-1 font-display text-3xl md:text-4xl font-extrabold tracking-tight">
          {paid ? 'Thank you for your order!' : 'Complete your payment'}
        </h1>
        <p className="mt-2 text-white/90 text-sm">
          Tracking ID: <span className="font-mono font-bold">{order.tracking_id}</span>
        </p>
      </div>

      {!paid && (
        <div className="mt-6 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 text-sm text-amber-900">
          {sp.payment === 'complete'
            ? 'We are still confirming your payment with Paystack. Refresh this page in a moment — your order will update automatically once confirmed.'
            : 'This order has not been paid yet. If you already paid, refresh this page or contact support with your tracking ID.'}
        </div>
      )}

      <div className="mt-8 grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Status</p>
          <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${statusInfo.className}`}>
            {statusInfo.icon} {statusInfo.label}
          </span>
        </div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Payment</p>
          <p className="mt-2 font-semibold capitalize">{order.payment_status}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-amber-100">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Total</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-600">{formatMoney(Number(order.total))}</p>
        </div>
      </div>

      <section className="mt-8 rounded-2xl bg-white ring-1 ring-amber-100 overflow-hidden">
        <h2 className="px-5 py-4 font-display font-bold text-lg border-b border-amber-100">Items</h2>
        {order.items.map((item, i) => (
          <div key={`${item.listing_id}-${i}`} className={`flex items-start justify-between gap-4 px-5 py-4 ${i > 0 ? 'border-t border-amber-100' : ''}`}>
            <div>
              <p className="font-semibold">{item.listing_title}</p>
              <p className="text-sm text-muted">
                {item.quantity} × {formatMoney(Number(item.unit_price))}
              </p>
              {Array.isArray(item.addons) && item.addons.length > 0 && (
                <p className="text-xs text-muted mt-1">
                  + {item.addons.map((a) => (typeof a === 'string' ? a : a.title)).join(', ')}
                </p>
              )}
            </div>
            <p className="font-semibold whitespace-nowrap">{formatMoney(Number(item.total_price))}</p>
          </div>
        ))}
        <div className="bg-amber-50 px-5 py-4 border-t border-amber-100 text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{formatMoney(Number(order.subtotal))}</span>
          </div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ''}</span>
              <span>−{formatMoney(Number(order.discount_amount))}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold pt-1">
            <span>Total</span>
            <span className="text-amber-600">{formatMoney(Number(order.total))}</span>
          </div>
        </div>
      </section>

      {deliveries.length > 0 && (
        <section className="mt-8 rounded-2xl bg-white ring-1 ring-amber-100 p-5">
          <h2 className="font-display font-bold text-lg mb-3">Your delivery</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {deliveries.map((d) => (
              <div key={d.id} className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-100">
                <p className="text-sm font-semibold capitalize">{d.delivery_type} delivery</p>
                {d.expires_at && (
                  <p className="text-xs text-muted mt-1">
                    Expires {new Date(d.expires_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                )}
                <p className="text-xs text-muted mt-0.5">
                  {d.download_count} / {d.max_downloads ?? '∞'} accesses used
                </p>
                <a
                  href={`/api/marketplace/delivery?token=${encodeURIComponent(d.access_token)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-sm font-bold text-white"
                >
                  Access delivery →
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 rounded-2xl bg-white ring-1 ring-amber-100 p-5">
        <h2 className="font-display font-bold text-lg mb-4">Order timeline</h2>
        <ol className="space-y-4">
          {events.map((event) => (
            <li key={event.id} className="flex gap-3">
              <span className="mt-0.5 text-lg">{STATUS_LABELS[event.status]?.icon ?? '•'}</span>
              <div>
                <p className="font-semibold text-sm">{event.title}</p>
                {event.description && <p className="text-sm text-muted">{event.description}</p>}
                <p className="text-xs text-muted mt-0.5">
                  {new Date(event.created_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </li>
          ))}
          {events.length === 0 && <li className="text-sm text-muted">No updates yet.</li>}
        </ol>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={`/track-order?tracking_id=${encodeURIComponent(order.tracking_id)}`} className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-50">
          Track this order
        </Link>
        <Link href="/marketplace" className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-sm font-bold text-white">
          Continue shopping
        </Link>
        <Link href="/contact" className="rounded-lg px-5 py-2.5 text-sm font-semibold text-muted hover:text-ink">
          Need help?
        </Link>
      </div>
    </div>
  );
}
