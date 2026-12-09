import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest } from '../lib/api';
import type { Project, ProjectCategory } from '../types/cms';

export const WorkPage: React.FC = () => {
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [activeCat, setActiveCat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (activeCat !== 'all') params.set('category', activeCat);
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (featuredOnly) params.set('featured', '1');

    apiRequest<{ projects: Project[]; categories: ProjectCategory[] }>(
      `/api/public/projects?${params.toString()}`
    )
      .then((res) => {
        setProjects(res.projects);
        setCategories(res.categories);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeCat, searchQuery, featuredOnly]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Projects & Experiments</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          Selected Work Archive
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">
          Visual systems, interactive software, music packaging, motion studies, and university research.
        </p>

        {/* Filter & Search Toolbar */}
        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, tools, disciplines..."
              className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)]/65 py-2.5 pr-4 pl-11 text-sm text-[var(--fg)] backdrop-blur-sm outline-none focus:border-[var(--fg)]"
            />
          </div>

          <button
            type="button"
            onClick={() => setFeaturedOnly((v) => !v)}
            className={`w-fit rounded-full border px-5 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              featuredOnly
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:border-[var(--fg)]'
            }`}
          >
            {featuredOnly ? 'Showing Featured Only' : 'Filter: Featured'}
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCat('all')}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeCat === 'all'
                ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
            }`}
          >
            All Disciplines
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.slug)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeCat === cat.slug
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
              }`}
            >
              {cat.name}
              {typeof cat.project_count === 'number' && cat.project_count > 0
                ? ` (${cat.project_count})`
                : ''}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Results Grid */}
      <div className="pt-10">
        {loading ? (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]/50" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]/40 p-12 text-center">
            <p className="text-base font-medium text-[var(--fg)]">No projects match this filter.</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Try clearing your search query or switching to All Disciplines.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCat('all');
                setSearchQuery('');
                setFeaturedOnly(false);
              }}
              className="mt-5 rounded-full border border-[var(--fg)] px-5 py-2 text-xs font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project, idx) => (
              <motion.div
                key={project.id}
                initial={animate ? { opacity: 0, y: 16 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  to={`/work/${project.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--fg)]/60 hover:shadow-[0_14px_38px_rgba(0,0,0,0.06)]"
                >
                  <div className="overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
                    <MediaFallback
                      src={project.thumbnailUrl}
                      alt={project.title}
                      aspectClass="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      fallbackTitle={project.title}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-xs text-[var(--muted)]">
                        <span>{project.projectDate}</span>
                        {project.categories.map((cat) => (
                          <React.Fragment key={cat.id}>
                            <span aria-hidden="true">·</span>
                            <span>{cat.name}</span>
                          </React.Fragment>
                        ))}
                      </div>
                      <h2 className="mt-2 font-heading text-xl font-bold tracking-tight text-[var(--fg)] transition-colors group-hover:text-[var(--accent)]">
                        {project.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                        {project.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs">
                      <span className="truncate text-[var(--muted)]">
                        {project.tools.slice(0, 3).join(' / ')}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--accent)]">
                        View <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
