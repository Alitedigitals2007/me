import Link from 'next/link';
import AdminApiButton from '@/components/academy/AdminApiButton';
import CourseForm from '@/components/academy/CourseForm';
import getPool from '@/lib/db';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { coursePriceNumber } from '@/lib/academy';
import { formatDateTime } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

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

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Academy"
        subtitle="Courses, curriculum, students and certificates."
        actions={
          <div className="flex gap-2">
            <Link href="/admin/submissions" className="px-4 py-2 rounded-full text-xs font-semibold bg-paper ring-1 ring-line hover:ring-accent/50">Grade submissions</Link>
            <Link href="/academy" target="_blank" className="px-4 py-2 rounded-full text-xs font-semibold bg-paper ring-1 ring-line hover:ring-accent/50">View public page ↗</Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Students', s.students, 'Registered accounts', '🎓'],
          ['Enrollments', s.enrollments, 'Active + completed', '📚'],
          ['To grade', s.pending, 'Pending submissions', '📝'],
          ['Certificates', s.certs, 'Issued', '🏆']
        ].map(([label, value, sub, icon]) => (
          <div key={label} className={`relative overflow-hidden rounded-3xl bg-card ring-1 shadow-card p-6 hover:-translate-y-1 hover:shadow-lift transition-all group`}>
            <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
            <div className="relative z-10 flex items-end justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">{label}</span>
              <span className="text-xl font-bold text-ink">{icon}</span>
            </div>
            <p className="font-display font-extrabold text-2xl md:text-3xl mt-1">{value}</p>
            <p className="text-[11px] text-muted mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Create new course" subtitle="Add a course to the academy catalog" />
        <CourseForm />
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Course catalog" subtitle="All courses in the academy" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-paper text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="text-left px-5 py-3">Course</th>
                  <th className="text-left px-5 py-3">Price</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-left px-5 py-3">Type</th>
                  <th className="text-left px-5 py-3">Students</th>
                  <th className="text-left px-5 py-3">To grade</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {courses.length === 0 && (
                  <tr><td colSpan={7} className="px-5 py-12 text-center text-muted">No courses yet — create the first one above.</td></tr>
                )}
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-ink/[0.02] transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {c.image_url ? (
                          <img src={c.image_url} alt="" className="w-14 h-10 rounded-lg object-cover ring-1 ring-line bg-paper shrink-0" />
                        ) : (
                          <span className="w-14 h-10 rounded-lg bg-paper ring-1 ring-line grid place-items-center text-[10px] text-muted shrink-0">no image</span>
                        )}
                        <div className="min-w-0">
                          <Link href={`/admin/courses/${c.id}`} className="font-display font-bold text-sm truncate group-hover:text-accent transition-colors block">{c.title}</Link>
                          <p className="text-xs text-muted font-mono">/academy/{c.slug || c.id}</p>
                          <p className="text-xs text-muted">{formatDateTime(c.created_at)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">{coursePriceNumber(c.price) > 0 ? `₦${coursePriceNumber(c.price).toLocaleString()}` : 'Free'}</td>
                    <td className="px-5 py-3">
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${c.status === 'published' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>{c.status}</span>
                    </td>
                    <td className="px-5 py-3 text-xs">{c.delivery}</td>
                    <td className="px-5 py-3">{c.students}</td>
                    <td className="px-5 py-3">{c.pending > 0 ? <span className="font-bold text-amber-600">{c.pending}</span> : 0}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/admin/courses/${c.id}`} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent text-white">Open studio</Link>
                        <AdminApiButton url={`/api/admin/academy/courses/${c.id}`} method="DELETE" label="Delete" tone="danger" confirmText={`Delete "${c.title}" and ALL its lessons, assignments and enrollments?`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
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
