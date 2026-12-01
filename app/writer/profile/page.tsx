import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import ProfileForm from '@/components/writer/ProfileForm';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Writer Profile · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function WriterProfilePage() {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/profile');

  await ensureWriterSchema();
  const rows = await safeQuery(
    `SELECT id, name, email, bio, avatar_url, status FROM writer_users WHERE id=$1`,
    [writer.id]
  );
  const profile = rows[0];
  if (!profile) return redirect('/login?next=/writer/profile');

  const content = (
    <div className="space-y-10">
      <SectionHeader
        title="Your Profile"
        subtitle="This is how readers see you on your stories."
        actions={
          <Link href="/writer/dashboard" className="text-sm font-semibold text-accent hover:text-accent-2 inline-flex items-center gap-1">
            ← Back to dashboard
          </Link>
        }
      />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <ProfileForm
          initialName={profile.name}
          initialBio={profile.bio || ''}
          initialAvatar={profile.avatar_url || ''}
          email={profile.email}
          status={profile.status}
        />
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
