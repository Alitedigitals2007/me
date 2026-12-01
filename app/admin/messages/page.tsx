import ActionButton from '@/components/admin/ActionButton';
import getPool from '@/lib/db';
import { formatDateTime } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Messages · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function MessagesPage() {
  const rows = await safeQuery('SELECT * FROM contact_messages ORDER BY created_at DESC');

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Messages" subtitle="Contact form submissions." />

      <div className="space-y-3">
        {rows.length ? (
          rows.map((m) => (
            <div key={m.id} className={`rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all ${!m.is_read ? 'ring-accent/40' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-display font-bold text-sm">
                  {m.name} <span className="text-muted font-normal">· {m.email}</span>
                </p>
                <span className="text-xs text-muted">{formatDateTime(m.created_at)}</span>
              </div>
              <p className="text-sm text-ink-soft mt-2 break-words whitespace-pre-wrap">{m.message}</p>
              <div className="flex gap-2 mt-4">
                {!m.is_read && <ActionButton url={`/api/admin/messages/read/${m.id}`} label="Mark read" />}
                <ActionButton url={`/api/admin/messages/delete/${m.id}`} label="Delete" tone="danger" confirmText="Delete this message?" />
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
            <p className="text-sm text-muted">No messages yet.</p>
          </div>
        )}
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
