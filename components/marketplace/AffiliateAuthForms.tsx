'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AffiliateAuthForms({ initialMode = 'signup' }: { initialMode?: 'login' | 'signup' }) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/affiliates/${mode === 'signup' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');
      router.push('/affiliates/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white p-6 ring-1 ring-amber-100 shadow-lg">
      <div className="mb-5 grid grid-cols-2 rounded-xl bg-amber-50 p-1">
        <button
          type="button"
          onClick={() => { setMode('signup'); setError(null); }}
          className={`rounded-lg py-2 text-sm font-bold transition-colors ${mode === 'signup' ? 'bg-white text-amber-700 shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          Join Affiliates
        </button>
        <button
          type="button"
          onClick={() => { setMode('login'); setError(null); }}
          className={`rounded-lg py-2 text-sm font-bold transition-colors ${mode === 'login' ? 'bg-white text-amber-700 shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          Affiliate Login
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <>
            <div>
              <label className="block text-sm font-medium mb-1">Full name <span className="text-amber-500">*</span></label>
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your name" className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone / WhatsApp</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="080..." className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
            </div>
          </>
        )}
        <div>
          <label className="block text-sm font-medium mb-1">Email <span className="text-amber-500">*</span></label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Password <span className="text-amber-500">*</span></label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : undefined} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} className="w-full px-3 py-2 rounded-lg bg-white ring-1 ring-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-base font-bold text-white disabled:opacity-50">
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create affiliate account' : 'Log in to dashboard'}
        </button>
        <p className="text-xs text-muted text-center">
          By joining you agree to earn commissions on eligible completed orders only.
        </p>
      </form>
    </div>
  );
}
