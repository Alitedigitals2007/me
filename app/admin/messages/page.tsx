import ActionButton from '@/components/admin/ActionButton';
import getPool from '@/lib/db';
import { formatDateTime } from '@/lib/utils';
import { PageHeader, Panel, Badge, EmptyState } from '@/components/app/UiKit';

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
  const unread = rows.filter((m) => !m.is_read).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="People"
        title="Messages"
        subtitle={`${rows.length} total · ${unread} unread`}
        actions={unread > 0 ? <Badge tone="warning">{unread} unread</Badge> : <Badge tone="success">All read</Badge>}
      />

      {rows.length ? (
        <div className="space-y-3">
          {rows.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl bg-card ring-1 shadow-card p-5 hover:shadow-lift transition-all ${!m.is_read ? 'ring-accent/40 border-l-4 border-accent' : 'ring-line'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-gradient-to-br from-accent/15 to-cyan-accent/15 text-xs font-black uppercase text-accent shrink-0">
                    {(m.name || '?').slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate">
                      {m.name} <span className="text-muted font-normal text-xs">· {m.email}</span>
                    </p>
                    <p className="text-xs text-muted">{formatDateTime(m.created_at)}</p>
                  </div>
                </div>
                {!m.is_read && <Badge tone="accent">New</Badge>}
              </div>
              <p className="text-sm text-ink-soft mt-3 break-words whitespace-pre-wrap">{m.message}</p>
              <div className="flex gap-2 mt-4">
                {!m.is_read && <ActionButton url={`/api/admin/messages/read/${m.id}`} label="Mark read" />}
                <ActionButton url={`/api/admin/messages/delete/${m.id}`} label="Delete" tone="danger" confirmText="Delete this message?" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState icon="💬" title="No messages yet" hint="Contact form submissions will land here." />
        </Panel>
      )}
    </div>
  );
}
