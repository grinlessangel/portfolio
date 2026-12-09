import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink } from 'lucide-react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest, safeHref } from '../lib/api';
import type { SocialAccount, SocialPost } from '../types/cms';

function resolveOfficialEmbedSrc(platform: string, postUrl: string, embedUrl: string): string | null {
  const candidate = embedUrl || postUrl;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (platform === 'Instagram' && parsed.hostname.includes('instagram.com')) {
      const match = parsed.pathname.match(/\/(p|reel|tv)\/([^/]+)/);
      if (match) return `https://www.instagram.com/${match[1]}/${match[2]}/embed`;
    }
    if (platform === 'TikTok' && parsed.hostname.includes('tiktok.com')) {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      if (match) return `https://www.tiktok.com/embed/v2/${match[1]}`;
    }
    if (platform === 'Facebook' && parsed.hostname.includes('facebook.com')) {
      return `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(candidate)}&show_text=true&width=500`;
    }
  } catch {
    return null;
  }
  return null;
}

export const SocialFeedPage: React.FC = () => {
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ accounts: SocialAccount[]; posts: SocialPost[] }>('/api/public/social')
      .then((res) => {
        setAccounts(res.accounts);
        setPosts(res.posts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredPosts =
    platformFilter === 'All' ? posts : posts.filter((p) => p.platform === platformFilter);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Live Studio Activity</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          Social & Process Feed
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">
          Official platform embeds and curated studio dispatches across Instagram, TikTok, and Facebook.
        </p>

        {/* Connected Platforms Summary */}
        {accounts.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-6 border-t border-[var(--border)] pt-5">
            {accounts.map((acc) => (
              <a
                key={acc.id}
                href={safeHref(acc.profile_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2 text-xs"
              >
                <span className="font-semibold text-[var(--fg)] group-hover:text-[var(--accent)]">
                  {acc.platform}
                </span>
                <span className="font-mono-tabular text-[var(--muted)]">{acc.handle}</span>
                <ExternalLink className="h-3 w-3 text-[var(--muted)]" />
              </a>
            ))}
          </div>
        )}

        {/* Platform Filter */}
        <div className="mt-6 flex flex-wrap gap-2">
          {['All', 'Instagram', 'TikTok', 'Facebook'].map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                platformFilter === plat
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
              }`}
            >
              {plat}
            </button>
          ))}
        </div>
      </motion.div>

      {loading ? (
        <div className="py-16 font-mono-tabular text-xs text-[var(--muted)]">LOADING FEED...</div>
      ) : filteredPosts.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/40 p-12 text-center text-sm text-[var(--muted)]">
          No social posts currently visible for this filter.
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredPosts.map((post, idx) => {
            const officialIframe =
              post.source_type === 'official_embed'
                ? resolveOfficialEmbedSrc(post.platform, post.post_url, post.embed_url)
                : null;

            return (
              <motion.article
                key={post.id}
                initial={animate ? { opacity: 0, y: 16 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 p-5 backdrop-blur-sm transition-all hover:border-[var(--fg)]/50"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between font-mono-tabular text-xs text-[var(--muted)]">
                    <span>
                      {post.platform} · {post.author_handle}
                    </span>
                    {post.pinned && <span className="font-semibold text-[var(--accent)]">Pinned</span>}
                  </div>

                  {officialIframe ? (
                    <div className="mb-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                      <iframe
                        src={officialIframe}
                        title={`${post.platform} official embed`}
                        className="h-96 w-full"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    post.thumbnail_url && (
                      <div className="mb-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                        <MediaFallback
                          src={post.thumbnail_url}
                          alt={post.caption.slice(0, 60)}
                          aspectClass="aspect-[4/3] w-full object-cover"
                        />
                      </div>
                    )
                  )}

                  <p className="text-sm leading-relaxed text-[var(--fg)]">{post.caption}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono-tabular text-xs text-[var(--muted)]">
                  <span>
                    {post.source_type === 'official_embed'
                      ? 'Official Embed'
                      : post.source_type === 'api_synced'
                        ? 'Official API Sync'
                        : 'Manual Archive'}
                    {' · '}
                    {new Date(post.published_at).toLocaleDateString()}
                  </span>
                  {post.post_url && (
                    <a
                      href={safeHref(post.post_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                    >
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
};
