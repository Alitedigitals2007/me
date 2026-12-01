import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import ProjectForm from '@/components/admin/ProjectForm';
import getPool from '@/lib/db';
import { parseGallery } from '@/lib/utils';
import { PageHeader, Panel, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Projects · ALITE' };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ new?: string; edit?: string }> }) {
  const sp = await searchParams;
  const { rows } = await getPool().query('SELECT * FROM projects ORDER BY order_index ASC, created_at DESC');
  const editingRaw = sp.edit ? rows.find((r) => String(r.id) === sp.edit) : null;
  const editing = editingRaw
    ? { ...editingRaw, gallery_images: JSON.stringify(parseGallery(editingRaw.gallery_images)) }
    : null;

  const featured = rows.filter((p) => p.featured).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Projects"
        subtitle={`${rows.length} portfolio entr${rows.length === 1 ? 'y' : 'ies'} · ${featured} featured.`}
        actions={
          <Link href="/admin/projects?new=1" className={ui.btn}>
            + New project
          </Link>
        }
      />

      {(sp.new || editing) && (
        <Panel
          title={editing ? 'Edit project' : 'New project'}
          subtitle={editing ? `Editing "${editing.title}"` : 'Create a new portfolio project'}
        >
          <ProjectForm editing={editing} />
        </Panel>
      )}

      <Panel
        title="All projects"
        subtitle={rows.length ? `${rows.length} project${rows.length === 1 ? '' : 's'} in your portfolio` : 'No projects yet'}
      >
        {rows.length === 0 ? (
          <EmptyState icon="🗂️" title="No projects yet" hint="Add your first portfolio entry to showcase your work." />
        ) : (
          <TableCard minWidth="720px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Project</th>
              <th className={`text-left ${ui.cell}`}>Stack</th>
              <th className={`text-left ${ui.cell}`}>Featured</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {rows.map((p) => (
              <tr key={p.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="flex items-center gap-3 min-w-0">
                    {p.image_url ? (
                      <img src={p.image_url} alt="" className="w-12 h-10 rounded-lg object-cover ring-1 ring-line bg-paper shrink-0" />
                    ) : (
                      <span className="w-12 h-10 rounded-lg bg-paper ring-1 ring-line grid place-items-center text-[10px] text-muted shrink-0">
                        No art
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm truncate">{p.title}</p>
                      <p className="text-xs text-muted font-mono truncate">/{p.slug}</p>
                    </div>
                  </div>
                </td>
                <td className={`${ui.cell} text-sm text-ink-soft truncate max-w-[220px]`}>{p.stack || '—'}</td>
                <td className={ui.cell}>
                  {p.featured ? <Badge tone="accent">★ Featured</Badge> : <span className="text-xs text-muted">—</span>}
                </td>
                <td className={ui.cell}>
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/projects?edit=${p.id}`} className={ui.iconBtn}>
                      Edit
                    </Link>
                    <ActionButton url={`/api/admin/projects/delete/${p.id}`} label="Delete" tone="danger" confirmText="Delete this project?" />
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
