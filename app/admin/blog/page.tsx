import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import PostForm from '@/components/admin/PostForm';
import LocalTime from '@/components/admin/LocalTime';
import getPool from '@/lib/db';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Blog · ALITE' };

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ new?: string; edit?: string }> }) {
  const sp = await searchParams;
  const { rows } = await getPool().query(
    `SELECT bp.id, bp.title, bp.slug, bp.status, bp.publish_at, bp.tags, bp.like_count,
            COALESCE(bc.comment_count, 0)::int AS comment_count
     FROM blog_posts bp
     LEFT JOIN (
       SELECT post_id, COUNT(*) AS comment_count
       FROM blog_comments
       WHERE is_approved = true
       GROUP BY post_id
     ) bc ON bc.post_id = bp.id
     ORDER BY COALESCE(bp.publish_at, bp.created_at) DESC`
  );
  const editing = sp.edit ? (await getPool().query('SELECT * FROM blog_posts WHERE id=$1', [sp.edit])).rows[0] ?? null : null;

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Blog"
        subtitle="Manage blog posts and schedule."
        actions={
          <Link href="/admin/blog?new=1" className="rounded-full bg-gradient-cta text-white text-xs font-semibold px-5 py-2.5 shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all">
            + New post
          </Link>
        }
      />

      {(sp.new || editing) && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SectionHeader title={editing ? 'Edit post' : 'New post'} subtitle={editing ? `Editing "${editing.title}"` : 'Create a new blog post'} />
          <PostForm editing={editing} />
        </div>
      )}

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="All posts" subtitle="Published, scheduled, and draft posts" />
        <div className="space-y-2">
          {rows.map((post) => (
            <div key={post.id} className="flex items-center justify-between gap-4 rounded-xl bg-card ring-1 ring-line px-4 py-3">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm truncate">{post.title}</p>
                <p className="text-xs text-muted truncate">
                  {post.tags || 'no tags'} · <LocalTime value={post.publish_at} /> · {post.like_count} like{post.like_count === 1 ? '' : 's'} · {post.comment_count} comment{post.comment_count === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  post.status === 'published' ? 'bg-success/10 text-success' :
                  post.status === 'scheduled' ? 'bg-warning/15 text-warning-strong' :
                  'bg-paper ring-1 ring-line text-muted'
                }`}>
                  {post.status}
                </span>
                {post.status !== 'published' && (
                  <ActionButton url={`/api/admin/posts/publish/${post.id}`} label="Publish" tone="success" />
                )}
                <Link href={`/admin/blog?edit=${post.id}`} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line text-ink-soft hover:ring-accent/50">
                  Edit
                </Link>
                <ActionButton url={`/api/admin/posts/delete/${post.id}`} label="Delete" tone="danger" confirmText="Delete this post?" />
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
