import type { Metadata } from 'next';
import { PageHeader, Panel } from '@/components/app/UiKit';
import NotificationsPanel from '@/components/notifications/NotificationsPanel';

export const metadata: Metadata = { title: 'Notifications · Writer' };
export const dynamic = 'force-dynamic';

export default function WriterNotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Writer desk"
        title="Notifications"
        subtitle="Tasks and messages sent to you by the ALITE team."
      />
      <Panel>
        <NotificationsPanel />
      </Panel>
    </div>
  );
}
