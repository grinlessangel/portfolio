import React, { useEffect, useState } from 'react';

interface MediaFallbackProps {
  src?: string | null;
  alt: string;
  className?: string;
  aspectClass?: string;
  fallbackTitle?: string;
}

export const MediaFallback: React.FC<MediaFallbackProps> = ({
  src,
  alt,
  className = '',
  aspectClass = '',
  fallbackTitle,
}) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (!src || errored) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden border border-[var(--border)] bg-[var(--surface)] ${aspectClass} ${className}`}
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 h-full w-full opacity-15"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="swiss-grid-pat" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#swiss-grid-pat)" />
        </svg>
        <div className="relative z-10 px-6 text-center">
          <span className="font-mono-tabular text-xs uppercase tracking-widest text-[var(--muted)]">
            {fallbackTitle || alt || 'Studio Archive'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${aspectClass} ${className}`}
    />
  );
};
