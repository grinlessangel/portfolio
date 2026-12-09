import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AudioReleasePlayer } from '../components/AudioReleasePlayer';
import { useSite } from '../context/SiteContext';
import { apiRequest } from '../lib/api';
import type { MusicRelease } from '../types/cms';

export const MusicPage: React.FC = () => {
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [releases, setReleases] = useState<MusicRelease[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ releases: MusicRelease[] }>('/api/public/music')
      .then((res) => setReleases(res.releases))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Sound & Composition</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          Music & Sound Archive
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">
          Electronic releases, live modular recordings, interactive SoundCloud streams, and sound design studies.
        </p>
      </motion.div>

      {loading ? (
        <div className="py-16 font-mono-tabular text-xs text-[var(--muted)]">LOADING RELEASES...</div>
      ) : releases.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/40 p-12 text-center text-sm text-[var(--muted)]">
          No music releases published yet. Add SoundCloud widgets or audio releases from the Studio CMS.
        </div>
      ) : (
        <div className="mt-10 space-y-8">
          {releases.map((rel, idx) => (
            <motion.div
              key={rel.id}
              initial={animate ? { opacity: 0, y: 16 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.2), ease: [0.16, 1, 0.3, 1] }}
            >
              <AudioReleasePlayer release={rel} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
