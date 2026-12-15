'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const EASE = [0.16, 1, 0.3, 1] as const;

export default function ProjectGallery({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [lightbox, setLightbox] = useState(false);
  const reduced = useReducedMotion();
  const swipeAt = useRef(0);

  const go = useCallback(
    (delta: number) => {
      setDir(delta >= 0 ? 1 : -1);
      setIndex((i) => (i + delta + images.length) % images.length);
    },
    [images.length]
  );

  const select = (i: number) => {
    setDir(i >= index ? 1 : -1);
    setIndex(i);
  };

  // Keyboard navigation while the lightbox is open
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, go]);

  // Lock body scroll while fullscreen
  useEffect(() => {
    if (!lightbox) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lightbox]);

  if (!images.length) return null;
  const current = images[index];

  const onDragEnd = (_: unknown, info: { offset: { x: number }; velocity: { x: number } }) => {
    const flick = Math.abs(info.velocity.x) > 350;
    if (Math.abs(info.offset.x) > 56 || flick) {
      swipeAt.current = Date.now();
      go(info.offset.x < 0 || (flick && info.velocity.x < 0) ? 1 : -1);
    }
  };

  const openLightbox = () => {
    if (Date.now() - swipeAt.current < 250) return; // was a swipe, not a tap
    setLightbox(true);
  };

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * 64, scale: 1.04, filter: 'blur(6px)' }),
    center: { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' },
    exit: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * -64, scale: 1.02, filter: 'blur(6px)' })
  };

  const stage = (inLightbox: boolean) => (
    <AnimatePresence initial={false} custom={dir} mode="popLayout">
      <motion.img
        key={index}
        src={current}
        alt={alt}
        custom={dir}
        variants={variants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.45, ease: EASE }}
        drag={reduced ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.65}
        onDragEnd={onDragEnd}
        draggable={false}
        className={`absolute inset-0 h-full w-full select-none object-cover ${inLightbox ? 'touch-none' : 'touch-pan-y cursor-zoom-in'}`}
      />
    </AnimatePresence>
  );

  return (
    <div className="mt-8">
      {/* Main stage */}
      <div
        className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl shadow-card ring-1 ring-line"
        onClick={openLightbox}
        role="button"
        tabIndex={0}
        aria-label="View fullscreen"
        onKeyDown={(e) => {
          if (e.key === 'Enter') openLightbox();
        }}
      >
        {stage(false)}
        <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-opacity duration-300 group-hover:opacity-100 md:opacity-0">
          ⛶ View fullscreen
        </span>
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => { e.stopPropagation(); go(-1); }}
              className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink/60 text-xl text-white backdrop-blur transition-all hover:bg-ink/85 md:opacity-0 md:group-hover:opacity-100"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => { e.stopPropagation(); go(1); }}
              className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink/60 text-xl text-white backdrop-blur transition-all hover:bg-ink/85 md:opacity-0 md:group-hover:opacity-100"
            >
              ›
            </button>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img + i}
              type="button"
              onClick={() => select(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === index}
              className={`shrink-0 overflow-hidden rounded-xl ring-2 transition-all duration-300 ${
                i === index ? 'scale-[1.03] ring-accent' : 'ring-transparent opacity-75 hover:scale-[1.03] hover:opacity-100 hover:ring-line'
              }`}
            >
              <img src={img} alt="" loading="lazy" className="h-14 w-20 object-cover" draggable={false} />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/95 p-4 backdrop-blur-sm"
            onClick={() => setLightbox(false)}
            role="dialog"
            aria-modal="true"
            aria-label={alt}
          >
            <div
              className="relative aspect-[16/10] max-h-full w-full max-w-5xl overflow-hidden rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {stage(true)}
            </div>

            <button
              type="button"
              className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-xl text-white transition-colors hover:bg-white/20"
              onClick={() => setLightbox(false)}
              aria-label="Close"
            >
              ✕
            </button>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white transition-colors hover:bg-white/20 disabled:opacity-30 md:left-8"
                  onClick={(e) => { e.stopPropagation(); go(-1); }}
                  aria-label="Previous"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white transition-colors hover:bg-white/20 disabled:opacity-30 md:right-8"
                  onClick={(e) => { e.stopPropagation(); go(1); }}
                  aria-label="Next"
                >
                  ›
                </button>
                <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm font-semibold text-white/70">
                  {index + 1} / {images.length} — swipe or use ← → keys
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
