'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

interface SkeletonCardProps {
  className?: string;
}

export function SkeletonCard({ className }: SkeletonCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className={`rounded-3xl bg-card ring-1 ring-line shadow-card animate-pulse ${className}`}
    />
  );
}

interface SkeletonStatProps {
  className?: string;
}

export function SkeletonStat({ className }: SkeletonStatProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className={`rounded-3xl bg-card ring-1 ring-line shadow-card animate-pulse p-6 ${className}`}
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  className?: string;
}

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <div className={`space-y-3 ${className}`}>
      {[...Array(lines)].map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: i * 0.1 }}
          className="h-4 bg-ink/5 rounded-full animate-pulse"
          style={{ width: i === lines - 1 ? '60%' : '100%' }}
        />
      ))}
    </div>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function SectionHeader({ title, subtitle, actions }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-8">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-black uppercase tracking-widest text-accent">{title}</p>
        {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div>{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared style constants — use these so every page feels the same.    */
/* ------------------------------------------------------------------ */

export const ui = {
  input:
    'rounded-xl bg-paper ring-1 ring-line px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent w-full placeholder:text-muted/70',
  btn: 'px-5 py-2.5 rounded-full text-sm font-semibold bg-gradient-cta text-white hover:shadow-lift transition-all disabled:opacity-60',
  btnGhost:
    'px-5 py-2.5 rounded-full text-sm font-semibold ring-1 ring-line bg-card hover:ring-accent/50 transition-all disabled:opacity-60',
  btnSoft:
    'px-4 py-2 rounded-full text-xs font-semibold bg-accent/10 text-accent ring-1 ring-accent/25 hover:bg-accent/15 transition-all',
  iconBtn:
    'px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line text-ink-soft hover:ring-accent/50 transition-all',
  dangerBtn:
    'px-3 py-1.5 rounded-lg text-xs font-semibold bg-danger/10 text-danger ring-1 ring-danger/30 hover:bg-danger/15 transition-all',
  panel: 'rounded-2xl bg-card ring-1 ring-line shadow-card',
  tableHead: 'bg-paper text-[11px] uppercase tracking-widest text-muted',
  cell: 'px-5 py-3.5 align-middle',
  rowHover: 'hover:bg-accent/[0.03] transition-colors'
};

type BadgeTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral' | 'cyan';

const BADGE_TONES: Record<BadgeTone, string> = {
  accent: 'bg-accent/10 text-accent ring-accent/25',
  success: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/25',
  warning: 'bg-amber-500/10 text-amber-600 ring-amber-500/25',
  danger: 'bg-danger/10 text-danger ring-danger/25',
  cyan: 'bg-cyan-500/10 text-cyan-700 ring-cyan-500/25',
  neutral: 'bg-ink/5 text-muted ring-line'
};

export function Badge({ tone = 'neutral', children, className = '' }: { tone?: BadgeTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ring-1 ${BADGE_TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-black uppercase tracking-[0.25em] text-accent mb-1.5">{eyebrow}</p>
        )}
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl md:text-4xl tracking-tight text-ink break-words">
          {title}
        </h1>
        <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
        {subtitle && <p className="text-sm text-muted mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

interface PanelProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Panel({ title, subtitle, actions, children, className = '', bodyClassName = '' }: PanelProps) {
  return (
    <section className={`${ui.panel} relative overflow-hidden ${className}`}>
      <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-accent/70 via-accent-2/50 to-cyan-accent/70" aria-hidden />
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 border-b border-line/70 sm:px-6 sm:pt-5 sm:pb-4">
          <div className="min-w-0">
            {title && <h2 className="font-display font-bold text-base text-ink truncate">{title}</h2>}
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={`p-4 sm:p-6 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: string;
  hint?: string;
  href?: string;
  alert?: boolean;
  bar?: string;
}

const STAT_BAR = 'bg-gradient-to-r from-accent via-accent-2 to-cyan-accent';

export function StatCard({ label, value, icon, hint, href, alert, bar }: StatCardProps) {
  const inner = (
    <>
      <span className={`absolute inset-x-0 top-0 h-1 ${alert ? 'bg-danger' : bar || STAT_BAR}`} aria-hidden />
      <div className="relative z-10 flex items-start justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-widest text-muted leading-snug">{label}</span>
        {icon && (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-lg leading-none transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <p className={`font-display font-extrabold text-xl sm:text-2xl md:text-3xl mt-2 tabular-nums ${alert ? 'text-danger' : 'text-ink'}`}>
        {value}
      </p>
      {alert ? (
        <p className="text-[11px] font-bold text-danger mt-1">Needs attention</p>
      ) : hint ? (
        <p className="text-[11px] text-muted mt-1">{hint}</p>
      ) : null}
    </>
  );
  const cls = `group relative overflow-hidden rounded-2xl bg-card ring-1 shadow-card p-4 sm:p-5 transition-all ${
    href ? 'hover:-translate-y-0.5 hover:shadow-lift ' : ''
  }${alert ? 'ring-danger/40' : 'ring-line'}`;
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Animated progress bar — fills when scrolled into view. */
export function AnimatedBar({ pct, className = '' }: { pct: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, pct || 0));
  return (
    <div className={`overflow-hidden rounded-full bg-ink/10 ${className}`} role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        initial={{ width: 0 }}
        whileInView={{ width: `${clamped}%` }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="h-full rounded-full bg-gradient-to-r from-accent to-cyan-accent"
      />
    </div>
  );
}

interface EmptyStateProps {
  icon?: string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon = '📭', title, hint, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center rounded-2xl bg-paper ring-1 ring-dashed ring-line px-4 py-10 sm:px-6 sm:py-14 ${className}`}>
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent/15 to-cyan-accent/15 text-2xl" aria-hidden>{icon}</span>
      <p className="font-display font-bold text-ink">{title}</p>
      {hint && <p className="text-sm text-muted mt-1 max-w-sm">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface TableCardProps {
  head: React.ReactNode;
  children: React.ReactNode;
  minWidth?: string;
  className?: string;
}

export function TableCard({ head, children, minWidth = '640px', className = '' }: TableCardProps) {
  return (
    <div className={`rounded-2xl bg-card ring-1 ring-line overflow-hidden ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth }}>
          <thead className={ui.tableHead}>{head}</thead>
          <tbody className="divide-y divide-line">{children}</tbody>
        </table>
      </div>
    </div>
  );
}
