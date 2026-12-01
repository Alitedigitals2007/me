import StoryForm from '@/components/writer/StoryForm';
import { getWriter } from '@/lib/writer-session';
import { redirect } from 'next/navigation';
import { PageHeader, Panel } from '@/components/app/UiKit';

export const metadata = { title: 'New Story · ALITE' };

export default async function NewStoryPage() {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/stories/new');

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Story desk"
        title="New story"
        subtitle="Write, polish and publish your next piece."
      />

      <Panel>
        <StoryForm />
      </Panel>
    </div>
  );
}
