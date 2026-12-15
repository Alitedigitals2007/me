import type { Metadata } from 'next';
import Link from 'next/link';
import CertLookup from '@/components/academy/CertLookup';
import Reveal from '@/components/site/Reveal';

export const metadata: Metadata = { title: 'Verify a certificate · Academy' };
export const dynamic = 'force-dynamic';

const STEPS = [
  { icon: '🔢', title: 'Enter the code', text: 'Type the certificate ID exactly as printed — dashes included.' },
  { icon: '🔍', title: 'We verify it live', text: 'The registry checks the code against issued Academy certificates.' },
  { icon: '🖨️', title: 'View & print', text: 'The official certificate opens instantly — save or print it anytime.' }
];

export default function CertificatesIndexPage() {
  return (
    <div className="relative grid min-h-[70vh] place-items-center overflow-x-clip px-5 py-16">
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 select-none whitespace-nowrap font-display text-[16vw] font-extrabold uppercase leading-none text-ink/[0.04]"
      >
        Verified
      </span>

      <div className="relative w-full max-w-2xl">
        <Reveal scale={0.97}>
          <div className="relative overflow-hidden rounded-[2rem] bg-card p-8 text-center shadow-lift ring-1 ring-line md:p-12">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
            <span className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-accent/10 blur-3xl" aria-hidden />

            <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-3xl shadow-[0_14px_36px_rgba(79,70,229,0.4)]" aria-hidden>
              🏅
              <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-accent/20 [animation-duration:2.5s]" />
            </div>

            <p className="relative mt-6 text-xs font-black uppercase tracking-[0.3em] text-accent">ALITE Academy</p>
            <h1 className="relative mt-2 font-display text-3xl font-extrabold uppercase tracking-tight md:text-4xl">
              Verify a <span className="text-gradient">certificate</span>
            </h1>
            <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
              Enter the certificate ID to view and print an official completion certificate.
            </p>

            <div className="relative">
              <CertLookup />
            </div>

            <p className="relative mt-6 text-xs text-muted">
              Completed a course? Your certificate code is in your{' '}
              <Link href="/dashboard#certificates" className="font-semibold text-accent transition-colors hover:text-accent-2">
                dashboard →
              </Link>
            </p>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.1} scale={0.96}>
              <div className="group h-full rounded-2xl bg-card/80 p-5 text-left shadow-card ring-1 ring-line backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:ring-accent/40">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-lg transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" aria-hidden>
                  {s.icon}
                </span>
                <p className="mt-3 font-display text-sm font-bold">
                  <span className="mr-1.5 text-accent">0{i + 1}</span>
                  {s.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}
