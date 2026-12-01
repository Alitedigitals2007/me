import SettingsForm from '@/components/admin/SettingsForm';
import SocialManager from '@/components/admin/SocialManager';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Settings · ALITE' };

export default function SettingsPage() {
  const content = (
    <div className="space-y-8">
      <SectionHeader title="Settings" subtitle="Site identity, contacts and integrations." />

      <p className="text-sm text-muted mb-8">Site-wide content shown across every page.</p>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Site settings" subtitle="General site configuration" />
        <SettingsForm />
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Social links" subtitle="Connect your social profiles" />
        <SocialManager />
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
