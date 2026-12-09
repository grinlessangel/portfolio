import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest, safeHref } from '../lib/api';
import type { Project } from '../types/cms';

function getVideoEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be') {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export const ProjectDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<{ project: Project }>(`/api/public/projects/${encodeURIComponent(slug)}`)
      .then((res) => {
        setProject(res.project);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Project not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 font-mono-tabular text-xs text-[var(--muted)] sm:px-8">
        LOADING PROJECT MONOGRAPH...
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-8">
        <h1 className="font-heading text-2xl font-bold">Project Unavailable</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{error || 'This project could not be found.'}</p>
        <Link to="/work" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" /> Back to Work Archive
        </Link>
      </div>
    );
  }

  const videoEmbed = getVideoEmbedUrl(project.videoUrl);

  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 lg:py-16">
      <Link
        to="/work"
        className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-1.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Archive
      </Link>

      <motion.header
        initial={animate ? { opacity: 0, filter: 'blur(12px)', y: 14 } : false}
        animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mt-6 border-b border-[var(--border)] pb-8"
      >
        <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[var(--muted)]">
          <span>{project.projectDate}</span>
          {project.categories.map((c) => (
            <React.Fragment key={c.id}>
              <span aria-hidden="true">·</span>
              <span>{c.name}</span>
            </React.Fragment>
          ))}
        </div>

        <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          {project.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[var(--muted)]">{project.summary}</p>

        {/* Project Metadata Strip */}
        <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[var(--border)] pt-6 sm:grid-cols-4">
          <div>
            <div className="font-mono-tabular text-xs text-[var(--muted)]">Role</div>
            <div className="mt-1 text-sm font-semibold">{project.role || 'Multidisciplinary'}</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xs text-[var(--muted)]">Client / Context</div>
            <div className="mt-1 text-sm font-semibold">{project.client || 'Independent Studio'}</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xs text-[var(--muted)]">Tools</div>
            <div className="mt-1 text-sm font-medium">{project.tools.join(', ') || 'Mixed Media'}</div>
          </div>
          <div className="flex flex-wrap items-start gap-4">
            {project.externalUrl && (
              <a
                href={safeHref(project.externalUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
              >
                Live Link <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {project.repoUrl && (
              <a
                href={safeHref(project.repoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fg)] underline-offset-4 hover:underline"
              >
                Source <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </motion.header>

      {/* Primary Hero Image */}
      <div className="my-10 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <MediaFallback
          src={project.thumbnailUrl}
          alt={project.title}
          aspectClass="aspect-[16/10] w-full object-cover"
          fallbackTitle={project.title}
        />
      </div>

      {/* Video Embed or Uploaded Video */}
      {project.videoUrl && (
        <div className="my-10 overflow-hidden rounded-3xl border border-[var(--border)] bg-black">
          {videoEmbed ? (
            <iframe
              src={videoEmbed}
              title={`${project.title} video`}
              className="aspect-video w-full"
              allowFullScreen
            />
          ) : (
            <video src={project.videoUrl} controls className="aspect-video w-full" />
          )}
        </div>
      )}

      {/* Editorial Description */}
      {project.descriptionHtml && (
        <div
          className="editorial-prose mx-auto max-w-3xl py-4 text-base text-[var(--fg)]"
          dangerouslySetInnerHTML={{ __html: project.descriptionHtml }}
        />
      )}

      {/* Project Gallery */}
      {project.media.length > 0 && (
        <section className="mt-12 border-t border-[var(--border)] pt-10">
          <h2 className="mb-6 font-heading text-xl font-bold">Process & Gallery</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {project.media.map((m, idx) => (
              <figure key={m.id || idx} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/35 p-3">
                {m.media_type === 'video' ? (
                  <video src={m.url} controls className="aspect-[4/3] w-full rounded-xl bg-black object-cover" />
                ) : (
                  <MediaFallback
                    src={m.url}
                    alt={m.caption || project.title}
                    aspectClass="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                )}
                {m.caption && (
                  <figcaption className="mt-2.5 px-1 font-mono-tabular text-xs text-[var(--muted)]">
                    {m.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
