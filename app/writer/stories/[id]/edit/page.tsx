import StoryForm from '@/components/writer/StoryForm';
import { getWriter } from '@/lib/writer-session';
import getPool from '@/lib/db';
import { redirect, notFound } from 'next/navigation';
import type { Story } from '@/lib/types';
import { PageHeader, Panel, Badge, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Edit Story · ALITE' };

interface Props {
  params: Promise<{ id: string }>;
}

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function EditStoryPage({ params }: Props) {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/dashboard');

  const { id } = await params;
  const rows = await safeQuery('SELECT * FROM stories WHERE id=$1 AND writer_id=$2', [id, writer.id]);
  const story = rows[0] as Story | undefined;
  if (!story) notFound();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Story desk"
        title="Edit story"
        subtitle={story.title}
        actions={
          <>
            <Badge tone={story.status === 'published' ? 'success' : story.status === 'scheduled' ? 'warning' : 'neutral'}>
              {story.status}
            </Badge>
            {story.status === 'published' && (
              <a href={`/stories/${story.slug}`} target="_blank" rel="noopener noreferrer" className={ui.btnSoft}>
                View live ↗
              </a>
            )}
          </>
        }
      />

      <Panel>
        <StoryForm initialData={story} />
      </Panel>
    </div>
  );
}
