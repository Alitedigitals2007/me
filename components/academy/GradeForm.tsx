'use client';

import { useState } from 'react';

export default function GradeForm({ submissionId, maxScore, scored = true }: { submissionId: number; maxScore: number; scored?: boolean }) {
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function grade(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { feedback, status: 'graded' };
    if (scored) {
      const n = Number(score);
      if (!Number.isFinite(n) || n < 0 || n > maxScore) {
        setError(`Score must be between 0 and ${maxScore}`);
        return;
      }
      body.score = n;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/academy/submissions/${submissionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) { window.location.href = '/login?next=/admin'; return; }
      if (!res.ok) throw new Error(data?.error || 'Grade failed');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grade failed');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={grade} className="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
      {scored ? (
        <label className="text-xs text-muted">
          Score / {maxScore}
          <input
            type="number"
            min={0}
            max={maxScore}
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
            className="mt-1 w-24 rounded-xl bg-paper ring-1 ring-line px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
      ) : (
        <span className="text-xs font-semibold text-amber-700 bg-amber-500/10 px-3 py-2 rounded-lg">
          Unscored — review only
        </span>
      )}
      <label className="text-xs text-muted flex-1 min-w-48">
        Feedback
        <input
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder={scored ? 'Great work on…' : 'Reviewed — looks good'}
          className="mt-1 w-full rounded-xl bg-paper ring-1 ring-line px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
        />
      </label>
      <button disabled={loading} className="px-5 py-2.5 rounded-full text-sm font-semibold bg-gradient-cta text-white disabled:opacity-60">
        {loading ? 'Saving…' : scored ? 'Save grade' : 'Mark as reviewed'}
      </button>
      {error && <span className="text-sm text-danger">{error}</span>}
    </form>
  );
}
