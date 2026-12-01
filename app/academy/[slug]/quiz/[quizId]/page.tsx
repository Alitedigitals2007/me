import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import QuizTaker from '@/components/academy/QuizTaker';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getCourseBySlug, getEnrollment, isEnrollmentActive, getCourseProgress } from '@/lib/academy';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string; quizId: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  return { title: course ? `Quiz · ${course.title}` : 'Quiz · Academy' };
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
  const timeLimit = Number(quiz.time_limit || 0);

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title={quiz.title}
        subtitle={`${questions.length} questions · ${quiz.is_scored ? `pass mark ${quiz.pass_pct}%` : 'no score — just complete it'} · ${maxAttempts > 0 ? `${attemptsLeft} of ${maxAttempts} attempts left` : 'unlimited attempts'} ${timeLimit > 0 ? `· ${timeLimit} min timer` : ''}`}
        actions={
          <Link href={`/academy/${course.slug}`} className="text-sm font-semibold text-accent hover:text-accent-2 inline-flex items-center gap-1">
            ← Back to course
          </Link>
        }
      />

      {attemptsLeft === 0 && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
          <p className="text-4xl mb-2">⏱️</p>
          <p className="font-display font-bold uppercase">No attempts left</p>
          <p className="text-sm text-muted mt-2">You have used every allowed attempt for this test.</p>
          <Link href="/dashboard" className="inline-block mt-4 rounded-full bg-gradient-cta text-white px-6 py-3 text-sm font-semibold">Back to dashboard</Link>
        </div>
      )}

      {locked ? (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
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
        <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
          <p className="text-muted text-lg">This quiz has no questions yet.</p>
        </div>
      ) : (
        <QuizTaker
          quizId={quiz.id}
          questions={questions}
          passPct={quiz.pass_pct}
          scored={!!quiz.is_scored}
          attemptsLeft={attemptsLeft}
          timeLimit={timeLimit > 0 ? timeLimit : null}
        />
      )}
    </div>
  );

  const studentNavItems = [
    { href: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { href: '/student/assignments', label: 'Assignments', icon: '📝' },
    { href: '/academy', label: 'Academy', icon: '📚' },
    { href: '/profile', label: 'Profile', icon: '👤' }
  ];

  return <AppShell navItems={studentNavItems}>{content}</AppShell>;
}
