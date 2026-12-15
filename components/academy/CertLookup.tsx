'use client';

import { useState } from 'react';

export default function CertLookup() {
  const [code, setCode] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c) window.location.href = `/certificates/${encodeURIComponent(c)}`;
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <label htmlFor="cert-code" className="sr-only">
        Certificate code
      </label>
      <div className="flex flex-wrap justify-center gap-3">
        <input
          id="cert-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ALITE-7F3K"
          autoComplete="off"
          spellCheck={false}
          className="min-w-[240px] flex-1 rounded-xl bg-paper px-4 py-3.5 font-mono text-base font-semibold uppercase tracking-[0.2em] text-ink ring-1 ring-line outline-none transition-all placeholder:tracking-[0.2em] placeholder:text-muted/60 focus:ring-2 focus:ring-accent"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-cta px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(79,70,229,0.3)] transition-all hover:-translate-y-0.5 hover:shadow-lift"
        >
          Verify
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      <p className="mt-3 text-[11px] text-muted">Case-insensitive · the code looks like <span className="font-mono font-semibold">ALITE-7F3K</span></p>
    </form>
  );
}
