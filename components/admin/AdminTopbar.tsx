'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdminNav, { NAV, currentNavLabel } from '@/components/admin/AdminNav';
import LogoutButton from '@/components/admin/LogoutButton';

export default function AdminTopbar({ user }: { user: { name: string; role: string } }) {
  const pathname = usePathname();
  const label = currentNavLabel(pathname);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-card/85 backdrop-blur-md">
      {/* Desktop */}
      <div className="hidden lg:flex items-center gap-4 px-8 py-3.5">
        <div className="min-w-0 flex items-center gap-2 text-sm">
          <span className="text-muted font-medium">Admin</span>
          <span className="text-muted/60">/</span>
          <span className="font-bold text-ink truncate">{label}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/"
            className="rounded-full ring-1 ring-line px-4 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all"
          >
            🌍 View site
          </Link>
          <span className="flex items-center gap-2 rounded-full bg-paper ring-1 ring-line pl-1.5 pr-3 py-1">
            <span className="grid place-items-center w-7 h-7 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-[10px] font-black uppercase">
              {user.name.slice(0, 2)}
            </span>
            <span className="text-xs font-semibold text-ink-soft max-w-32 truncate">{user.name}</span>
          </span>
          <LogoutButton compact />
        </div>
      </div>

      {/* Mobile */}
      <div className="lg:hidden px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display font-extrabold uppercase text-lg tracking-tight">
            Admin<span className="text-gradient">.</span>
          </p>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full ring-1 ring-line px-3 py-1.5 text-xs font-semibold text-cyan-accent"
            >
              🌍 Site
            </Link>
            <span className="grid place-items-center w-8 h-8 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-[10px] font-black uppercase">
              {user.name.slice(0, 2)}
            </span>
            <LogoutButton compact />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap -mx-1 px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <AdminNav compact />
        </div>
      </div>
    </header>
  );
}
