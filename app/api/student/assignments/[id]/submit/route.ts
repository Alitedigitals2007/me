import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getEnrollment, isEnrollmentActive, getModuleUnlockState } from '@/lib/academy';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { sendTelegram, siteUrl } from '@/lib/telegram';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const student = await getStudent();
  if (!student) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  if (!rateLimit(`submit:${clientIp(req)}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many submissions. Try again later.' }, { status: 429 });
  }
  try {
    await ensureAcademySchema();
    const { id } = await params;
    const assignmentId = Number(id);
    const { rows: aRows } = await getPool().query('SELECT a.*, c.title AS course_title FROM assignments a JOIN courses c ON c.id=a.course_id WHERE a.id=$1', [assignmentId]);
    if (!aRows.length) return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    const assignment = aRows[0];

    const enrollment = await getEnrollment(student.id, assignment.course_id);
    if (!isEnrollmentActive(enrollment)) return NextResponse.json({ error: 'Enroll in this course first.' }, { status: 403 });

    if (assignment.module_id) {
      const moduleState = await getModuleUnlockState(student.id, assignment.course_id);
      if (moduleState.blocked.has(Number(assignment.module_id))) {
        return NextResponse.json({ error: 'This assignment is locked. Finish the previous module first.' }, { status: 403 });
      }
      // Also require all lessons in this module to be completed
      const { rows: modLessons } = await getPool().query(
        'SELECT id FROM lessons WHERE module_id=$1 AND course_id=$2',
        [assignment.module_id, assignment.course_id]
      );
      if (modLessons.length > 0) {
        const { rows: doneRows } = await getPool().query(
          'SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2 AND lesson_id = ANY($3::int[])',
          [student.id, assignment.course_id, modLessons.map((l) => l.id)]
        );
        const done = new Set(doneRows.map((r) => r.lesson_id));
        const allDone = modLessons.every((l) => done.has(l.id));
        if (!allDone) {
          return NextResponse.json({ error: 'Complete all lessons in this module before submitting the assignment.' }, { status: 403 });
        }
      }
    }

    const body = await req.json();
    const content = String(body.content || '').trim();
    const fileUrl = String(body.file_url || '').trim();
    if (!content && !fileUrl) return NextResponse.json({ error: 'Add your answer or attach a file link.' }, { status: 400 });
    if (content.length > 20000) return NextResponse.json({ error: 'Answer is too long (max 20,000 characters).' }, { status: 400 });

    const { rows: existing } = await getPool().query('SELECT id, status FROM submissions WHERE assignment_id=$1 AND student_id=$2', [assignmentId, student.id]);
    if (existing[0]?.status === 'graded') {
      return NextResponse.json({ error: 'This submission has already been graded.' }, { status: 409 });
    }
    const maxSubmissions = Number(assignment.max_submissions || 0);
    if (maxSubmissions > 0) {
      const used = existing[0]
        ? (await getPool().query('SELECT COUNT(*)::int AS n FROM submission_history WHERE submission_id=$1', [existing[0].id])).rows[0].n
        : 0;
      if (used >= maxSubmissions) {
        return NextResponse.json({ error: `You have used all ${maxSubmissions} submission${maxSubmissions === 1 ? '' : 's'} allowed for this assignment.` }, { status: 403 });
      }
    }
    let submissionId: number;
    if (existing[0]) {
      await getPool().query('UPDATE submissions SET content=$1, file_url=$2, submitted_at=now() WHERE id=$3', [content, fileUrl, existing[0].id]);
      submissionId = existing[0].id;
    } else {
      const { rows: inserted } = await getPool().query(
        'INSERT INTO submissions (assignment_id, student_id, content, file_url) VALUES ($1, $2, $3, $4) RETURNING id',
        [assignmentId, student.id, content, fileUrl]
      );
      submissionId = inserted[0].id;
    }

    // Keep every attempt so admins can review all past answers/files.
    await getPool().query(
      'INSERT INTO submission_history (submission_id, content, file_url) VALUES ($1, $2, $3)',
      [submissionId, content, fileUrl]
    );

    await sendTelegram(
      `📝 <b>New assignment submission</b>\nAssignment: ${assignment.title}\nCourse: ${assignment.course_title}\nStudent: ${student.name} (${student.email})` +
        (fileUrl ? `\n📎 ${fileUrl}` : '') +
        `\n🔗 ${siteUrl()}/admin/submissions`
    );
    return NextResponse.json({ ok: true, message: 'Submitted! You will see your grade here once it is reviewed.' });
  } catch (e) {
    console.error('assignment submit', e);
    return NextResponse.json({ error: 'Submission failed. Try again.' }, { status: 500 });
  }
}
