import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest, safeHref } from '../lib/api';
import type { CustomPage, PageSection } from '../types/cms';

export const CustomPageView: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [page, setPage] = useState<CustomPage | null>(null);
  const [sections, setSections] = useState<PageSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<{ page: CustomPage; sections: PageSection[] }>(
      `/api/public/pages/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        setPage(res.page);
        setSections(res.sections);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Page not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 font-mono-tabular text-xs text-[var(--muted)] sm:px-8">
        LOADING PAGE...
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-8">
        <h1 className="font-heading text-2xl font-bold">Page Not Found</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{error || 'This page does not exist or is unpublished.'}</p>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" /> Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.header
        initial={animate ? { opacity: 0, filter: 'blur(12px)', y: 14 } : false}
        animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">{page.title}</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          {page.hero_heading || page.title}
        </h1>
        {page.hero_subheading && (
          <p className="mt-3 max-w-2xl text-lg text-[var(--muted)]">{page.hero_subheading}</p>
        )}
      </motion.header>

      <div className="space-y-12 pt-10">
        {sections.map((sec) => (
          <section key={sec.id} className="rounded-3xl border border-[var(--border)] bg-[var(--bg)]/80 p-6 backdrop-blur-sm sm:p-9">
            {sec.title && <h2 className="mb-4 font-heading text-2xl font-bold">{sec.title}</h2>}
            {sec.content?.imageUrl && (
              <div className="mb-5 overflow-hidden rounded-2xl border border-[var(--border)]">
                <MediaFallback
                  src={sec.content.imageUrl}
                  alt={sec.title || page.title}
                  aspectClass="aspect-[16/9] w-full object-cover"
                />
              </div>
            )}
            {sec.content?.body && (
              <div
                className="editorial-prose max-w-3xl text-base"
                dangerouslySetInnerHTML={{ __html: sec.content.body }}
              />
            )}
            {sec.content?.ctaLabel && sec.content?.ctaUrl && (
              <a
                href={safeHref(sec.content.ctaUrl)}
                className="mt-5 inline-flex rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-semibold text-white"
              >
                {sec.content.ctaLabel}
              </a>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
