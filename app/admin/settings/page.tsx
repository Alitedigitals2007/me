import SettingsForm from '@/components/admin/SettingsForm';
import SocialManager from '@/components/admin/SocialManager';
import { PageHeader, Panel } from '@/components/app/UiKit';

export const metadata = { title: 'Settings · ALITE' };

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="Settings"
        subtitle="Site identity, contacts and integrations — site-wide content shown across every page."
      />

      <Panel title="Site settings" subtitle="General site configuration">
        <SettingsForm />
      </Panel>

      <Panel title="Social links" subtitle="Connect your social profiles">
        <SocialManager />
      </Panel>
    </div>
  );
}
