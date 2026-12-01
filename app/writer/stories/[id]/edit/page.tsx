import StoryForm from '@/components/writer/StoryForm';
import { getWriter } from '@/lib/writer-session';
import getPool from '@/lib/db';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import type { Story } from '@/lib/types';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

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

  const content = (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/writer/dashboard" className="text-sm font-semibold text-accent hover:text-accent-2 inline-flex items-center gap-1 mb-2">
            ← Back to dashboard
          </Link>
          <h1 className="font-display font-extrabold uppercase text-3xl md:text-5xl tracking-[-0.03em] leading-tight">
            Edit <span className="text-gradient">Story</span>
          </h1>
        </div>
        {story.status === 'published' && (
          <a
            href={`/stories/${story.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-full text-sm font-semibold bg-paper ring-1 ring-line hover:ring-accent/50 transition-all"
          >
            View Live
          </a>
        )}
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <StoryForm initialData={story} />
      </div>
    </div>
  );

  const writerNavItems = [
    { href: '/writer/dashboard', label: 'Dashboard', icon: '🏠' },
    { href: '/writer/stories/new', label: 'New Story', icon: '✍️' },
    { href: '/writer/stats', label: 'Stats', icon: '📊' },
    { href: '/writer/profile', label: 'Profile', icon: '👤' }
  ];

  return <AppShell navItems={writerNavItems}>{content}</AppShell>;
}
