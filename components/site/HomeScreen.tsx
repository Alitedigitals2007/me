'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform
} from 'framer-motion';
import type { BlogPost, Project, Settings } from '@/lib/types';
import CinematicImage from './CinematicImage';
import Reveal from './Reveal';
import { BlogCard, ProjectCard, SectionHead } from './Cards';

interface AppItem {
  href: string;
  label: string;
  icon: string;
  blurb: string;
}

const APPS: AppItem[] = [
  { href: '/portfolio', label: 'Portfolio', icon: '💼', blurb: 'Systems & case studies' },
  { href: '/blog', label: 'Blog', icon: '📝', blurb: 'Notes & tutorials' },
  { href: '/rate-card', label: 'Rate Card', icon: '📋', blurb: 'Services & packages' },
  { href: '/marketplace', label: 'Marketplace', icon: '🛍️', blurb: 'Tools & listings' },
  { href: '/stories', label: 'Stories', icon: '📖', blurb: 'Fiction by writers' },
  { href: '/advertise', label: 'Advertise', icon: '📢', blurb: 'Reach this audience' },
  { href: '/about', label: 'About', icon: 'ℹ️', blurb: 'The person behind ALITE' },
  { href: '/contact', label: 'Contact', icon: '📞', blurb: 'Start a conversation' }
];

const SKILLS = [
  'Full-Stack Web Design',
  'WordPress Engineering',
  'Excel Automation & VBA',
  'Bot Architecture',
  'Data Analysis',
  'Project Management',
  'Team Leadership',
  'Digital Strategy',
  'Shopify',
  'SEO Optimization'
];

const SERVICES = [
  { icon: '💻', title: 'Full-Stack Web Design', text: 'Fast, secure websites and web apps — engineered end to end, designed to convert.' },
  { icon: '🧩', title: 'WordPress Engineering', text: 'Custom themes, plugins and performance-tuned builds that stay easy to run.' },
  { icon: '📊', title: 'Excel Automation & VBA', text: 'Spreadsheets that do the boring work for you — reports in seconds, not hours.' },
  { icon: '🤖', title: 'Bot Architecture', text: 'Telegram and WhatsApp bots that answer, sell and support while you sleep.' },
  { icon: '📈', title: 'Data Analysis', text: 'Clean data and clear dashboards — decisions you can defend with numbers.' },
  { icon: '🎯', title: 'Project Management', text: 'Leading teams and shipping on schedule — from Ibadan to remote, worldwide.' }
];

const PRINCIPLES = [
  { title: 'Execution over excuses', text: 'My operating principle: ideas are cheap — shipped, working systems are everything.' },
  { title: 'Systems that scale', text: 'Architecture designed to grow without friction, from the first user to the ten-thousandth.' },
  { title: 'Built here, for everywhere', text: 'Designed for the streets of Nigeria, engineered for the markets of the world.' }
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } }
};
const item = {
  hidden: { opacity: 0, y: 24, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const } }
};

function LiveClock() {
  const [time, setTime] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
      setDate(now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex flex-col items-center gap-1" aria-hidden>
      <span className="font-mono text-[clamp(1.5rem,5vw,2.5rem)] leading-none tracking-tight text-white/90 tabular-nums">
        {time}
      </span>
      <span className="text-xs font-semibold uppercase tracking-widest text-white/60">{date}</span>
    </div>
  );
}

