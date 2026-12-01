import AdminApiButton from '@/components/academy/AdminApiButton';
import getPool from '@/lib/db';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { formatDateTime } from '@/lib/utils';
import { PageHeader, Panel, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Students · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminStudentsPage() {
  await ensureAcademySchema();
  const { rows: students } = await getPool().query(
    `SELECT s.id, s.name, s.email, s.status, s.created_at,
            COALESCE(e.n, 0)::int AS courses,
            COALESCE(c.certs, 0)::int AS certs
     FROM students s
     LEFT JOIN (SELECT student_id, COUNT(*) AS n FROM enrollments WHERE status IN ('active','completed') GROUP BY student_id) e ON e.student_id = s.id
     LEFT JOIN (SELECT student_id, COUNT(*) AS certs FROM certificates GROUP BY student_id) c ON c.student_id = s.id
     ORDER BY s.created_at DESC`
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Academy"
        title="Students"
        subtitle={`${students.length} registered account${students.length === 1 ? '' : 's'}`}
      />

      <Panel>
        {students.length === 0 ? (
          <EmptyState icon="🎓" title="No students yet" hint="Students appear here as soon as they register for a course." />
        ) : (
          <TableCard minWidth="760px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Student</th>
              <th className={`text-left ${ui.cell}`}>Joined</th>
              <th className={`text-left ${ui.cell}`}>Courses</th>
              <th className={`text-left ${ui.cell}`}>Certs</th>
              <th className={`text-left ${ui.cell}`}>Status</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {students.map((s) => (
              <tr key={s.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="flex items-center gap-3">
                    <span className="grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-accent/15 to-cyan-accent/15 text-xs font-black uppercase text-accent shrink-0">
                      {(s.name || '?').slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{s.name}</p>
                      <p className="text-xs text-muted truncate">{s.email}</p>
                    </div>
                  </div>
                </td>
                <td className={`${ui.cell} text-xs text-muted`}>{formatDateTime(s.created_at)}</td>
                <td className={`${ui.cell} font-semibold tabular-nums`}>{s.courses}</td>
                <td className={`${ui.cell} font-semibold tabular-nums`}>{s.certs}</td>
                <td className={ui.cell}>
                  <Badge tone={s.status === 'active' ? 'success' : 'danger'}>{s.status}</Badge>
                </td>
                <td className={ui.cell}>
                  <div className="flex justify-end gap-2">
                    <AdminApiButton
                      url={`/api/admin/academy/students/${s.id}`}
                      method="PATCH"
                      body={{ status: s.status === 'active' ? 'disabled' : 'active' }}
                      label={s.status === 'active' ? 'Disable' : 'Enable'}
                      tone={s.status === 'active' ? 'danger' : 'success'}
                    />
                    <AdminApiButton url={`/api/admin/academy/students/${s.id}`} method="DELETE" label="Delete" tone="danger" confirmText={`Delete ${s.name} and all their progress, submissions and certificates?`} />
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
