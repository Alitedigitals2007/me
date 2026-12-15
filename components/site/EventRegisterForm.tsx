'use client';

import { useState } from 'react';

interface EventRegisterFormProps {
  eventId: number;
  eventTitle: string;
}

export default function EventRegisterForm({ eventId, eventTitle }: EventRegisterFormProps) {
  const [form, setForm] = useState({ name: '', email: '', whatsapp: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus('idle');
    setMessage('');
    try {
      const res = await fetch('/api/events/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: eventId, name: form.name, email: form.email, whatsapp: form.whatsapp })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus('error');
        setMessage(data?.error || 'Registration failed. Please try again.');
        setBusy(false);
        return;
      }
      setStatus('success');
      setMessage(`You're registered for "${eventTitle}" — see you there!`);
      setForm({ name: '', email: '', whatsapp: '' });
    } catch {
      setStatus('error');
      setMessage('Registration failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const tone = status === 'success' ? 'bg-success/10 text-success border border-success/20' : 'bg-danger/10 text-danger border border-danger/20';

  return (
    <div className="rounded-2xl bg-card ring-1 ring-line p-6 md:p-8">
      {status === 'success' ? (
        <div className={`text-center py-4 ${tone}`}>
          <h3 className="font-bold">Registered ✅</h3>
          <p className="text-sm mt-1">{message}</p>
          <p className="text-xs text-muted mt-2">You'll receive a reminder on the day of the event.</p>
        </div>
      ) : (
        <>
          <h3 className="font-display font-bold text-xl mb-1">I'll be there</h3>
          {status === 'error' && (
            <div className={`${tone} rounded-lg px-3 py-2 text-sm font-medium mb-4`}>{message}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-muted mb-1">Full name</label>
              <input
                id="reg-name"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Your name"
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-muted mb-1">Email address</label>
              <input
                id="reg-email"
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-whatsapp" className="block text-xs font-semibold text-muted mb-1">WhatsApp / phone (optional)</label>
              <input
                id="reg-whatsapp"
                value={form.whatsapp}
                onChange={(e) => setForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                placeholder="+234 800 ...."
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:ring-2 focus:ring-accent outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg px-4 py-3 text-sm font-semibold bg-accent text-white hover:bg-accent/90 disabled:opacity-60 transition-all"
            >
              {busy ? 'Registering…' : 'Reserve my spot'}
            </button>
            <p className="text-[11px] text-muted text-center">
              We'll send you a reminder on the day of the event.
            </p>
          </form>
        </>
      )}
    </div>
  );
}
