export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getWriter } from '@/lib/writer-session';
import WriterNav from '@/components/writer/WriterNav';
import WriterTopbar from '@/components/writer/WriterTopbar';

export default async function WriterLayout({ children }: { children: React.ReactNode }) {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/dashboard');

  const displayName = writer.name || 'Writer';

  return (
    <div className="min-h-screen flex bg-paper">
      {/* Sidebar (desktop) */}
      <aside className="w-64 shrink-0 border-r border-line bg-card hidden md:flex flex-col sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-line/70">
          <Link href="/writer/dashboard" className="block">
            <p className="font-display font-extrabold uppercase text-xl tracking-tight">
              Writer<span className="text-gradient">.</span>
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted mt-0.5">Story desk</p>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <WriterNav />
          <Link
            href="/stories"
            className="mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-cyan-accent hover:bg-ink/5 transition-colors"
          >
            <span className="grid place-items-center w-7 h-7 rounded-lg bg-cyan-accent/10 text-sm leading-none">🌐</span>
            View public stories
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-ink/5 transition-colors"
          >
            <span className="grid place-items-center w-7 h-7 rounded-lg bg-ink/[0.04] text-sm leading-none">🏠</span>
            Back to site
          </Link>
        </div>

        <div className="border-t border-line/70 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-paper ring-1 ring-line p-3">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-sm font-black uppercase shrink-0">
              {displayName.slice(0, 2)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{displayName}</p>
              <p className="text-[11px] text-muted">Writer</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <WriterTopbar user={{ name: displayName }} />
        <main className="flex-1 min-w-0 w-full max-w-4xl mx-auto p-5 md:p-8 pb-16">{children}</main>
      </div>
    </div>
  );
}
