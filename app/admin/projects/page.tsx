import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import ProjectForm from '@/components/admin/ProjectForm';
import getPool from '@/lib/db';
import { parseGallery } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Projects · ALITE' };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ new?: string; edit?: string }> }) {
  const sp = await searchParams;
  const { rows } = await getPool().query('SELECT * FROM projects ORDER BY order_index ASC, created_at DESC');
  const editingRaw = sp.edit ? rows.find((r) => String(r.id) === sp.edit) : null;
  const editing = editingRaw
    ? { ...editingRaw, gallery_images: JSON.stringify(parseGallery(editingRaw.gallery_images)) }
    : null;

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Projects"
        subtitle="Portfolio entries shown on the public site."
        actions={
          <Link href="/admin/projects?new=1" className="rounded-full bg-gradient-cta text-white text-xs font-semibold px-5 py-2.5 shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all">
            + New project
          </Link>
        }
      />

      {(sp.new || editing) && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SectionHeader title={editing ? 'Edit project' : 'New project'} subtitle={editing ? `Editing "${editing.title}"` : 'Create a new portfolio project'} />
          <ProjectForm editing={editing} />
        </div>
      )}

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="All projects" subtitle={rows.length ? `${rows.length} project${rows.length === 1 ? '' : 's'} in your portfolio` : 'No projects yet'} />
        <div className="space-y-3">
          {rows.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-4 rounded-xl bg-card ring-1 ring-line px-4 py-3 hover:ring-accent/50 transition-all">
              <div className="min-w-0 flex items-center gap-3">
                {p.image_url && <img src={p.image_url} alt="" className="w-12 h-10 rounded-lg object-cover ring-1 ring-line" />}
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm truncate">
                    {p.title} {p.featured && <span className="text-xs text-accent font-bold">★</span>}
                  </p>
                  <p className="text-xs text-muted truncate">{p.stack || p.slug}</p>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Link href={`/admin/projects?edit=${p.id}`} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line text-ink-soft hover:ring-accent/50">
                  Edit
                </Link>
                <ActionButton url={`/api/admin/projects/delete/${p.id}`} label="Delete" tone="danger" confirmText="Delete this project?" />
              </div>
            </div>
          ))}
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
