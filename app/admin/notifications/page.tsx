import { PageHeader } from '@/components/app/UiKit';
import NotificationsManager from '@/components/admin/NotificationsManager';
import type { NotificationRecipientType } from '@/lib/notifications';

export const metadata = { title: 'Notifications · ALITE' };
export const dynamic = 'force-dynamic';

function toRecipientType(value: string | undefined): NotificationRecipientType {
  return value === 'writer' || value === 'user' || value === 'affiliate' ? value : 'affiliate';
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; recipient_id?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="Notifications & Tasks"
        subtitle="Send notifications or tasks to affiliates, writers and customers, and see what each recipient has received."
      />
      <NotificationsManager
        initialType={toRecipientType(sp.type)}
        initialRecipient={(sp.recipient_id ?? '').trim()}
      />
    </div>
  );
}
