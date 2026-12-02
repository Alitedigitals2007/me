import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getEnrollment, isEnrollmentActive, getCourseProgress, checkAndIssueCertificate, getModuleUnlockState } from '@/lib/academy';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { sendTelegram, siteUrl } from '@/lib/telegram';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const student = await getStudent();
  if (!student) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  if (!rateLimit(`quiz:${clientIp(req)}`, 15, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }
  try {
    await ensureAcademySchema();
    const { id } = await params;
    const quizId = Number(id);
    const { rows: qRows } = await getPool().query(
      'SELECT q.*, c.title AS course_title FROM quizzes q JOIN courses c ON c.id=q.course_id WHERE q.id=$1',
      [quizId]
    );
    if (!qRows.length) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
    const quiz = qRows[0];

    const enrollment = await getEnrollment(student.id, quiz.course_id);
    if (!isEnrollmentActive(enrollment)) return NextResponse.json({ error: 'Enroll in this course first.' }, { status: 403 });

    if (quiz.module_id) {
      const moduleState = await getModuleUnlockState(student.id, quiz.course_id);
      if (moduleState.blocked.has(Number(quiz.module_id))) {
        return NextResponse.json({ error: 'This test is locked. Finish the previous module first.' }, { status: 403 });
      }
      // Also require all lessons in this module to be completed
      const { rows: modLessons } = await getPool().query(
        'SELECT id FROM lessons WHERE module_id=$1 AND course_id=$2',
        [quiz.module_id, quiz.course_id]
      );
      if (modLessons.length > 0) {
        const { rows: doneRows } = await getPool().query(
          'SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2 AND lesson_id = ANY($3::int[])',
          [student.id, quiz.course_id, modLessons.map((l) => l.id)]
        );
        const done = new Set(doneRows.map((r) => r.lesson_id));
        const allDone = modLessons.every((l) => done.has(l.id));
        if (!allDone) {
          return NextResponse.json({ error: 'Complete all lessons in this module before attempting the test.' }, { status: 403 });
        }
      }
    }

    const maxAttempts = Number(quiz.max_attempts || 0);
    if (maxAttempts > 0) {
      const { rows: usedRows } = await getPool().query(
        'SELECT COUNT(*)::int AS n FROM quiz_attempts WHERE quiz_id=$1 AND student_id=$2',
        [quizId, student.id]
      );
      if (usedRows[0].n >= maxAttempts) {
        return NextResponse.json({ error: `You have used all ${maxAttempts} allowed attempt${maxAttempts === 1 ? '' : 's'} for this test.` }, { status: 403 });
      }
    }

    if (quiz.is_final_exam) {
      const progress = await getCourseProgress(student.id, quiz.course_id);
      if (progress.total === 0 || progress.done < progress.total) {
        return NextResponse.json({ error: 'Finish all lessons before taking the final exam.' }, { status: 403 });
      }
    }

    const { rows: questions } = await getPool().query(
      'SELECT id, correct_index FROM quiz_questions WHERE quiz_id=$1 ORDER BY order_index ASC, id ASC',
      [quizId]
    );
    if (!questions.length) return NextResponse.json({ error: 'This quiz has no questions yet.' }, { status: 400 });

    const body = await req.json();
    const answers = (body.answers || {}) as Record<string, number>;
    const answered = questions.filter((q) => answers[String(q.id)] !== undefined);
    if (answered.length < questions.length) {
      return NextResponse.json({ error: `Answer all questions (${answered.length}/${questions.length} done).` }, { status: 400 });
    }
    const score = questions.filter((q) => Number(answers[String(q.id)]) === q.correct_index).length;
    const total = questions.length;
    const passed = !quiz.is_scored || Math.round((score / total) * 100) >= quiz.pass_pct;

    await getPool().query(
      'INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, passed) VALUES ($1, $2, $3, $4, $5, $6)',
      [quizId, student.id, JSON.stringify(answers), score, total, passed]
    );

    await sendTelegram(
      `❓ <b>New quiz attempt</b>\nQuiz: ${quiz.title}${quiz.is_final_exam ? ' (final exam)' : ''}\nCourse: ${quiz.course_title}\nStudent: ${student.name} (${student.email})\n` +
        (quiz.is_scored ? `Score: ${score}/${total} — ${passed ? 'PASSED ✅' : 'FAILED ⚠️'}` : 'Unscored test completed ✅') +
        `\n🔗 ${siteUrl()}/admin/submissions`
    );

    const certificate = passed ? await checkAndIssueCertificate(student.id, quiz.course_id) : null;
    return NextResponse.json({ ok: true, score, total, passed, scored: !!quiz.is_scored, passPct: quiz.pass_pct, certificate });
  } catch (e) {
    console.error('quiz attempt', e);
    return NextResponse.json({ error: 'Could not submit quiz. Try again.' }, { status: 500 });
  }
}
