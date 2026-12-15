'use client';

import { useEffect, useState } from 'react';

export default function WriterLogoutPage() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch('/api/writer/logout', { method: 'POST' });
        if (!alive) return;
        if (res.ok) {
          // Hard navigation: guarantees the cleared cookie is re-read and
          // avoids the router cache bouncing back to /writer/dashboard.
          window.location.replace('/login');
        } else {
          setFailed(true);
        }
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-sm rounded-3xl bg-card p-8 text-center shadow-card ring-1 ring-line">
        {failed ? (
          <>
            <p className="text-sm text-danger">Logout didn&apos;t complete — you may still be signed in.</p>
            <a href="/writer/dashboard" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">
              Go to your dashboard →
            </a>
          </>
        ) : (
          <p className="text-sm text-muted">Logging out…</p>
        )}
      </div>
    </div>
  );
}
