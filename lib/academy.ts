import crypto from 'crypto';
import getPool from './db';
import { ensureAcademySchema } from './academy-schema';

export interface AcademyCourse {
  id: number;
  title: string;
  slug: string;
  description: string;
  price: string;
  image_url: string;
  status: string;
  delivery: string;
  level: string;
  duration: string;
  link: string;
  order_index: number;
  animation_text: string;
  text_animation: string;
  animation_speed: number;
}

export interface Lesson {
  id: number;
  module_id: number | null;
  course_id: number;
  title: string;
  content: string;
  video_url: string;
  material_url: string;
  material_name: string;
  order_index: number;
  is_free_preview: boolean;
  attachment_url: string;
  attachment_name: string;
}

export async function getPublishedCourses(): Promise<AcademyCourse[]> {
  await ensureAcademySchema();
  const { rows } = await getPool().query(
    `SELECT id, title, slug, description, price, image_url, status, delivery, level, duration, link, order_index,
            animation_text, text_animation, animation_speed
     FROM courses WHERE status='published' ORDER BY order_index ASC, id ASC`
  );
  return rows;
}

export async function getCourseBySlug(slug: string): Promise<AcademyCourse | null> {
  await ensureAcademySchema();
  const { rows } = await getPool().query(
    `SELECT id, title, slug, description, price, image_url, status, delivery, level, duration, link, order_index,
            animation_text, text_animation, animation_speed
     FROM courses WHERE slug=$1 AND status='published'`,
    [slug]
  );
  return rows[0] ?? null;
}

export async function getCourseById(id: number): Promise<AcademyCourse | null> {
  await ensureAcademySchema();
  const { rows } = await getPool().query('SELECT * FROM courses WHERE id=$1', [id]);
  return rows[0] ?? null;
}

export async function getCurriculum(courseId: number): Promise<{ id: number; title: string; lessons: Lesson[] }[]> {
  await ensureAcademySchema();
  const [mods, lessons] = await Promise.all([
    getPool().query('SELECT id, title FROM modules WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [courseId]),
    getPool().query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [courseId])
  ]);
  return mods.rows.map((m) => ({
    ...m,
    lessons: lessons.rows.filter((l) => l.module_id === m.id)
  }));
}

export async function getAllLessons(courseId: number): Promise<Lesson[]> {
  await ensureAcademySchema();
  const { rows } = await getPool().query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [courseId]);
  return rows;
}

export async function getLesson(lessonId: number): Promise<Lesson | null> {
  await ensureAcademySchema();
  const { rows } = await getPool().query('SELECT * FROM lessons WHERE id=$1', [lessonId]);
  return rows[0] ?? null;
}

export async function getEnrollment(studentId: number, courseId: number) {
  await ensureAcademySchema();
  const { rows } = await getPool().query(
    'SELECT * FROM enrollments WHERE student_id=$1 AND course_id=$2',
    [studentId, courseId]
  );
  return rows[0] ?? null;
}

