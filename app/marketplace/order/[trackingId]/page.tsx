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
  processing: { label: 'Processing', icon: '⚙️', className: 'bg-accent/10 text-ink' },
  awaiting_info: { label: 'Awaiting information', icon: '📋', className: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Completed', icon: '🎉', className: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelled', icon: '❌', className: 'bg-red-100 text-red-800' },
  refunded: { label: 'Refunded', icon: '💰', className: 'bg-orange-100 text-orange-800' },
  on_hold: { label: 'On hold', icon: '⏸️', className: 'bg-gray-100 text-gray-700' },
};


function humanizeKey(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function MediaValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return <span className="text-muted">—</span>;
  const text = typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : String(value);
  const isLink = /^(https?:\/\/|\/api\/image\/)\S+$/i.test(text);
  if (isLink) {
    const isImg = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)(\?|$)/i.test(text);
    const isVid = /\.(mp4|m4v|webm|mov|ogv|ogg)(\?|$)/i.test(text);
    return (
      <div className="space-y-2">
        {isImg && <img src={text} alt="Uploaded answer" className="max-h-52 w-auto rounded-lg ring-1 ring-line object-contain" />}
        {isVid && <video src={text} controls playsInline preload="metadata" className="max-h-72 w-full max-w-xl rounded-lg bg-black" />}
        <a href={text} target="_blank" rel="noreferrer" className="inline-block text-xs font-bold text-accent underline">Open uploaded file ↗</a>
      </div>
    );
  }
  return <span className="break-words whitespace-pre-wrap">{text}</span>;
}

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
      <div className="rounded-3xl bg-gradient-cta px-6 py-8 text-white shadow-card">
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
        <div className="mt-6 rounded-2xl bg-paper p-4 ring-1 ring-line text-sm text-amber-900">
          {sp.payment === 'complete'
            ? 'We are still confirming your payment with Paystack. Refresh this page in a moment — your order will update automatically once confirmed.'
            : 'This order has not been paid yet. If you already paid, refresh this page or contact support with your tracking ID.'}
        </div>
      )}

      <div className="mt-8 grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Status</p>
          <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${statusInfo.className}`}>
            {statusInfo.icon} {statusInfo.label}
          </span>
        </div>
        <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Payment</p>
          <p className="mt-2 font-semibold capitalize">{order.payment_status}</p>
        </div>
        <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Total</p>
          <p className="mt-2 font-display text-2xl font-bold text-accent">{formatMoney(Number(order.total))}</p>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 font-display font-bold text-lg">Customer details</h2>
        <div className="rounded-2xl bg-card ring-1 ring-line p-5 shadow-card grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">Name</p>
            <p className="mt-1 font-semibold break-words">{order.customer_name || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">Email</p>
            <p className="mt-1 font-semibold break-all">{order.customer_email || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">Phone</p>
            <p className="mt-1 font-semibold break-words">{order.customer_phone || '—'}</p>
          </div>
          {order.customer_data && Object.keys(order.customer_data).length > 0 && (
            <dl className="sm:col-span-3 border-t border-line pt-4 grid gap-2.5">
              {Object.entries(order.customer_data)
                .filter(([key, value]) => !['email', 'name', 'phone'].includes(key) && value !== '' && value !== null && value !== undefined)
                .map(([key, value]) => (
                  <div key={key} className="grid gap-1 sm:grid-cols-[170px_1fr] sm:gap-3">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">{humanizeKey(key)}</dt>
                    <dd className="min-w-0"><MediaValue value={value} /></dd>
                  </div>
                ))}
            </dl>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display font-bold text-lg">Items and submitted answers</h2>
        <div className="space-y-3">
        {order.items.map((item, i) => {
          const answers = Object.entries(item.custom_data ?? {}).filter(([key, value]) =>
            !['email', 'name', 'phone'].includes(key) && value !== '' && value !== null && value !== undefined
          );
          return (
            <article key={`${item.listing_id}-${i}`} className="rounded-2xl bg-card ring-1 ring-line p-5 shadow-card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  {item.listing_image && item.component_type !== 'domain' && item.component_type !== 'hosting' && item.component_type !== 'addon' && <img src={item.listing_image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-line" />}
                  <div className="min-w-0">
                    {item.component_type && item.component_type !== 'item' ? (
                      <>
                        <p className="font-semibold">
                          {item.component_name || item.listing_title}
                          <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                            {item.component_type === 'package' ? 'Package' : item.component_type}
                          </span>
                        </p>
                        <p className="text-xs text-muted mt-0.5">{item.listing_title}{item.package_name && item.component_type !== 'package' ? ` · ${item.package_name}` : ''}</p>
                      </>
                    ) : (
                      <p className="font-semibold">{item.listing_title}</p>
                    )}
                    <p className="text-sm text-muted mt-0.5">
                      {item.quantity} × {formatMoney(Number(item.unit_price))}
                      {item.billing_interval && item.billing_interval !== 'one-time' ? ` · ${item.billing_interval}` : ''}
                    </p>
                    {Array.isArray(item.addons) && item.addons.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.addons.map((a, ai) => (
                          <span key={ai} className="rounded-full bg-accent/8 px-2.5 py-1 text-[11px] font-semibold text-accent ring-1 ring-accent/15">
                            + {typeof a === 'string' ? a : a.title}{typeof a !== 'string' && Number(a.price) > 0 ? ` · ${formatMoney(Number(a.price))}` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <p className="font-semibold whitespace-nowrap">{formatMoney(Number(item.total_price))}</p>
              </div>
              {answers.length > 0 && (
                <div className="mt-4 border-t border-line pt-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Your answers</p>
                  <dl className="space-y-2.5 rounded-xl bg-paper p-4 ring-1 ring-line text-sm">
                    {answers.map(([key, value]) => (
                      <div key={key} className="grid gap-1 sm:grid-cols-[170px_1fr] sm:gap-3">
                        <dt className="text-xs font-bold uppercase tracking-wide text-muted">{humanizeKey(key)}</dt>
                        <dd className="min-w-0"><MediaValue value={value} /></dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </article>
          );
        })}
        </div>
        <div className="mt-3 rounded-2xl bg-card ring-1 ring-line px-5 py-4 text-sm space-y-1 shadow-card">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{formatMoney(Number(order.subtotal))}</span>
          </div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-success">
              <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ''}</span>
              <span>−{formatMoney(Number(order.discount_amount))}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
            <span>Total</span>
            <span className="text-accent">{formatMoney(Number(order.total))}</span>
          </div>
        </div>
      </section>

      {deliveries.length > 0 && (
        <section className="mt-8 rounded-2xl bg-card ring-1 ring-line p-5">
          <h2 className="font-display font-bold text-lg mb-3">Your delivery</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {deliveries.map((d) => (
              <div key={d.id} className="rounded-xl bg-paper p-4 ring-1 ring-line">
                <p className="text-sm font-semibold capitalize">
                  {d.listing_title ? `${d.listing_title} — ` : ''}{d.delivery_type} delivery
                </p>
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
                  className="mt-3 inline-flex items-center rounded-lg bg-gradient-cta px-4 py-2 text-sm font-bold text-white"
                >
                  Access delivery →
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 rounded-2xl bg-card ring-1 ring-line p-5">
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

      <div className="mt-8 rounded-2xl bg-gradient-to-r from-accent/10 to-cyan-accent/10 ring-1 ring-line p-6 shadow-card">
        <h2 className="font-display font-bold text-lg mb-3">Need help with your order?</h2>
        <p className="text-muted text-sm mb-4">
          Message the admin with your tracking ID: <span className="font-mono font-bold text-ink">{order.tracking_id}</span>
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`https://wa.me/?text=Hello%2C%20I%20am%20contacting%20about%20my%20order%20${encodeURIComponent(order.tracking_id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-gradient-cta px-5 py-3 text-sm font-bold text-white shadow-card hover:opacity-90 transition"
          >
            Message Admin on WhatsApp →
          </Link>
          <Link
            href="/contact"
            className="rounded-xl bg-card px-5 py-3 text-sm font-bold text-accent ring-1 ring-line hover:bg-paper transition"
          >
            Or use Contact Form →
          </Link>
          <Link
            href={`/track-order?tracking_id=${encodeURIComponent(order.tracking_id)}`}
            className="rounded-xl bg-card px-5 py-3 text-sm font-semibold text-muted ring-1 ring-line hover:bg-paper transition"
          >
            View Tracking →
          </Link>
        </div>
      </div>

      <div className="mt-6 flex justify-center">
        <Link href="/marketplace" className="rounded-lg bg-gradient-cta px-5 py-2.5 text-sm font-bold text-white">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
