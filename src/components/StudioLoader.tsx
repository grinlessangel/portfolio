import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const DISCIPLINES = [
  'Visual Systems',
  'Digital Art',
  'Creative Code',
  'Sound Design',
  'Sketchbook',
];

interface StudioLoaderProps {
  isReady: boolean;
}

export const StudioLoader: React.FC<StudioLoaderProps> = ({ isReady }) => {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(14);

  useEffect(() => {
    const disciplineTimer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % DISCIPLINES.length);
    }, 260);
    return () => window.clearInterval(disciplineTimer);
  }, []);

  useEffect(() => {
    if (isReady) {
      setProgress(100);
      return;
    }
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return prev;
        const delta = prev < 55 ? 9 : prev < 80 ? 4 : 1;
        return Math.min(92, prev + delta);
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [isReady]);

  const paddedCount = String(progress).padStart(3, '0');
  const disciplineIndex = String(step + 1).padStart(2, '0');

  return (
    <motion.div
      key="studio-loader"
      initial={{ opacity: 1, y: 0 }}
      exit={{
        y: '-100%',
        opacity: 0.96,
        transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
      }}
      aria-busy="true"
      aria-label="Loading Saran K portfolio"
      className="swiss-grain fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[var(--bg)] px-5 py-6 text-[var(--fg)] sm:px-10 sm:py-9"
    >
      {/* Subtle architectural Swiss grid hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto grid max-w-[1440px] grid-cols-4 px-5 opacity-45 sm:grid-cols-12 sm:px-10"
      >
        <div className="border-r border-[var(--border)]/50" />
        <div className="hidden border-r border-[var(--border)]/35 sm:block sm:col-span-3" />
        <div className="col-span-2 border-r border-[var(--border)]/50 sm:col-span-4" />
        <div className="border-r border-[var(--border)]/35 sm:col-span-4" />
      </div>

      {/* Top Editorial Index */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 bg-[var(--accent)]"
          />
          <span className="font-mono-tabular text-xs tracking-wider text-[var(--fg)]">
            Saran K Studio
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-xs text-[var(--muted)]">
          <span className="text-[var(--fg)]">{disciplineIndex}</span>
          <span aria-hidden="true">/</span>
          <span className="whitespace-nowrap">{DISCIPLINES[step]}</span>
        </div>
      </div>

      {/* Center Kinetic Wordmark & Precision Sweep */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-start justify-center py-8">
        <div className="overflow-hidden">
          <motion.div
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="font-logo leading-[0.9] tracking-[-0.04em] text-[var(--fg)] select-none"
            style={{ fontSize: 'clamp(3rem, 11vw, 8.25rem)' }}
          >
            SARAN K
          </motion.div>
        </div>

        <div className="mt-6 flex w-full items-center gap-5">
          {/* Precision GPU scaleX progress hairline */}
          <div className="relative h-[2px] flex-1 overflow-hidden bg-[var(--border)]">
            <motion.div
              className="absolute inset-0 origin-left bg-[var(--fg)]"
              initial={{ scaleX: 0.14 }}
              animate={{ scaleX: progress / 100 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            />
            <motion.div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-16 bg-[var(--accent)]"
              animate={{ x: ['-100%', '700%'] }}
              transition={{ repeat: Infinity, duration: 1.35, ease: 'easeInOut' }}
            />
          </div>

          <span className="font-mono-tabular w-14 text-right text-sm font-semibold text-[var(--fg)]">
            {paddedCount}%
          </span>
        </div>

        <div className="mt-4 flex w-full items-center justify-between text-xs text-[var(--muted)]">
          <span>Graphic Design · Digital Art · Code · Music</span>
          {/* Minimal 4-bar studio waveform graphic (GPU scaleY only) */}
          <div aria-hidden="true" className="flex h-4 items-end gap-1">
            {[0, 1, 2, 3].map((bar) => (
              <motion.span
                key={bar}
                className={`block w-[3px] origin-bottom ${
                  bar === 1 ? 'bg-[var(--accent)]' : 'bg-[var(--fg)]'
                }`}
                style={{ height: '14px' }}
                animate={{ scaleY: [0.28, 1, 0.45, 0.85, 0.28] }}
                transition={{
                  repeat: Infinity,
                  duration: 0.9,
                  delay: bar * 0.14,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Swiss Registration Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
        <span className="font-mono-tabular">Archive Edition · 2026</span>
        <span className="font-mono-tabular text-[var(--fg)]">
          {isReady ? 'Ready' : 'Preparing Archive'}
        </span>
      </div>
    </motion.div>
  );
};
