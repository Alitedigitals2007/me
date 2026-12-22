'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Action = 'accept' | 'decline' | 'close';

export default function NegotiationActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const respond = async (action: Action, adminResponse: string) => {
    setError(null);
    setBusy(action);
    try {
      const res = await fetch(`/api/marketplace/negotiations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, adminResponse }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to respond to negotiation');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond to negotiation');
    } finally {
      setBusy(null);
    }
  };

  if (status !== 'pending') {
    return (
      <span className="text-xs text-muted">
        {status === 'closed' ? 'Closed by admin' : `Resolved: ${status}`}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => respond('accept', 'Accepted your price proposal.')}
          className="rounded-md px-3 py-1.5 text-xs font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
        >
          {busy === 'accept' ? 'Accepting…' : 'Accept'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => respond('decline', 'Unable to accept your proposed price.')}
          className="rounded-md px-3 py-1.5 text-xs font-bold bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50"
        >
          {busy === 'decline' ? 'Declining…' : 'Decline'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => respond('close', 'This negotiation is closed.')}
          className="rounded-md px-3 py-1.5 text-xs font-bold bg-gray-50 text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50"
        >
          {busy === 'close' ? 'Closing…' : 'Close'}
        </button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
