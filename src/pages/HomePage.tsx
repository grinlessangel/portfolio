import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { AudioReleasePlayer } from '../components/AudioReleasePlayer';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { resolveLogoColor } from '../lib/api';

export const HomePage: React.FC = () => {
  const { data, registerLogoTap } = useSite();
  if (!data) return null;

  const { settings, featuredProjects, featuredArtwork, featuredMusic, featuredSocialPosts } = data;
  const { home, logo, theme } = settings;
  const animate = theme.animationsEnabled;

  const alignClass =
    logo.alignment === 'center'
      ? 'text-center items-center'
      : logo.alignment === 'right'
        ? 'text-right items-end'
        : 'text-left items-start';

  const revealInitial = animate ? { opacity: 0, y: 16 } : false;
  const revealAnimate = { opacity: 1, y: 0 };

  const renderSection = (sectionKey: string) => {
    if (home.visibleSections && home.visibleSections[sectionKey] === false) return null;

    switch (sectionKey) {
      case 'hero':
        return (
          <section key="hero" className="border-b border-[var(--border)]">
            <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-16 sm:px-8 lg:pt-12 lg:pb-24">
              {/* Oversized Monumental Wordmark Band */}
              <motion.div
                initial={revealInitial}
                animate={revealAnimate}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className={`mb-10 flex flex-col border-b border-[var(--border)] pb-8 ${alignClass}`}
              >
                <p className="mb-3 font-mono-tabular text-xs tracking-wide text-[var(--muted)]">
                  {home.heroKicker}
                </p>
                <button
                  type="button"
                  onClick={() => registerLogoTap()}
                  className="group relative inline-block cursor-pointer pb-2 leading-[0.88] tracking-tighter text-[var(--fg)] transition-transform duration-300 hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  style={{
                    fontFamily: 'var(--font-logo)',
                    fontSize: `clamp(3rem, 9.2vw, ${logo.fontSizeDesktop || 96}px)`,
                    letterSpacing: logo.letterSpacing || '-0.04em',
                    color: resolveLogoColor(logo.color),
                  }}
                >
                  <span>{logo.text || 'SARAN K'}</span>
                  <span
                    aria-hidden="true"
                    className="block h-[3px] w-full origin-left scale-x-0 bg-[var(--accent)] transition-transform duration-500 ease-out group-hover:scale-x-100"
                  />
                </button>
              </motion.div>

              {/* Modern Asymmetric Architectural Bento Hero */}
              <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
                <motion.div
                  initial={revealInitial}
                  animate={revealAnimate}
                  transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col justify-between gap-8 rounded-3xl border border-[var(--border)] bg-[var(--bg)]/80 p-6 backdrop-blur-md sm:p-10 lg:col-span-7"
                >
                  <div>
                    <h1 className="font-heading text-2xl leading-[1.12] font-bold tracking-tight text-[var(--fg)] [text-wrap:balance] sm:text-4xl lg:text-[2.75rem]">
                      {home.introText}
                    </h1>
                    <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
                      {home.subIntro}
                    </p>
                  </div>

                  <div>
                    <div className="mb-2.5 font-mono-tabular text-xs text-[var(--muted)]">
                      Current Disciplines
                    </div>
                    <p className="text-sm leading-relaxed font-medium text-[var(--fg)]">
                      {home.roles.join('  ·  ')}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3.5">
                      <Link
                        to={home.ctaLink || '/work'}
                        className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold whitespace-nowrap text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
                      >
                        {home.ctaLabel || 'Explore Selected Work'}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        to={home.secondaryCtaLink || '/contact'}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--fg)]/35 bg-[var(--surface)]/55 px-6 py-3 text-sm font-semibold whitespace-nowrap text-[var(--fg)] backdrop-blur-sm transition-all hover:border-[var(--fg)] hover:bg-[var(--fg)] hover:text-[var(--bg)]"
                      >
                        {home.secondaryCtaLabel || 'Commission / Collaborate'}
                      </Link>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={revealInitial}
                  animate={revealAnimate}
                  transition={{ duration: 0.8, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col justify-between lg:col-span-5"
                >
                  <div className="group h-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_12px_40px_rgba(0,0,0,0.05)]">
                    <MediaFallback
                      src={home.heroImageUrl}
                      alt={home.heroImageCaption || 'Saran K Studio Desk'}
                      aspectClass="aspect-[4/3] lg:h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      fallbackTitle="SARAN K STUDIO"
                    />
                  </div>
                  {home.heroImageCaption && (
                    <p className="mt-3 px-1 font-mono-tabular text-xs text-[var(--muted)]">
                      {home.heroImageCaption}
                    </p>
                  )}
                </motion.div>
              </div>
            </div>

            {/* Editorial Discipline Marquee Strip */}
            {home.roles.length > 0 && (
              <div className="overflow-hidden border-t border-[var(--border)] bg-[var(--surface)]/45 py-3">
                {animate ? (
                  <div className="animate-studio-marquee flex w-max items-center gap-8 px-4 font-mono-tabular text-xs tracking-wide text-[var(--muted)]">
                    {[...home.roles, ...home.roles, ...home.roles].map((role, idx) => (
                      <React.Fragment key={idx}>
                        <span className="whitespace-nowrap text-[var(--fg)]">{role}</span>
                        <span aria-hidden="true" className="text-[var(--accent)]">
                          ·
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-1 px-4 font-mono-tabular text-xs text-[var(--muted)] sm:px-8">
                    {home.roles.map((role, idx) => (
                      <React.Fragment key={idx}>
                        <span className="text-[var(--fg)]">{role}</span>
                        {idx < home.roles.length - 1 && (
                          <span aria-hidden="true" className="text-[var(--accent)]">
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        );

      case 'featured_projects':
        return (
          <section key="featured_projects" className="border-b border-[var(--border)] py-16 sm:py-24">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <span className="font-mono-tabular text-xs text-[var(--accent)]">01. Archive Index</span>
                  <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-4xl">
                    {home.sectionHeadings?.featured_projects || 'Selected Works'}
                  </h2>
                </div>
                <Link
                  to="/work"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)] hover:bg-[var(--surface)]"
                >
                  All Projects <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {featuredProjects.length === 0 ? (
                <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]/50 p-12 text-center text-sm text-[var(--muted)]">
                  No published projects yet. Add projects from the Studio CMS.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-7 md:grid-cols-12">
                  {featuredProjects.map((project, idx) => {
                    const wide = idx === 0 || idx === 3;
                    return (
                      <motion.div
                        key={project.id}
                        initial={animate ? { opacity: 0, y: 18 } : false}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.1 }}
                        transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
                        className={wide ? 'md:col-span-7' : 'md:col-span-5'}
                      >
                        <Link
                          to={`/work/${project.slug}`}
                          className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--fg)]/60 hover:shadow-[0_16px_44px_rgba(0,0,0,0.06)]"
                        >
                          <div className="overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
                            <MediaFallback
                              src={project.thumbnailUrl}
                              alt={project.title}
                              aspectClass="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              fallbackTitle={project.title}
                            />
                          </div>
                          <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[var(--muted)]">
                                <span>{project.projectDate}</span>
                                {project.categories.slice(0, 3).map((cat) => (
                                  <React.Fragment key={cat.id}>
                                    <span aria-hidden="true">·</span>
                                    <span>{cat.name}</span>
                                  </React.Fragment>
                                ))}
                              </div>
                              <h3 className="mt-2.5 font-heading text-xl font-bold tracking-tight text-[var(--fg)] transition-colors group-hover:text-[var(--accent)] sm:text-2xl">
                                {project.title}
                              </h3>
                              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--muted)]">
                                {project.summary}
                              </p>
                            </div>
                            <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs font-medium text-[var(--fg)]">
                              <span>{project.role || 'Multidisciplinary'}</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] transition-transform group-hover:translate-x-0.5">
                                Case Study <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </div>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        );

      case 'artwork':
        return (
          <section key="artwork" className="border-b border-[var(--border)] bg-[var(--surface)]/40 py-16 sm:py-24">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <span className="font-mono-tabular text-xs text-[var(--accent)]">02. Traditional & Digital</span>
                  <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-4xl">
                    {home.sectionHeadings?.artwork || 'Art & Sketchbook Archive'}
                  </h2>
                </div>
                <Link
                  to="/art"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
                >
                  Open Art Archive <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredArtwork.slice(0, 4).map((art, idx) => (
                  <motion.div
                    key={art.id}
                    initial={animate ? { opacity: 0, y: 18 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Link
                      to="/art"
                      className="group block h-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]/90 p-3.5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--fg)]/55"
                    >
                      <div className="overflow-hidden rounded-xl bg-[var(--surface)]">
                        <MediaFallback
                          src={art.image_url}
                          alt={art.title}
                          aspectClass="aspect-[3/4] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                          fallbackTitle={art.title}
                        />
                      </div>
                      <div className="px-1 pt-3.5 pb-1">
                        <div className="font-mono-tabular text-xs text-[var(--muted)]">
                          {art.year} · {art.collection}
                        </div>
                        <h3 className="mt-1 font-heading text-base font-bold text-[var(--fg)] transition-colors group-hover:text-[var(--accent)]">
                          {art.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">{art.medium}</p>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'music':
        return (
          <section key="music" className="border-b border-[var(--border)] py-16 sm:py-24">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <span className="font-mono-tabular text-xs text-[var(--accent)]">03. Sonic Experiments</span>
                  <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-4xl">
                    {home.sectionHeadings?.music || 'Sound & Releases'}
                  </h2>
                </div>
                <Link
                  to="/music"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)] hover:bg-[var(--surface)]"
                >
                  Full Discography <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {featuredMusic.slice(0, 2).map((rel, idx) => (
                  <motion.div
                    key={rel.id}
                    initial={animate ? { opacity: 0, y: 18 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.08, 0.24), ease: [0.16, 1, 0.3, 1] }}
                  >
                    <AudioReleasePlayer release={rel} compact />
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'social':
        return (
          <section key="social" className="border-b border-[var(--border)] bg-[var(--surface)]/35 py-16 sm:py-24">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <span className="font-mono-tabular text-xs text-[var(--accent)]">04. Studio Notes & Feeds</span>
                  <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-4xl">
                    {home.sectionHeadings?.social || 'Live Studio Feed'}
                  </h2>
                </div>
                <Link
                  to="/social"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
                >
                  View Social Feed <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {featuredSocialPosts.slice(0, 3).map((post, idx) => (
                  <motion.div
                    key={post.id}
                    initial={animate ? { opacity: 0, y: 18 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Link
                      to="/social"
                      className="group flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)]/90 p-5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--fg)]/55"
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between font-mono-tabular text-xs text-[var(--muted)]">
                          <span>
                            {post.platform} · {post.author_handle}
                          </span>
                          {post.pinned && <span className="font-semibold text-[var(--accent)]">Pinned</span>}
                        </div>
                        {post.thumbnail_url && (
                          <div className="mb-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                            <MediaFallback
                              src={post.thumbnail_url}
                              alt={post.caption.slice(0, 60)}
                              aspectClass="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                        )}
                        <p className="text-sm leading-relaxed text-[var(--fg)]">{post.caption}</p>
                      </div>
                      <div className="mt-4 border-t border-[var(--border)] pt-3 font-mono-tabular text-xs text-[var(--muted)]">
                        {post.source_type === 'official_embed'
                          ? 'Official Embed'
                          : post.source_type === 'api_synced'
                            ? 'Official API Sync'
                            : 'Studio Archive'}
                        {' · '}
                        {new Date(post.published_at).toLocaleDateString()}
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'contact_cta':
        return (
          <section key="contact_cta" className="py-16 sm:py-24">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
              <motion.div
                initial={animate ? { opacity: 0, y: 20 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="relative grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl border border-[var(--fg)] bg-[var(--fg)] p-8 text-[var(--bg)] shadow-2xl sm:p-14 lg:grid-cols-12"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-25 blur-[100px]"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <div className="relative z-10 lg:col-span-8">
                  <span className="font-mono-tabular text-xs text-[var(--accent)]">Collaborations & Commissions</span>
                  <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
                    {home.sectionHeadings?.contact_cta || 'Start a Conversation'}
                  </h2>
                  <p className="mt-4 max-w-2xl text-sm opacity-80 sm:text-base">
                    {settings.contact.subheading}
                  </p>
                </div>
                <div className="relative z-10 flex flex-wrap gap-4 lg:col-span-4 lg:justify-end">
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3.5 text-sm font-semibold whitespace-nowrap text-white shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  >
                    Send an Inquiry <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  const order = home.sectionOrder?.length
    ? home.sectionOrder
    : ['hero', 'featured_projects', 'artwork', 'music', 'social', 'contact_cta'];

  return <div>{order.map((key) => renderSection(key))}</div>;
};
