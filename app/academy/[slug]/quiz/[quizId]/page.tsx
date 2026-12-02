import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import QuizTaker from '@/components/academy/QuizTaker';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getCourseBySlug, getEnrollment, isEnrollmentActive, getCourseProgress, getModuleUnlockState } from '@/lib/academy';
import AppShell from '@/components/app/AppShell';
import { PageHeader, Panel, Badge, EmptyState, ui } from '@/components/app/UiKit';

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

  // Check if all lessons in this quiz's module are completed
  let moduleLessonsDone = true;
  if (quiz.module_id) {
    const { rows: modLessons } = await getPool().query(
      'SELECT id FROM lessons WHERE module_id=$1 AND course_id=$2',
      [quiz.module_id, course.id]
    );
    const { rows: doneRows } = await getPool().query(
      'SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2 AND lesson_id = ANY($3::int[])',
      [student.id, course.id, modLessons.map((l) => l.id)]
    );
    const done = new Set(doneRows.map((r) => r.lesson_id));
    moduleLessonsDone = modLessons.every((l) => done.has(l.id));
  }

  const progress = quiz.is_final_exam ? await getCourseProgress(student.id, course.id) : null;
  const locked = !!progress && (progress.total === 0 || progress.done < progress.total);
  const moduleState = await getModuleUnlockState(student.id, course.id);
  const moduleLocked = !!quiz.module_id && moduleState.blocked.has(Number(quiz.module_id));
  const { rows: attemptRows } = await getPool().query(
    'SELECT COUNT(*)::int AS n FROM quiz_attempts WHERE quiz_id=$1 AND student_id=$2',
    [quiz.id, student.id]
  );
  const attemptsUsed = attemptRows[0]?.n ?? 0;
  const maxAttempts = Number(quiz.max_attempts || 0);
  const attemptsLeft = maxAttempts > 0 ? Math.max(0, maxAttempts - attemptsUsed) : null;
  const timeLimit = Number(quiz.time_limit || 0);

  return (
    <AppShell user={{ name: student.name }}>
      <div className="space-y-8">
        <PageHeader
          eyebrow={quiz.is_final_exam ? 'Final exam' : course.title}
          title={quiz.title}
          subtitle={`${questions.length} questions · ${quiz.is_scored ? `pass mark ${quiz.pass_pct}%` : 'no score — just complete it'} · ${maxAttempts > 0 ? `${attemptsLeft} of ${maxAttempts} attempts left` : 'unlimited attempts'}${timeLimit > 0 ? ` · ${timeLimit} min timer` : ''}`}
          actions={
            <>
              {quiz.is_final_exam && <Badge tone="success">Final exam</Badge>}
              <Link href={`/academy/${course.slug}`} className={ui.btnGhost}>
                ← Back to course
              </Link>
            </>
          }
        />

        {attemptsLeft === 0 ? (
          <Panel>
            <EmptyState
              icon="⏱️"
              title="No attempts left"
              hint="You have used every allowed attempt for this test."
              action={
                <Link href="/dashboard" className={ui.btn}>
                  Back to dashboard
                </Link>
              }
            />
          </Panel>
        ) : locked ? (
          <Panel>
            <EmptyState
              icon="🔒"
              title="Finish all lessons first"
              hint={`You have completed ${progress?.done}/${progress?.total} lessons. The final exam unlocks when the whole curriculum is complete.`}
              action={
                <Link href={`/academy/${course.slug}`} className={ui.btn}>
                  Back to course
                </Link>
              }
            />
          </Panel>
        ) : moduleLocked ? (
          <Panel>
            <EmptyState
              icon="🔒"
              title="This test is locked"
              hint="Its module has not been unlocked yet. Finish the previous module's test and assignment first."
              action={
                <Link href={`/academy/${course.slug}`} className={ui.btn}>
                  Back to course
                </Link>
              }
            />
          </Panel>
        ) : !moduleLessonsDone ? (
          <Panel>
            <EmptyState
              icon="🔒"
              title="Complete module lessons first"
              hint="Finish all lessons in this module before attempting the test."
              action={
                <Link href={`/academy/${course.slug}`} className={ui.btn}>
                  Back to course
                </Link>
              }
            />
          </Panel>
        ) : questions.length === 0 ? (
          <Panel>
            <EmptyState icon="🧪" title="This quiz has no questions yet" hint="Check back once your teacher adds them." />
          </Panel>
        ) : (
          <Panel>
            <QuizTaker
              quizId={quiz.id}
              questions={questions}
              passPct={quiz.pass_pct}
              scored={!!quiz.is_scored}
              attemptsLeft={attemptsLeft}
              timeLimit={timeLimit > 0 ? timeLimit : null}
            />
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
