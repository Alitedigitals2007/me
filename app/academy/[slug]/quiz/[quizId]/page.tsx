import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import QuizTaker from '@/components/academy/QuizTaker';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getCourseBySlug, getEnrollment, isEnrollmentActive, getCourseProgress } from '@/lib/academy';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Quiz · Academy' };
}

export default async function QuizPage({ params }: { params: Promise<{ slug: string; quizId: string }> }) {
  const { slug, quizId } = await params;
  const student = await getStudent();
  if (!student) redirect(`/academy/login?next=${encodeURIComponent(`/academy/${slug}/quiz/${quizId}`)}`);

  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  const { rows: qRows } = await getPool().query('SELECT * FROM quizzes WHERE id=$1 AND course_id=$2', [Number(quizId), course.id]);
  if (!qRows.length) notFound();
  const quiz = qRows[0];

  const enrollment = await getEnrollment(student.id, course.id);
  if (!isEnrollmentActive(enrollment)) redirect(`/academy/${slug}`);

  const { rows: questions } = await getPool().query(
    'SELECT id, question, options FROM quiz_questions WHERE quiz_id=$1 ORDER BY order_index ASC, id ASC',
    [quiz.id]
  );

  const progress = quiz.is_final_exam ? await getCourseProgress(student.id, course.id) : null;
  const locked = !!progress && (progress.total === 0 || progress.done < progress.total);
  const { rows: attemptRows } = await getPool().query(
    'SELECT COUNT(*)::int AS n FROM quiz_attempts WHERE quiz_id=$1 AND student_id=$2',
    [quiz.id, student.id]
  );
  const attemptsUsed = attemptRows[0]?.n ?? 0;
  const maxAttempts = Number(quiz.max_attempts || 0);
  const attemptsLeft = maxAttempts > 0 ? Math.max(0, maxAttempts - attemptsUsed) : null;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted mb-4">
        <Link href="/academy" className="hover:text-accent">Academy</Link>
        <span>/</span>
        <Link href={`/academy/${course.slug}`} className="hover:text-accent">{course.title}</Link>
        <span>/</span>
        <span className="text-ink">Quiz</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display font-extrabold uppercase text-2xl md:text-4xl tracking-[-0.01em]">{quiz.title}</h1>
        {quiz.is_final_exam && <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-2.5 py-1 rounded-full">Final exam</span>}
      </div>
      <p className="text-muted mb-2 mt-2">
        {questions.length} questions · {quiz.is_scored ? `pass mark ${quiz.pass_pct}%` : 'no score — just complete it'} ·{' '}
        {maxAttempts > 0 ? `${attemptsLeft} of ${maxAttempts} attempt${maxAttempts === 1 ? '' : 's'} left` : 'unlimited attempts'}.
      </p>
      {attemptsLeft === 0 && (
        <div className="rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30 p-5 text-sm text-amber-800 mb-6">
          You have used all {maxAttempts} attempts for this test. Contact your admin if you need another chance.
        </div>
      )}
      {locked ? (
        <div className="rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30 p-8 text-center">
          <p className="text-4xl mb-2">🔒</p>
          <p className="font-display font-bold uppercase">Finish all lessons first</p>
          <p className="text-sm text-muted mt-1">
            You have completed {progress?.done}/{progress?.total} lessons. The final exam unlocks when the whole curriculum is complete.
          </p>
          <Link href={`/academy/${course.slug}`} className="inline-block mt-4 bg-gradient-cta text-white text-sm font-semibold px-6 py-3 rounded-full">
            Back to course
          </Link>
        </div>
      ) : questions.length === 0 ? (
        <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-8 text-center">This quiz has no questions yet.</p>
      ) : (
        <QuizTaker
          quizId={quiz.id}
          questions={questions}
          passPct={quiz.pass_pct}
          scored={!!quiz.is_scored}
          attemptsLeft={attemptsLeft}
        />
      )}
    </div>
  );
}
