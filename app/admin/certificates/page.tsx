import Link from 'next/link';
import AdminApiButton from '@/components/academy/AdminApiButton';
import IssueCertForm from '@/components/academy/IssueCertForm';
import getPool from '@/lib/db';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { PageHeader, Panel, StatCard, EmptyState, TableCard, ui } from '@/components/app/UiKit';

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

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Academy"
        title="Certificates"
        subtitle={`${certs.length} issued · students earn them automatically on completion`}
        actions={
          <Link href="/admin/academy" className={ui.btnGhost}>
            📚 Course studio
          </Link>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Issued" value={certs.length} icon="🏆" hint="All-time certificates" />
        <StatCard label="Students" value={students.length} icon="🎓" hint="Available to issue to" />
        <StatCard label="Courses" value={courses.length} icon="📚" hint="In the academy" />
      </div>

      <Panel title="Issue manually" subtitle="Manually issue a certificate to a student">
        <IssueCertForm students={students} courses={courses} />
      </Panel>

      <Panel title="Issued certificates" subtitle="All certificates awarded to students">
        {certs.length === 0 ? (
          <EmptyState icon="🏆" title="No certificates issued yet" hint="They appear here automatically when students complete courses, or issue one manually above." />
        ) : (
          <TableCard minWidth="700px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Student</th>
              <th className={`text-left ${ui.cell}`}>Course</th>
              <th className={`text-left ${ui.cell}`}>Code</th>
              <th className={`text-left ${ui.cell}`}>Issued</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {certs.map((c) => (
              <tr key={c.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{c.student_name}</p>
                    <p className="text-xs text-muted truncate">{c.email}</p>
                  </div>
                </td>
                <td className={`${ui.cell} text-ink-soft`}>{c.course_title}</td>
                <td className={`${ui.cell} font-mono text-xs`}>{c.code}</td>
                <td className={`${ui.cell} text-xs text-muted tabular-nums`}>{new Date(c.issued_at).toLocaleDateString('en-GB')}</td>
                <td className={ui.cell}>
                  <div className="flex justify-end gap-2">
                    <a href={`/certificates/${c.code}`} target="_blank" className={ui.iconBtn}>View</a>
                    <AdminApiButton url={`/api/admin/academy/certificates/${c.id}`} method="DELETE" label="Revoke" tone="danger" confirmText="Revoke this certificate?" />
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
