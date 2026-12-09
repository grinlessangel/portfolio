import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest } from '../lib/api';
import type { ArtworkItem } from '../types/cms';

export const ArtArchivePage: React.FC = () => {
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [artwork, setArtwork] = useState<ArtworkItem[]>([]);
  const [collections, setCollections] = useState<string[]>([]);
  const [activeCollection, setActiveCollection] = useState<string>('All');
  const [selectedArt, setSelectedArt] = useState<ArtworkItem | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ artwork: ArtworkItem[]; collections: string[] }>('/api/public/artwork')
      .then((res) => {
        setArtwork(res.artwork);
        setCollections(res.collections);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedArt(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered =
    activeCollection === 'All'
      ? artwork
      : artwork.filter((a) => a.collection === activeCollection);

  const openLightbox = (art: ArtworkItem) => {
    setSelectedArt(art);
    setActiveImage(art.image_url);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Traditional & Digital Works</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          Art & Sketchbook Archive
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">
          Charcoal figure studies, archival ink drawings, digital brutalist prints, and sketchbook process pages.
        </p>

        {/* Collection Filter */}
        <div className="mt-6 flex flex-wrap gap-2">
          {['All', ...collections].map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setActiveCollection(col)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeCollection === col
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
              }`}
            >
              {col}
            </button>
          ))}
        </div>
      </motion.div>

      {loading ? (
        <div className="py-16 font-mono-tabular text-xs text-[var(--muted)]">LOADING GALLERY...</div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/40 p-12 text-center text-sm text-[var(--muted)]">
          No artwork entries found in this collection.
        </div>
      ) : (
        <div className="mt-10 columns-1 gap-8 space-y-8 sm:columns-2 lg:columns-3">
          {filtered.map((art, idx) => (
            <motion.figure
              key={art.id}
              initial={animate ? { opacity: 0, y: 16 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
              className="break-inside-avoid rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 p-4 backdrop-blur-sm transition-all duration-300 hover:border-[var(--fg)]/55"
            >
              <button
                type="button"
                onClick={() => openLightbox(art)}
                className="group block w-full cursor-zoom-in text-left"
              >
                <div className="overflow-hidden rounded-xl bg-[var(--surface)]">
                  <MediaFallback
                    src={art.image_url}
                    alt={art.title}
                    aspectClass="w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    fallbackTitle={art.title}
                  />
                </div>
                <figcaption className="px-1 pt-4">
                  <div className="font-mono-tabular text-xs text-[var(--muted)]">
                    {art.year} · {art.collection}
                  </div>
                  <h2 className="mt-1 font-heading text-lg font-bold text-[var(--fg)] transition-colors group-hover:text-[var(--accent)]">
                    {art.title}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {[art.medium, art.dimensions].filter(Boolean).join(' · ')}
                  </p>
                  {art.caption && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg)]/85">{art.caption}</p>
                  )}
                </figcaption>
              </button>
            </motion.figure>
          ))}
        </div>
      )}

      {/* Editorial Lightbox */}
      {selectedArt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedArt(null);
          }}
        >
          <div className="relative grid max-h-[92vh] w-full max-w-5xl grid-cols-1 overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] shadow-2xl lg:grid-cols-12">
            <button
              type="button"
              onClick={() => setSelectedArt(null)}
              className="absolute top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)]/90 text-[var(--fg)] backdrop-blur-sm hover:border-[var(--fg)]"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center justify-center bg-[var(--surface)] p-5 lg:col-span-8">
              <MediaFallback
                src={activeImage || selectedArt.image_url}
                alt={selectedArt.title}
                aspectClass="max-h-[75vh] w-auto rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-4">
              <div>
                <div className="font-mono-tabular text-xs text-[var(--accent)]">
                  {selectedArt.collection} · {selectedArt.year}
                </div>
                <h2 className="mt-2 font-heading text-2xl font-bold">{selectedArt.title}</h2>
                <p className="mt-2 font-mono-tabular text-xs text-[var(--muted)]">
                  {[selectedArt.medium, selectedArt.dimensions].filter(Boolean).join(' · ')}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[var(--fg)]/90">{selectedArt.caption}</p>

                {selectedArt.processImages.length > 0 && (
                  <div className="mt-6 border-t border-[var(--border)] pt-4">
                    <div className="mb-2.5 font-mono-tabular text-xs text-[var(--muted)]">
                      Artwork & Process Studies
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[selectedArt.image_url, ...selectedArt.processImages].map((img, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveImage(img)}
                          className={`h-14 w-14 overflow-hidden rounded-lg border ${
                            activeImage === img ? 'border-[var(--accent)]' : 'border-[var(--border)]'
                          }`}
                        >
                          <img src={img} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