export async function getCourseProgress(studentId: number, courseId: number) {
  await ensureAcademySchema();
  const [{ rows: totalRows }, { rows: doneRows }] = await Promise.all([
    getPool().query('SELECT COUNT(*)::int AS n FROM lessons WHERE course_id=$1', [courseId]),
    getPool().query('SELECT COUNT(*)::int AS n FROM lesson_progress WHERE student_id=$1 AND course_id=$2', [studentId, courseId])
  ]);
  const total = totalRows[0]?.n ?? 0;
  const done = doneRows[0]?.n ?? 0;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function coursePriceNumber(price: string | number): number {
  const n = Number(price);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function isEnrollmentActive(e: { status: string } | null): boolean {
  return !!e && (e.status === 'active' || e.status === 'completed');
}

export function lessonUnlocked(lesson: Lesson, enrolled: boolean): boolean {
  return enrolled || lesson.is_free_preview;
}

export interface LessonGate {
  lessonId: number;
  assignmentId: number;
  title: string;
  satisfied: boolean;
  requirement: string;
}

// Assignments marked "required for next lesson" lock every lesson after their own.
// Scored assignments need a passing grade; unscored ones only need a review.
export async function getLessonGates(studentId: number, courseId: number): Promise<{ blocked: Set<number>; gates: LessonGate[] }> {
  await ensureAcademySchema();
  const [{ rows: lessons }, { rows: gates }] = await Promise.all([
    getPool().query('SELECT id, title, order_index FROM lessons WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [courseId]),
    getPool().query(
      `SELECT a.id AS assignment_id, a.lesson_id, a.title, a.max_score, a.is_scored,
              s.status, s.score
       FROM assignments a
       LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=$1
       WHERE a.course_id=$2 AND a.required_for_next_lesson=true AND a.lesson_id IS NOT NULL
       ORDER BY a.id ASC`,
      [studentId, courseId]
    )
  ]);

  const gateList: LessonGate[] = gates.map((g) => {
    const scored = !!g.is_scored;
    const passMark = Math.ceil(Number(g.max_score || 0) * 0.6);
    const passed = g.score !== null && g.score !== undefined && Number(g.score) >= passMark;
    return {
      lessonId: Number(g.lesson_id),
      assignmentId: Number(g.assignment_id),
      title: g.title,
      satisfied: g.status === 'graded' && (!scored || passed),
      requirement: scored ? `graded with at least ${passMark}/${g.max_score}` : 'marked as reviewed'
    };
  });

  const blocked = new Set<number>();
  const firstOpen = gateList.find((g) => !g.satisfied);
  if (firstOpen) {
    const idx = lessons.findIndex((l) => Number(l.id) === firstOpen.lessonId);
    for (let i = idx + 1; i < lessons.length; i++) blocked.add(Number(lessons[i].id));
  }
  return { blocked, gates: gateList };
}

export async function getNextLesson(studentId: number, courseId: number): Promise<Lesson | null> {
  await ensureAcademySchema();
  const [lessonsRes, doneRes, gateInfo] = await Promise.all([
    getPool().query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [courseId]),
    getPool().query('SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2', [studentId, courseId]),
    getLessonGates(studentId, courseId)
  ]);
  const done = new Set(doneRes.rows.map((r) => r.lesson_id));
  return lessonsRes.rows.find((l) => !done.has(l.id) && !gateInfo.blocked.has(Number(l.id))) ?? null;
}

// Certificate: all lessons done AND every assignment submitted/reviewed (scored ones need >= 60%)
// AND every quiz completed/passed AND a designated final exam completed/passed.
export async function checkAndIssueCertificate(studentId: number, courseId: number): Promise<string | null> {
  await ensureAcademySchema();
  const progress = await getCourseProgress(studentId, courseId);
  if (progress.total === 0 || progress.done < progress.total) return null;

  const { rows: assigns } = await getPool().query('SELECT id, max_score, is_scored FROM assignments WHERE course_id=$1', [courseId]);
  if (assigns.length) {
    const { rows: subs } = await getPool().query(
      `SELECT s.assignment_id, s.score, s.status FROM submissions s
       WHERE s.student_id=$1 AND s.assignment_id = ANY($2::int[])`,
      [studentId, assigns.map((a) => a.id)]
    );
    const ok = assigns.every((a) => {
      const s = subs.find((x) => x.assignment_id === a.id);
      if (!s || s.status !== 'graded') return false;
      if (!a.is_scored) return true;
      return s.score !== null && s.score >= Math.ceil(Number(a.max_score) * 0.6);
    });
    if (!ok) return null;
  }

  const { rows: quizzes } = await getPool().query('SELECT id, is_final_exam, is_scored FROM quizzes WHERE course_id=$1', [courseId]);
  if (quizzes.length) {
    for (const q of quizzes) {
      const { rows: attempts } = await getPool().query(
        'SELECT passed FROM quiz_attempts WHERE quiz_id=$1 AND student_id=$2 ORDER BY id DESC LIMIT 1',
        [q.id, studentId]
      );
      if (!attempts[0]) return null;
      if (q.is_scored && !attempts[0].passed) return null;
    }
  }

  // A final exam must exist and be passed before a certificate can be issued.
  if (!quizzes.some((q) => q.is_final_exam)) return null;

  const existing = await getPool().query('SELECT code FROM certificates WHERE student_id=$1 AND course_id=$2', [studentId, courseId]);
  if (existing.rows[0]) return existing.rows[0].code;

  const code = `ALITE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  await getPool().query(
    `INSERT INTO certificates (student_id, course_id, code) VALUES ($1, $2, $3)
     ON CONFLICT (student_id, course_id) DO NOTHING`,
    [studentId, courseId, code]
  );
  await getPool().query(`UPDATE enrollments SET status='completed', completed_at=now() WHERE student_id=$1 AND course_id=$2 AND status='active'`, [
    studentId,
    courseId
  ]);
  return code;
}

export function embedVideoUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/shorts/')) return `https://www.youtube.com/embed/${u.pathname.split('/')[2]}`;
      return `https://www.youtube.com/embed${u.pathname.replace('/watch', '')}`;
    }
    if (u.hostname === 'youtu.be') return `https://www.youtube.com/embed${u.pathname}`;
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean).pop();
      return `https://player.vimeo.com/video/${id}`;
    }
    if (u.hostname.includes('drive.google.com')) {
      const match = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) return `https://drive.google.com/file/d/${match[1]}/preview`;
    }
    return url;
  } catch {
    return url;
  }
}
