'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatMoney } from '@/lib/utils';

interface NegotiationClientProps {
  listingId: number;
  listingTitle: string;
  listingPrice: number;
  onNegotiationAccepted: () => void;
  className?: string;
}

export default function NegotiationClient({
  listingId,
  listingTitle,
  listingPrice,
  onNegotiationAccepted,
  className,
}: NegotiationClientProps) {
  const [stage, setStage] = useState<'idle' | 'proposing' | 'pending' | 'accepted' | 'declined' | 'closed'>('idle');
  const [proposedPrice, setProposedPrice] = useState(listingPrice);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  [proposedPrice]; // kept for reference
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [negotiation, setNegotiation] = useState<any>(null);

  const startNegotiation = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // First get or create a cart to link the negotiation to
      const cartRes = await fetch('/api/marketplace/cart', { cache: 'no-store' });
      const cartData = await cartRes.json();
      const cartId = cartData.cart?.id;

      const res = await fetch('/api/marketplace/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          customerEmail: '',
          customerName: name || undefined,
          customerPhone: phone || undefined,
          proposedPrice: Number(proposedPrice),
          proposedQuantity: 1,
          customerMessage: message || undefined,
          cartId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start negotiation');
      setNegotiation(data.negotiation);
      setStage('pending');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Negotiation failed');
    } finally {
      setLoading(false);
    }
  }, [listingId, name, phone, proposedPrice, message]);

  // Poll for negotiation status updates
  useEffect(() => {
    if (!negotiation?.id) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/marketplace/negotiations?listingId=${listingId}`, { cache: 'no-store' });
        const data = await res.json();
        const mine = data.negotiations?.find((n: any) => n.id === negotiation.id);
        if (mine) {
          setNegotiation(mine);
          if (mine.status === 'accepted') {
            setStage('accepted');
            onNegotiationAccepted();
          } else if (mine.status === 'declined') {
            setStage('declined');
          } else if (mine.status === 'closed') {
            setStage('closed');
          }
        }
      } catch {
        // ignore poll errors
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [listingId, negotiation?.id]);

  return (
    <div className={`rounded-2xl bg-card ring-1 ring-line p-5 shadow-card ${className || ''}`}>
      {stage === 'idle' && (
        <>
          <h3 className="font-display font-bold text-lg mb-3">Negotiate Price</h3>
          <p className="text-sm text-muted mb-4">
            Current price: <span className="font-semibold text-ink">{formatMoney(listingPrice)}</span>. Propose your price and message the admin.
          </p>
          <form onSubmit={startNegotiation} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Your proposed price (₦)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(Number(e.target.value) || 0)}
                  className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
                  required
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl px-5 py-2.5 text-sm font-bold bg-gradient-cta text-white disabled:opacity-50 hover:opacity-90"
                >
                  {loading ? 'Sending…' : 'Propose Price'}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Message to admin (optional)</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={2}
                placeholder="e.g. I need this for a school project, can you offer a discount?"
                className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Your name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-muted mb-1">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="080xxxxxxxx"
                className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
              />
            </div>
          </form>
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </>
      )}

      {stage === 'pending' && (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span className="bg-accent/10 text-accent rounded-full px-3 py-1 text-xs font-bold animate-pulse">⏳ Pending</span>
            <span className="text-muted">Your price proposal of <span className="font-semibold">{formatMoney(proposedPrice)}</span> is with the admin.</span>
          </div>
          <p className="text-xs text-muted mt-2">We'll notify you when the admin responds. You can continue browsing or check back here.</p>
        </>
      )}

      {stage === 'accepted' && (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span className="bg-emerald-100 text-emerald-800 rounded-full px-3 py-1 text-xs font-bold">✅ Accepted</span>
            <span className="text-muted">Admin accepted your price of <span className="font-semibold">{formatMoney(proposedPrice)}</span>.</span>
          </div>
          <p className="text-xs text-muted mt-2">You can now add this item to your cart at the agreed price.</p>
        </>
      )}

      {stage === 'declined' && (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span className="bg-red-100 text-red-700 rounded-full px-3 py-1 text-xs font-bold">❌ Declined</span>
            <span className="text-muted">The admin declined your price proposal.</span>
          </div>
          <button
            onClick={() => setStage('idle')}
            className="mt-3 rounded-xl px-5 py-2 text-sm font-bold ring-1 ring-line hover:bg-paper"
          >
            Propose Again
          </button>
        </>
      )}

      {stage === 'closed' && (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span className="bg-gray-100 text-gray-700 rounded-full px-3 py-1 text-xs font-bold">🔒 Closed</span>
            <span className="text-muted">Negotiation for this item is closed by the admin.</span>
          </div>
          <p className="text-xs text-muted mt-2">Please contact the admin directly or choose a different item.</p>
        </>
      )}
    </div>
  );
}
