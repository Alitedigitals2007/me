import Link from 'next/link';
import { notFound } from 'next/navigation';
import CourseStudio from '@/components/academy/CourseStudio';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureAcademySchema } from '@/lib/academy-schema';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Course Studio · ALITE' };
export const dynamic = 'force-dynamic';

export default async function CourseStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) notFound();
  const { id } = await params;
  await ensureAcademySchema();

  const { rows: cRows } = await getPool().query('SELECT * FROM courses WHERE id=$1', [Number(id)]);
  if (!cRows.length) notFound();
  const course = cRows[0];

  const [{ rows: modRows }, { rows: lessonRows }, { rows: assignments }, { rows: quizzes }, { rows: qnRows }, { rows: sessions }] =
    await Promise.all([
      getPool().query('SELECT * FROM modules WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [course.id]),
      getPool().query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY order_index ASC, id ASC', [course.id]),
      getPool().query('SELECT * FROM assignments WHERE course_id=$1 ORDER BY id ASC', [course.id]),
      getPool().query('SELECT * FROM quizzes WHERE course_id=$1 ORDER BY id ASC', [course.id]),
      getPool().query(
        `SELECT qn.* FROM quiz_questions qn JOIN quizzes q ON q.id=qn.quiz_id WHERE q.course_id=$1 ORDER BY qn.order_index ASC, qn.id ASC`,
        [course.id]
      ),
      getPool().query('SELECT * FROM class_sessions WHERE course_id=$1 ORDER BY starts_at ASC', [course.id])
    ]);

  const modules = modRows.map((m) => ({ ...m, lessons: lessonRows.filter((l) => l.module_id === m.id) }));
  const orphans = lessonRows.filter((l) => l.module_id === null);
  if (orphans.length) modules.push({ id: -1, title: 'Ungrouped lessons', order_index: 9999, lessons: orphans });

  const quizData = quizzes.map((q) => ({ ...q, questions: qnRows.filter((qn) => qn.quiz_id === q.id) }));

  const content = (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <Link href="/admin/academy" className="text-sm font-semibold text-accent hover:text-accent-2 inline-flex items-center gap-1 mb-2">
            ← All courses
          </Link>
          <h1 className="font-display font-extrabold uppercase text-3xl md:text-5xl tracking-[-0.03em] leading-tight">
            Course Studio
          </h1>
          <p className="text-sm text-muted mt-1">{course.title}</p>
        </div>
        <Link href={`/academy/${course.slug}`} target="_blank" className="px-4 py-2 rounded-full text-xs font-semibold bg-paper ring-1 ring-line hover:ring-accent/50">
          View public page ↗
        </Link>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <CourseStudio
          course={course}
          modules={modules}
          assignments={assignments}
          quizzes={quizData}
          sessions={sessions}
        />
      </div>
    </div>
  );

  const adminNavItems = [
    { href: '/admin', label: 'Dashboard', icon: '🏠' },
    { href: '/admin/academy', label: 'Academy', icon: '📚' },
    { href: '/admin/students', label: 'Students', icon: '🎓' },
    { href: '/admin/submissions', label: 'Submissions', icon: '📝' }
  ];

  return <AppShell navItems={adminNavItems}>{content}</AppShell>;
}
