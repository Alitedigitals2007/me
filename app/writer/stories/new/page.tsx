import StoryForm from '@/components/writer/StoryForm';
import { getWriter } from '@/lib/writer-session';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'New Story · ALITE' };

export default async function NewStoryPage() {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/stories/new');

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="New Story"
        subtitle="Create and publish your next story."
        actions={
          <Link href="/writer/dashboard" className="text-sm font-semibold text-accent hover:text-accent-2 inline-flex items-center gap-1">
            ← Back to dashboard
          </Link>
        }
      />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <StoryForm />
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
