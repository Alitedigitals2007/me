import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { checkAndIssueCertificate } from '@/lib/academy';

export const runtime = 'nodejs';

const PATCHABLE: Record<string, string[]> = {
  courses: ['title', 'slug', 'description', 'price', 'status', 'delivery', 'level', 'duration', 'image_url', 'link', 'order_index', 'is_own_product', 'animation_text', 'text_animation', 'animation_speed'],
  modules: ['title', 'order_index'],
  lessons: ['title', 'content', 'video_url', 'material_url', 'material_name', 'order_index', 'is_free_preview', 'module_id', 'attachment_url', 'attachment_name'],
  assignments: ['title', 'instructions', 'due_at', 'max_score', 'lesson_id', 'module_id', 'is_scored', 'max_submissions', 'required_for_next_lesson', 'required_for_next_module'],
  quizzes: ['title', 'pass_pct', 'lesson_id', 'module_id', 'is_final_exam', 'is_scored', 'max_attempts', 'time_limit', 'required_for_next_module'],
  questions: ['question', 'options', 'correct_index', 'order_index'],
  sessions: ['title', 'starts_at', 'join_url', 'recording_url'],
  students: ['status', 'name'],
  submissions: ['score', 'feedback', 'status'],
  enrollments: ['status']
};

const DELETABLE = new Set(['courses', 'modules', 'lessons', 'assignments', 'quizzes', 'questions', 'sessions', 'students', 'certificates', 'enrollments', 'submissions']);

const TABLES: Record<string, string> = {
  courses: 'courses',
  modules: 'modules',
  lessons: 'lessons',
  assignments: 'assignments',
  quizzes: 'quizzes',
  questions: 'quiz_questions',
  sessions: 'class_sessions',
  students: 'students',
  submissions: 'submissions',
  certificates: 'certificates',
  enrollments: 'enrollments'
};

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ entity: string; id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const { entity, id } = await params;
    const cols = PATCHABLE[entity];
    if (!cols) return NextResponse.json({ error: 'Unknown entity' }, { status: 400 });
    await ensureAcademySchema();
    const body = await req.json();

    const data: Record<string, unknown> = {};
    for (const col of cols) {
      if (body[col] !== undefined) {
        data[col] = body[col] === '' && (col.endsWith('_at') || col === 'lesson_id' || col === 'module_id') ? null : body[col];
      }
    }
    if (!Object.keys(data).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

    if (entity === 'submissions') {
      const { rows: aRows } = await getPool().query(
        'SELECT a.max_score, a.is_scored FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.id=$1',
        [Number(id)]
      );
      if (!aRows.length) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      if (data.score !== undefined && data.score !== null) {
        if (!aRows[0].is_scored) return NextResponse.json({ error: 'This assignment is unscored — mark it as reviewed instead.' }, { status: 400 });
        const n = Number(data.score);
        if (!Number.isFinite(n) || n < 0 || n > Number(aRows[0].max_score)) {
          return NextResponse.json({ error: `Score must be between 0 and ${aRows[0].max_score}` }, { status: 400 });
        }
        data.score = n;
        data.status = 'graded';
      }
      if (data.status === 'graded') data.graded_at = new Date().toISOString();
      if (data.status !== undefined && data.status !== null && !['pending', 'graded'].includes(String(data.status))) {
        return NextResponse.json({ error: 'Invalid submission status' }, { status: 400 });
      }
    }

    const keys = Object.keys(data);
    const setClause = keys.map((k, i) => `${k}=$${i + 1}`).join(', ');
    const { rows } = await getPool().query(
      `UPDATE ${TABLES[entity]} SET ${setClause} WHERE id=$${keys.length + 1} RETURNING *`,
      [...keys.map((k) => data[k]), Number(id)]
    );
    if (!rows.length) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (entity === 'quizzes' && rows[0].is_final_exam) {
      await getPool().query('UPDATE quizzes SET is_final_exam=false WHERE course_id=$1 AND id<>$2', [rows[0].course_id, rows[0].id]);
    }

    if (entity === 'submissions' && rows[0].status === 'graded') {
      try {
        const { rows: sRows } = await getPool().query(
          'SELECT s.student_id, a.course_id FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.id=$1',
          [rows[0].id]
        );
        if (sRows[0]) await checkAndIssueCertificate(sRows[0].student_id, sRows[0].course_id);
      } catch (e) {
        console.error('cert after grade', e);
      }
    }

    return NextResponse.json({ ok: true, item: rows[0] });
  } catch (e) {
    console.error('academy patch', e);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ entity: string; id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const { entity, id } = await params;
    if (!DELETABLE.has(entity)) return NextResponse.json({ error: 'Unknown entity' }, { status: 400 });
    await ensureAcademySchema();
    const { rowCount } = await getPool().query(`DELETE FROM ${TABLES[entity]} WHERE id=$1`, [Number(id)]);
    if (!rowCount) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('academy delete', e);
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  }
}
