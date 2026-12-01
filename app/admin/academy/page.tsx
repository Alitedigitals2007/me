import Link from 'next/link';
import AdminApiButton from '@/components/academy/AdminApiButton';
import CourseForm from '@/components/academy/CourseForm';
import getPool from '@/lib/db';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { coursePriceNumber } from '@/lib/academy';
import { formatDateTime } from '@/lib/utils';
import { PageHeader, Panel, StatCard, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Academy · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminAcademyPage() {
  await ensureAcademySchema();
  const [{ rows: courses }, { rows: stats }] = await Promise.all([
    getPool().query(
      `SELECT c.*, COALESCE(e.n, 0)::int AS students,
              COALESCE(p.pending, 0)::int AS pending
       FROM courses c
       LEFT JOIN (SELECT course_id, COUNT(*) AS n FROM enrollments WHERE status IN ('active','completed') GROUP BY course_id) e ON e.course_id = c.id
       LEFT JOIN (SELECT a.course_id, COUNT(*) AS pending FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.status='pending' GROUP BY a.course_id) p ON p.course_id = c.id
       ORDER BY c.order_index ASC, c.id ASC`
    ),
    getPool().query(
      `SELECT
        (SELECT COUNT(*)::int FROM students) AS students,
        (SELECT COUNT(*)::int FROM enrollments WHERE status IN ('active','completed')) AS enrollments,
        (SELECT COUNT(*)::int FROM submissions WHERE status='pending') AS pending,
        (SELECT COUNT(*)::int FROM certificates) AS certs`
    )
  ]);
  const s = stats[0];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Academy"
        title="Course studio"
        subtitle="Courses, curriculum, students and certificates."
        actions={
          <>
            <Link href="/admin/submissions" className={ui.btnGhost}>
              📝 Grade submissions
            </Link>
            <Link href="/academy" target="_blank" className={ui.btnSoft}>
              View public page ↗
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Students" value={s.students} icon="🎓" hint="Registered accounts" />
        <StatCard label="Enrollments" value={s.enrollments} icon="📚" hint="Active + completed" />
        <StatCard label="To grade" value={s.pending} icon="📝" hint="Pending submissions" alert={s.pending > 0} />
        <StatCard label="Certificates" value={s.certs} icon="🏆" hint="Issued" />
      </div>

      <Panel title="Create new course" subtitle="Add a course to the academy catalog">
        <CourseForm />
      </Panel>

      <Panel title="Course catalog" subtitle={`${courses.length} course${courses.length === 1 ? '' : 's'} in the academy`}>
        {courses.length === 0 ? (
          <EmptyState icon="📚" title="No courses yet" hint="Create the first one above — it takes under a minute." />
        ) : (
          <TableCard minWidth="860px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Course</th>
              <th className={`text-left ${ui.cell}`}>Price</th>
              <th className={`text-left ${ui.cell}`}>Status</th>
              <th className={`text-left ${ui.cell}`}>Type</th>
              <th className={`text-left ${ui.cell}`}>Students</th>
              <th className={`text-left ${ui.cell}`}>To grade</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {courses.map((c) => (
              <tr key={c.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="flex items-center gap-3">
                    {c.image_url ? (
                      <img src={c.image_url} alt="" className="w-14 h-10 rounded-lg object-cover ring-1 ring-line bg-paper shrink-0" />
                    ) : (
                      <span className="w-14 h-10 rounded-lg bg-paper ring-1 ring-line grid place-items-center text-[10px] text-muted shrink-0">no image</span>
                    )}
                    <div className="min-w-0">
                      <Link href={`/admin/courses/${c.id}`} className="font-display font-bold text-sm truncate hover:text-accent transition-colors block">{c.title}</Link>
                      <p className="text-xs text-muted font-mono">/academy/{c.slug || c.id}</p>
                      <p className="text-xs text-muted">{formatDateTime(c.created_at)}</p>
                    </div>
                  </div>
                </td>
                <td className={ui.cell}>{coursePriceNumber(c.price) > 0 ? `₦${coursePriceNumber(c.price).toLocaleString()}` : 'Free'}</td>
                <td className={ui.cell}>
                  <Badge tone={c.status === 'published' ? 'success' : 'warning'}>{c.status}</Badge>
                </td>
                <td className={`${ui.cell} text-xs`}>{c.delivery}</td>
                <td className={`${ui.cell} font-semibold tabular-nums`}>{c.students}</td>
                <td className={ui.cell}>
                  {c.pending > 0 ? <span className="font-bold text-amber-600 tabular-nums">{c.pending}</span> : <span className="text-muted">0</span>}
                </td>
                <td className={ui.cell}>
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/courses/${c.id}`} className={ui.iconBtn}>Open studio</Link>
                    <AdminApiButton url={`/api/admin/academy/courses/${c.id}`} method="DELETE" label="Delete" tone="danger" confirmText={`Delete "${c.title}" and ALL its lessons, assignments and enrollments?`} />
                  </div>
                </td>
              </tr>
            ))}
          </TableCard>
        )}
      </Panel>
    </div>
  );
}
