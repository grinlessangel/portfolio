import React, { useEffect, useState } from 'react';
import { useSite } from '../context/SiteContext';

export const CustomCursor: React.FC = () => {
  const { data } = useSite();
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [active, setActive] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);

  const enabled = data?.settings?.theme?.customCursorEnabled ?? true;

  useEffect(() => {
    if (!enabled) return;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      setActive(true);
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(target?.closest('a, button, input, textarea, select, [role="button"]'));
      setHoverInteractive(isInteractive);
    };

    const onLeave = () => setActive(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled || !active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 hidden md:block"
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        transition: 'transform 60ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <div
        className={`-translate-x-1/2 -translate-y-1/2 rounded-full border transition-all duration-150 ${
          hoverInteractive
            ? 'h-9 w-9 border-[var(--accent)] bg-[var(--accent)]/10'
            : 'h-4 w-4 border-[var(--fg)]/55'
        }`}
      />
    </div>
  );
};
