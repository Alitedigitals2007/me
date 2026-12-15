'use client';

import { motion } from 'framer-motion';

/** Animated success/warning medallion with expanding ping rings (payment status, forms). */
export default function StatusMedallion({
  tone = 'success',
  children
}: {
  tone?: 'success' | 'warning' | 'pending';
  children: React.ReactNode;
}) {
  const ring =
    tone === 'success'
      ? 'from-success to-emerald-400 shadow-[0_16px_40px_rgba(5,150,105,0.4)]'
      : tone === 'warning'
        ? 'from-amber-500 to-orange-400 shadow-[0_16px_40px_rgba(217,119,6,0.4)]'
        : 'from-accent to-accent-2 shadow-[0_16px_40px_rgba(79,70,229,0.4)]';

  return (
    <div className="relative mx-auto grid h-24 w-24 place-items-center" aria-hidden>
      {[0, 0.45, 0.9].map((d) => (
        <motion.span
          key={d}
          className={`absolute inset-0 rounded-full bg-gradient-to-br ${ring} opacity-25`}
          initial={{ scale: 0.85, opacity: 0.35 }}
          animate={{ scale: 1.55, opacity: 0 }}
          transition={{ duration: 2.2, delay: d, repeat: Infinity, ease: 'easeOut' }}
        />
      ))}
      <motion.span
        initial={{ scale: 0.4, rotate: -12 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
        className={`relative grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br text-4xl text-white ${ring}`}
      >
        {children}
      </motion.span>
    </div>
  );
}
