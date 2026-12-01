import AdminApiButton from '@/components/academy/AdminApiButton';
import IssueCertForm from '@/components/academy/IssueCertForm';
import getPool from '@/lib/db';
import { ensureAcademySchema } from '@/lib/academy-schema';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata: { title: string } = { title: 'Certificates · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminCertificatesPage() {
  await ensureAcademySchema();
  const [{ rows: certs }, { rows: students }, { rows: courses }] = await Promise.all([
    getPool().query(
      `SELECT cert.id, cert.code, cert.issued_at, s.name AS student_name, s.email, c.title AS course_title, c.slug
       FROM certificates cert
       JOIN students s ON s.id = cert.student_id
       JOIN courses c ON c.id = cert.course_id
       ORDER BY cert.issued_at DESC`
    ),
    getPool().query('SELECT id, name, email FROM students ORDER BY name ASC'),
    getPool().query('SELECT id, title FROM courses ORDER BY title ASC')
  ]);

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Certificates"
        subtitle={`${certs.length} issued · students earn them automatically on completion`}
      />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Issue manually" subtitle="Manually issue a certificate to a student" />
        <IssueCertForm students={students} courses={courses} />
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Issued certificates" subtitle="All certificates awarded to students" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-paper text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="text-left px-5 py-3">Student</th>
                  <th className="text-left px-5 py-3">Course</th>
                  <th className="text-left px-5 py-3">Code</th>
                  <th className="text-left px-5 py-3">Issued</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {certs.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-12 text-center text-muted">No certificates issued yet.</td></tr>
                )}
                {certs.map((c) => (
                  <tr key={c.id} className="hover:bg-ink/[0.02] transition-colors">
                    <td className="px-5 py-3">
                      <p className="font-semibold">{c.student_name}</p>
                      <p className="text-xs text-muted">{c.email}</p>
                    </td>
                    <td className="px-5 py-3">{c.course_title}</td>
                    <td className="px-5 py-3 font-mono text-xs">{c.code}</td>
                    <td className="px-5 py-3 text-xs text-muted">{new Date(c.issued_at).toLocaleDateString('en-GB')}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <a href={`/certificates/${c.code}`} target="_blank" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line hover:ring-accent/50">View</a>
                        <AdminApiButton url={`/api/admin/academy/certificates/${c.id}`} method="DELETE" label="Revoke" tone="danger" confirmText="Revoke this certificate?" />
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
