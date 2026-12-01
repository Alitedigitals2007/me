import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import PostForm from '@/components/admin/PostForm';
import LocalTime from '@/components/admin/LocalTime';
import getPool from '@/lib/db';
import { PageHeader, Panel, Badge, EmptyState, TableCard, ui } from '@/components/app/UiKit';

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

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Blog"
        subtitle={`${rows.length} post${rows.length === 1 ? '' : 's'} — write, schedule and publish.`}
        actions={
          <Link href="/admin/blog?new=1" className={ui.btn}>
            + New post
          </Link>
        }
      />

      {(sp.new || editing) && (
        <Panel
          title={editing ? 'Edit post' : 'New post'}
          subtitle={editing ? `Editing "${editing.title}"` : 'Create a new blog post'}
        >
          <PostForm editing={editing} />
        </Panel>
      )}

      <Panel title="All posts" subtitle="Published, scheduled, and draft posts">
        {rows.length === 0 ? (
          <EmptyState icon="📰" title="No posts yet" hint="Create your first post with the + New post button." />
        ) : (
          <TableCard minWidth="860px" head={
            <tr>
              <th className={`text-left ${ui.cell}`}>Post</th>
              <th className={`text-left ${ui.cell}`}>Engagement</th>
              <th className={`text-left ${ui.cell}`}>Status</th>
              <th className={`text-right ${ui.cell}`}>Actions</th>
            </tr>
          }>
            {rows.map((post) => (
              <tr key={post.id} className={ui.rowHover}>
                <td className={ui.cell}>
                  <div className="min-w-0 max-w-md">
                    <p className="font-display font-bold text-sm truncate">{post.title}</p>
                    <p className="text-xs text-muted truncate">
                      {post.tags || 'no tags'} · <LocalTime value={post.publish_at} />
                    </p>
                  </div>
                </td>
                <td className={`${ui.cell} text-xs text-muted tabular-nums`}>
                  {post.like_count} like{post.like_count === 1 ? '' : 's'} · {post.comment_count} comment{post.comment_count === 1 ? '' : 's'}
                </td>
                <td className={ui.cell}>
                  <Badge tone={post.status === 'published' ? 'success' : post.status === 'scheduled' ? 'warning' : 'neutral'}>
                    {post.status}
                  </Badge>
                </td>
                <td className={ui.cell}>
                  <div className="flex justify-end gap-2">
                    {post.status !== 'published' && (
                      <ActionButton url={`/api/admin/posts/publish/${post.id}`} label="Publish" tone="success" />
                    )}
                    <Link href={`/admin/blog?edit=${post.id}`} className={ui.iconBtn}>
                      Edit
                    </Link>
                    <ActionButton url={`/api/admin/posts/delete/${post.id}`} label="Delete" tone="danger" confirmText="Delete this post?" />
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
