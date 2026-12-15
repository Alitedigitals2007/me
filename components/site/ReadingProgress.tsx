'use client';

import { motion, useScroll, useSpring } from 'framer-motion';

/** Slim gradient progress bar pinned to the top of the viewport while reading. */
export default function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.3 });
  return (
    <motion.div
      aria-hidden
      className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-gradient-to-r from-accent via-accent-2 to-cyan-accent"
      style={{ scaleX }}
    />
  );
}
