import Link from 'next/link';
import { getCerts } from '@/lib/certs';
import { PageHeader, StatCard, ui } from '@/components/app/UiKit';
import CertManager from '@/components/admin/CertManager';
import type { CertItem } from '@/lib/types';

export const metadata = { title: 'Certifications & Awards · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminCertificationsPage({
  searchParams
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const initialType = type === 'award' ? 'award' : 'certification';

  const all = await getCerts().catch(() => [] as CertItem[]);
  // Plain serializable picks for the client component
  const items: CertItem[] = all.map((c) => ({
    id: c.id,
    title: c.title || '',
    issuer: c.issuer || '',
    date: c.date || '',
    credential_id: c.credential_id || null,
    image_url: c.image_url || null,
    type: c.type === 'award' ? 'award' : 'certification',
    order_index: c.order_index ?? 0
  }));

  const certCount = items.filter((c) => c.type === 'certification').length;
  const awardCount = items.filter((c) => c.type === 'award').length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Portfolio"
        title="Certifications & Awards"
        subtitle="Add, edit and remove the certifications and awards shown on /certifications and the About page — with logos."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/certificates" className={ui.btnGhost}>
              🏅 Course certificates →
            </Link>
            <Link href="/certifications" target="_blank" rel="noopener noreferrer" className={ui.btn}>
              View public page ↗
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard label="Certifications" value={certCount} icon="🏅" hint="Professional certifications" />
        <StatCard label="Awards" value={awardCount} icon="🏆" hint="Honours & recognition" />
        <StatCard label="Total items" value={items.length} icon="✦" hint="Shown publicly" />
      </div>

      <CertManager items={items} initialType={initialType} />
    </div>
  );
}