export default function HomeScreen({
  settings,
  projects = [],
  workCount = 0,
  posts = [],
  certTitles = []
}: {
  settings: Settings;
  projects?: Project[];
  workCount?: number;
  posts?: BlogPost[];
  certTitles?: string[];
}) {
  const heroRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const heroPhoto = settings.hero_photo || '/img/me.jpg';

  // Scroll parallax: wallpaper drifts down slower than the page, content fades/rises away
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const imgScrollY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);

  // Mouse drift (desktop) — eased with springs so it glides
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const mouseX = useSpring(mx, { stiffness: 55, damping: 18, mass: 0.5 });
  const mouseY = useSpring(my, { stiffness: 55, damping: 18, mass: 0.5 });

  const onMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 18);
    my.set(((e.clientY - r.top) / r.height - 0.5) * 12);
  };

  return (
    <div className="relative -mt-16 overflow-x-clip bg-ink text-white">
      {/* ── Cinematic hero ─────────────────────────────────────────── */}
      <section
        ref={heroRef}
        onMouseMove={onMouseMove}
        className="relative flex min-h-svh flex-col overflow-hidden pt-16"
      >
        {/* wallpaper: scroll parallax + mouse drift + Ken Burns in one nested stack */}
        <div className="absolute inset-0 overflow-hidden" aria-hidden>
          <motion.div
            className="absolute inset-x-0 -inset-y-[10%] will-change-transform"
            style={reduced ? undefined : { y: imgScrollY }}
          >
            <motion.div className="absolute inset-0 will-change-transform" style={reduced ? undefined : { x: mouseX, y: mouseY }}>
              <CinematicImage src={heroPhoto} alt="" kenBurns hoverZoom={false} eager />
            </motion.div>
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/35 to-ink" />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wMykiLz48L3N2Zz4=')] opacity-30" />
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          style={reduced ? undefined : { opacity: contentOpacity, y: contentY }}
          className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-8 pt-10 text-center sm:pb-10 sm:pt-16"
        >
          <motion.div variants={item} className="mb-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 ring-1 ring-white/20 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Available for projects — Ibadan, Nigeria
            </span>
          </motion.div>

          <motion.div variants={item} className="mb-8">
            <LiveClock />
          </motion.div>

          <motion.h1
            variants={item}
            className="mb-4 text-balance font-display text-[clamp(2.1rem,11vw,5rem)] font-extrabold uppercase leading-[1.02] tracking-tight drop-shadow-lg"
          >
            {settings.hero_name || 'ALITE'}
          </motion.h1>

          <motion.p variants={item} className="mx-auto max-w-xl text-lg leading-relaxed text-white/80 drop-shadow">
            {settings.hero_title || 'Building smart systems'}
          </motion.p>

          <motion.div
            variants={item}
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-white/10 px-5 py-2.5 ring-1 ring-white/20 backdrop-blur-md sm:mt-12"
          >
            <Link
              href={settings.contact_whatsapp ? `https://wa.me/${settings.contact_whatsapp.replace(/\D/g, '')}` : '/contact'}
              target={settings.contact_whatsapp ? '_blank' : undefined}
              rel={settings.contact_whatsapp ? 'noopener noreferrer' : undefined}
              className="text-sm font-semibold text-white"
            >
              Let&apos;s talk
            </Link>
            <span aria-hidden className="h-4 w-px bg-white/30" />
            <Link href="/portfolio" className="text-sm font-semibold text-white/80 transition-colors hover:text-white">
              View work
            </Link>
          </motion.div>

          <motion.dl
            variants={item}
            className="mt-8 grid max-w-lg grid-cols-3 gap-3 sm:mt-12 sm:gap-6"
          >
            {[
              ['4+', 'Years building'],
              ['200+', 'GradeSense users'],
              ['8+', 'Leadership roles']
            ].map(([num, label]) => (
              <div key={label}>
                <dd className="font-display text-2xl font-extrabold tabular-nums text-white sm:text-3xl md:text-4xl">{num}</dd>
                <dt className="mt-1 text-[10px] font-semibold uppercase tracking-widest text-white/55 sm:text-[11px]">{label}</dt>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        {/* scroll cue */}
        <div className="relative z-10 flex flex-col items-center gap-1 pb-5" aria-hidden>
          <motion.span
            animate={reduced ? undefined : { y: [0, 7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="text-white/70"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4v14M5 12l7 7 7-7" />
            </svg>
          </motion.span>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">Scroll</span>
        </div>

        {/* app tray — in flow at the foot of the hero (no longer fixed over the footer) */}
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 px-4 pb-6 pt-2 sm:px-6 sm:pb-8"
        >
          <div className="mx-auto max-w-md">
            <div className="overflow-hidden rounded-3xl bg-white/95 p-3 shadow-2xl ring-1 ring-white/30 backdrop-blur-xl">
              <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
                {APPS.map((app) => (
                  <Link
                    key={app.href}
                    href={app.href}
                    aria-label={app.label}
                    className="flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-2xl p-2 transition-all hover:bg-white/60 active:scale-95 sm:w-auto"
                  >
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-xl text-white shadow-sm transition-transform duration-300 hover:scale-110">
                      {app.icon}
                    </span>
                    <span className="text-center text-[10px] font-bold leading-tight text-ink">{app.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Skills marquee ─────────────────────────────────────────── */}
      <div className="relative overflow-hidden border-y border-line bg-card py-4" aria-hidden>
        <div className="flex w-max animate-marquee whitespace-nowrap">
          {[...SKILLS, ...SKILLS].map((s, i) => (
            <span key={i} className="mx-6 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-ink-soft">
              <span className="text-gradient">◆</span> {s}
            </span>
          ))}
        </div>
      </div>

      {/* ── Explore ────────────────────────────────────────────────── */}
      <section id="explore" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 py-14 sm:py-20 md:py-28">
        <Reveal>
          <SectionHead dark title="Explore ALITE" sub="One home for the work, the writing, the courses and the marketplace." />
        </Reveal>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {APPS.slice(0, 8).map((app, i) => (
            <Reveal key={app.href} delay={(i % 4) * 0.07} scale={0.97}>
              <Link
                href={app.href}
                className="group flex h-full flex-col gap-3 rounded-3xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/10 hover:ring-accent/50 sm:p-5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-xl shadow-[0_8px_24px_rgba(79,70,229,0.4)] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 sm:h-12 sm:w-12 sm:text-2xl">
                  {app.icon}
                </span>
                <span className="font-display text-lg font-bold">{app.label}</span>
                <span className="text-sm text-white/60">{app.blurb}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-accent transition-all duration-300 group-hover:gap-2.5 group-hover:text-white">
                  Open
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Services ───────────────────────────────────────────────── */}
      <section className="relative mx-auto max-w-6xl px-5 pb-14 sm:pb-20 md:pb-28">
        <Reveal>
          <SectionHead dark title="What I do" sub="From first sketch to shipped system — pick a lane, or stack them all." link="/contact" linkLabel="Start a project" />
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 0.08} scale={0.97} className="h-full">
              <div className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 backdrop-blur transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/10 hover:ring-accent/50">
                <span className="cinematic-shine absolute inset-0" aria-hidden />
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-2xl shadow-[0_8px_24px_rgba(79,70,229,0.4)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" aria-hidden>
                  {s.icon}
                </span>
                <h3 className="relative mt-4 font-display text-lg font-bold">{s.title}</h3>
                <p className="relative mt-2 flex-1 text-sm leading-relaxed text-white/60">{s.text}</p>
                <span className="relative mt-5 h-0.5 w-8 rounded-full bg-gradient-to-r from-accent to-cyan-accent transition-all duration-500 group-hover:w-full" aria-hidden />
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Certifications ribbon ──────────────────────────────────── */}
      {certTitles.length > 1 && (
        <div className="relative overflow-hidden border-y border-white/10 py-3.5" aria-label="Certifications and awards">
          <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap">
            {[...certTitles, ...certTitles].map((t, i) => (
              <span key={i} className="inline-flex items-center gap-8 text-xs font-bold uppercase tracking-[0.2em] text-white/55">
                {t}
                <span className="text-gradient">◆</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Featured work ──────────────────────────────────────────── */}
      {projects.length > 0 && (
        <section className="relative mx-auto max-w-6xl px-5 py-14 sm:py-20 md:py-28">
          <Reveal>
            <SectionHead
              dark
              title="Featured work"
              sub={workCount > 0 ? `${workCount} project${workCount === 1 ? '' : 's'} shipped — here are a few favourites.` : undefined}
              link="/portfolio"
              linkLabel="All projects"
            />
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 3).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.08} scale={0.97} className="h-full">
                <ProjectCard p={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Principles ─────────────────────────────────────────────── */}
      <section className="relative mx-auto max-w-6xl px-5 pb-14 sm:pb-20 md:pb-28">
        <Reveal>
          <SectionHead dark title="How I work" sub="Three rules behind every system on this site." />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {PRINCIPLES.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.1} scale={0.96} className="h-full">
              <div className="group relative h-full overflow-hidden rounded-3xl bg-white/[0.06] p-7 ring-1 ring-white/10 backdrop-blur transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/10 hover:ring-accent/50">
                <span className="font-display text-5xl font-extrabold leading-none text-gradient tabular-nums" aria-hidden>
                  0{i + 1}
                </span>
                <h3 className="mt-4 font-display text-xl font-bold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Parallax quote banner ──────────────────────────────────── */}
      <section className="relative h-[54vh] min-h-[360px] overflow-hidden" aria-label={settings.tagline || 'ALITE'}>
        <CinematicImage src={heroPhoto} alt="" parallax kenBurns hoverZoom={false} />
        <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink/35 to-ink" aria-hidden />
        <div className="absolute inset-0 grid place-items-center px-6">
          <Reveal scale={0.96} className="max-w-2xl text-center">
            <p className="font-display text-[clamp(1.4rem,4vw,2.4rem)] font-bold leading-snug">
              “{settings.tagline || 'Execution over excuses'}”
            </p>
            <p className="mt-3 text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
              {settings.hero_name || 'ALITE'}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Latest writing ─────────────────────────────────────────── */}
      {posts.length > 0 && (
        <section className="relative mx-auto max-w-6xl px-5 py-14 sm:py-20 md:py-28">
          <Reveal>
            <SectionHead dark title="Latest writing" link="/blog" linkLabel="All posts" />
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.slice(0, 3).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.08} scale={0.97} className="h-full">
                <BlogCard p={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── CTA ────────────────────────────────────────────────────── */}
      <section className="relative mx-auto max-w-6xl px-5 pb-24">
        <Reveal scale={0.97}>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-accent via-accent-2 to-cyan-accent p-8 text-center shadow-lift md:p-14">
            <span className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/15 blur-3xl" aria-hidden />
            <span className="absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-ink/20 blur-3xl" aria-hidden />
            <div className="relative">
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight md:text-4xl">
                Let&apos;s build something smart
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-white/85">
                A system, a site, a course or a story — start with a conversation.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/contact"
                  className="rounded-full bg-white px-7 py-3.5 font-semibold text-ink shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift"
                >
                  Start a project
                </Link>
                <Link
                  href="/portfolio"
                  className="rounded-full px-7 py-3.5 font-semibold text-white ring-1 ring-white/50 transition-all hover:-translate-y-0.5 hover:bg-white/10"
                >
                  See the work
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
