import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import ProfileForm from '@/components/writer/ProfileForm';
import { PageHeader, Panel } from '@/components/app/UiKit';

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

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Story desk"
        title="Your profile"
        subtitle="This is how readers see you on your stories."
      />

      <Panel title="Public profile" subtitle="Shown on your author page and story bylines">
        <ProfileForm
          initialName={profile.name}
          initialBio={profile.bio || ''}
          initialAvatar={profile.avatar_url || ''}
          email={profile.email}
          status={profile.status}
        />
      </Panel>
    </div>
  );
}
