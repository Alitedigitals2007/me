'use client';

import { useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';

const EASE = [0.16, 1, 0.3, 1] as const;

type Props = {
  src?: string | null;
  alt: string;
  /** Root classes. Fill mode roots are h-full w-full (parent gives the frame/aspect). */
  className?: string;
  imgClassName?: string;
  /** fill = crop to parent frame; flow = natural height, full image visible. */
  mode?: 'fill' | 'flow';
  /** Scroll parallax drift (fill mode only). */
  parallax?: boolean;
  /** Slow cinematic drift/zoom loop. Overrides hover zoom. */
  kenBurns?: boolean;
  /** group-hover zoom + shine sweep. Ignored when kenBurns is on. */
  hoverZoom?: boolean;
  /** Hover zoom utility (default group-hover:scale-105). */
  hoverScaleClass?: string;
  eager?: boolean;
  delay?: number;
  fallback?: ReactNode;
};

/**
 * Animated image used across the public site:
 * - scrolls into view with a focus-pull (blur + scale -> sharp)
 * - optional scroll parallax and slow Ken Burns drift
 * - hover zoom + shine sweep when inside a .group parent
 * - broken / missing images degrade to a branded placeholder instead of a broken icon
 * - respects prefers-reduced-motion
 */
export default function CinematicImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  mode = 'fill',
  parallax = false,
  kenBurns = false,
  hoverZoom = true,
  hoverScaleClass = 'group-hover:scale-105',
  eager = false,
  delay = 0,
  fallback
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const reduced = useReducedMotion();

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const rawY = useTransform(scrollYProgress, [0, 1], ['-4%', '4%']);
  const y = useSpring(rawY, { stiffness: 90, damping: 24, mass: 0.4 });

  const missing = !src || error;
  const hover = hoverZoom && !kenBurns && !reduced;

  const imgCls = [
    kenBurns && !reduced ? (mode === 'flow' ? 'animate-kenburns-rev' : 'animate-kenburns') : '',
    hover ? `transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${hoverScaleClass}` : '',
    imgClassName
  ].join(' ');

  if (missing) {
    if (mode === 'flow') return <>{fallback ?? null}</>;
    return (
      <div className={`relative grid h-full w-full place-items-center overflow-hidden bg-paper ${className}`} aria-hidden={!(alt || '').trim()}>
        {fallback ?? <span className="font-display text-4xl font-bold text-line">◆</span>}
      </div>
    );
  }

  const entrance = reduced
    ? {}
    : {
        initial: { opacity: 0, scale: 1.06, filter: 'blur(10px)' },
        whileInView: { opacity: 1, scale: 1, filter: 'blur(0px)' },
        viewport: { once: true, margin: '-50px' },
        transition: { duration: 0.9, delay, ease: EASE }
      };

  if (mode === 'flow') {
    return (
      <motion.div ref={ref} className={`relative overflow-hidden ${className}`} {...entrance}>
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setError(true)}
          className={`block h-auto w-full ${imgCls}`}
        />
        {hover && <span className="cinematic-shine absolute inset-0" aria-hidden />}
      </motion.div>
    );
  }

  return (
    <div ref={ref} className={`relative h-full w-full overflow-hidden ${className}`}>
      <motion.div className="absolute inset-0" {...entrance}>
        <motion.div
          className={`absolute inset-x-0 will-change-transform ${parallax && !reduced ? '-inset-y-[6%]' : 'inset-y-0'}`}
          style={parallax && !reduced ? { y } : undefined}
        >
          <img
            src={src}
            alt={alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setError(true)}
            className={`absolute inset-0 h-full w-full object-cover ${imgCls}`}
          />
        </motion.div>
      </motion.div>
      {hover && <span className="cinematic-shine absolute inset-0" aria-hidden />}
    </div>
  );
}
