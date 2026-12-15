'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import LatexText from '@/components/academy/LatexText';

interface Q {
  id: number;
  question: string;
  options: string[];
}

interface QuizTakerProps {
  quizId: number;
  questions: Q[];
  passPct: number;
  scored?: boolean;
  attemptsLeft?: number | null;
  timeLimit?: number | null;
}

export default function QuizTaker({
  quizId, questions, passPct, scored = true, attemptsLeft = null, timeLimit = null
}: QuizTakerProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean; certificate: string | null; left: number | null } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(timeLimit != null ? timeLimit * 60 : null);
  const [attempt, setAttempt] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const submittedRef = useRef(false);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;

  useEffect(() => {
    if (timeLimit == null) return;
    setTimeLeft(timeLimit * 60);
    submittedRef.current = false;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t === null || t <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    if (timeLeft === 0) {
      submit();
    }
  }, [timeLeft]);

  const minutes = timeLeft === null ? '--' : Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const seconds = timeLeft === null ? '--' : (timeLeft % 60).toString().padStart(2, '0');

  async function submit() {
    if (submittedRef.current) return;
    submittedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/student/quizzes/${quizId}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit');
      setResult({
        score: data.score,
        total: data.total,
        passed: data.passed,
        certificate: data.certificate,
        left: attemptsLeft === null ? null : Math.max(0, attemptsLeft - 1)
      });
    } catch (e) {
      submittedRef.current = false;
      setError(e instanceof Error ? e.message : 'Could not submit');
      if ((e instanceof Error && /attempt/i.test(e.message))) window.location.reload();
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-8 text-center">
        <p className="text-5xl mb-3">{result.passed ? '🎉' : '🔁'}</p>
        <h2 className="font-display font-extrabold uppercase text-2xl">
          {result.passed ? (scored ? 'Passed!' : 'Completed!') : 'Not passed yet'}
        </h2>
        <p className="text-muted mt-2">
          {scored ? (
            <>You scored <span className="text-ink font-bold">{result.score}/{result.total}</span> ({Math.round((result.score / result.total) * 100)}%) — pass mark {passPct}%</>
          ) : (
            <>All {result.total} questions answered — no score for this test.</>
          )}
        </p>
        <p className="text-xs text-muted mt-1">
          {result.left === null ? 'You can retake this test.' : result.left > 0 ? `${result.left} attempt${result.left === 1 ? '' : 's'} left.` : 'No attempts left.'}
        </p>
        {result.certificate && (
          <Link href="/dashboard#certificates" className="inline-block mt-4 text-emerald-600 font-semibold underline">
            🎓 Certificate issued — view it
          </Link>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {result.left !== 0 && (
            <button
              onClick={() => {
                setResult(null);
                setAnswers({});
                setError('');
                setAttempt((a) => a + 1);
              }}
              className="rounded-full bg-card ring-1 ring-line px-6 py-3 text-sm font-semibold hover:ring-accent/50 transition-all"
            >
              Retake test
            </button>
          )}
          <Link href="/dashboard" className="rounded-full bg-gradient-cta text-white px-6 py-3 text-sm font-semibold">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (attemptsLeft === 0) {
    return (
      <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-8 text-center">
        <p className="font-display font-bold uppercase">No attempts left</p>
        <p className="text-sm text-muted mt-2">You have used every allowed attempt for this test.</p>
        <Link href="/dashboard" className="inline-block mt-4 rounded-full bg-gradient-cta text-white px-6 py-3 text-sm font-semibold">Back to dashboard</Link>
      </div>
    );
  }

  const timeExpired = timeLeft === 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest text-amber-700 bg-amber-500/10 px-3 py-1 rounded-full">
            ⏱️ Time left
          </span>
          <span className={`text-2xl font-mono font-bold ${timeExpired ? 'text-danger' : 'text-accent'}`}>
            {minutes}:{seconds}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>{answeredCount}/{questions.length} answered</span>
          {timeLimit && <span>· {timeLimit} min limit</span>}
        </div>
      </div>

      {timeExpired && (
        <div className="rounded-xl bg-amber-500/10 ring-1 ring-amber-500/20 p-4">
          <p className="text-sm font-bold text-amber-800">Time is up — your answers have been submitted automatically.</p>
        </div>
      )}

      {questions.map((q, qi) => (
        <div key={q.id} className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-black uppercase tracking-widest text-accent">Question {qi + 1} of {questions.length}</p>
          </div>
          <p className="font-semibold whitespace-pre-wrap break-words"><LatexText text={q.question} /></p>
          <div className="grid sm:grid-cols-2 gap-2 mt-4">
            {(Array.isArray(q.options) ? q.options : []).map((opt, oi) => (
              <button
                key={oi}
                disabled={timeExpired}
                onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                className={`text-left rounded-xl px-4 py-3 text-sm ring-1 transition-all disabled:opacity-50 ${
                  answers[q.id] === oi ? 'bg-accent text-white ring-accent' : 'bg-paper ring-line hover:ring-accent/40'
                }`}
              >
                <span className="font-bold mr-2">{String.fromCharCode(65 + oi)}.</span>
                <LatexText text={opt} />
              </button>
            ))}
          </div>
        </div>
      ))}
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        onClick={submit}
        disabled={loading || timeExpired || answeredCount < questions.length}
        className="w-full sm:w-auto bg-gradient-cta text-white font-semibold px-8 py-3.5 rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 transition-all disabled:opacity-50"
      >
        {loading ? 'Submitting…' : timeExpired ? 'Time expired' : `${scored ? 'Submit test' : 'Complete test'} (${answeredCount}/${questions.length} answered)`}
      </button>
    </div>
  );
}
