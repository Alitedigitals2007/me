import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminNav from '@/components/admin/AdminNav';
import AdminTopbar from '@/components/admin/AdminTopbar';
import LogoutButton from '@/components/admin/LogoutButton';
import { readSession } from '@/lib/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await readSession();
  if (!user) return redirect('/login');

  const displayName = user.username || user.email || 'Admin';

  return (
    <div className="min-h-screen flex bg-paper">
      {/* Sidebar (desktop) */}
      <aside className="w-64 shrink-0 border-r border-line bg-card hidden lg:flex flex-col sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-line/70">
          <Link href="/admin" className="block">
            <p className="font-display font-extrabold uppercase text-xl tracking-tight">
              Admin<span className="text-gradient">.</span>
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted mt-0.5">Control center</p>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <AdminNav />
          <Link
            href="/"
            className="mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-cyan-accent hover:bg-ink/5 transition-colors"
          >
            <span className="grid place-items-center w-7 h-7 rounded-lg bg-cyan-accent/10 text-sm leading-none">🌍</span>
            View public site
          </Link>
        </div>

        <div className="border-t border-line/70 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-paper ring-1 ring-line p-3">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-sm font-black uppercase shrink-0">
              {displayName.slice(0, 2)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{displayName}</p>
              <p className="text-[11px] text-muted capitalize">{user.role || 'admin'}</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopbar user={{ name: displayName, role: user.role || 'admin' }} />

        <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto p-5 md:p-8 pb-16">{children}</main>
      </div>
    </div>
  );
}
