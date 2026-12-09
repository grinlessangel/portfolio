import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pin, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import type { SocialAccount, SocialPost } from '../../types/cms';
import { MediaUploadButton } from './MediaUploadButton';

export const CmsSocialTab: React.FC = () => {
  const { reloadSite, showToast } = useSite();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [editing, setEditing] = useState<{
    id?: number;
    platform: string;
    sourceType: 'api_synced' | 'official_embed' | 'manual';
    postUrl: string;
    embedUrl: string;
    thumbnailUrl: string;
    caption: string;
    authorHandle: string;
    publishedAt: string;
    scheduledFor: string;
    pinned: boolean;
    featured: boolean;
    hidden: boolean;
  } | null>(null);

  const load = async () => {
    const [accRes, postRes] = await Promise.all([
      apiRequest<{ accounts: SocialAccount[] }>('/api/admin/social/accounts'),
      apiRequest<{ posts: SocialPost[] }>('/api/admin/social/posts'),
    ]);
    setAccounts(accRes.accounts);
    setPosts(postRes.posts);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const saveAccount = async (acc: SocialAccount) => {
    try {
      await apiRequest(`/api/admin/social/accounts/${acc.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          handle: acc.handle,
          profileUrl: acc.profile_url,
          connected: acc.connected,
          displayOnSite: acc.displayOnSite,
          apiMode: acc.api_mode,
          notes: acc.notes || '',
        }),
      });
      await reloadSite();
      showToast(`Saved ${acc.platform} account configuration.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save social account.');
    }
  };

  const refreshAccount = async (id: number) => {
    try {
      await apiRequest(`/api/admin/social/accounts/${id}/refresh`, { method: 'POST' });
      await load();
      showToast('Feed connection refreshed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to refresh feed connection.');
    }
  };

  const savePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      if (editing.id) {
        await apiRequest(`/api/admin/social/posts/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
      } else {
        await apiRequest('/api/admin/social/posts', {
          method: 'POST',
          body: JSON.stringify(editing),
        });
      }
      setEditing(null);
      await load();
      await reloadSite();
      showToast('Social post saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save social post.');
    }
  };

  const movePost = async (idx: number, dir: -1 | 1) => {
    const next = [...posts];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setPosts(next);
    try {
      await apiRequest('/api/admin/social/posts/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((p) => p.id) }),
      });
      await reloadSite();
    } catch (err) {
      await load().catch(() => {});
      showToast(err instanceof Error ? err.message : 'Failed to reorder posts.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Platform Connections */}
      <div className="space-y-4">
        <div className="border-b border-[var(--border)] pb-3">
          <h3 className="font-heading text-lg font-bold">Social Platform Connections</h3>
          <p className="text-xs text-[var(--muted)]">
            Configure Instagram, TikTok, and Facebook visibility, official embeds, or connected API mode.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {accounts.map((acc) => (
            <div key={acc.id} className="space-y-3 border border-[var(--border)] p-4">
              <div className="flex items-center justify-between">
                <span className="font-heading text-sm font-bold">{acc.platform}</span>
                <button
                  type="button"
                  onClick={() => refreshAccount(acc.id)}
                  className="inline-flex items-center gap-1 border border-[var(--border)] px-2 py-1 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
              </div>
              <input
                type="text"
                value={acc.handle}
                placeholder="Handle (@sarank)"
                onChange={(e) =>
                  setAccounts((prev) =>
                    prev.map((a) => (a.id === acc.id ? { ...a, handle: e.target.value } : a))
                  )
                }
                className="w-full border border-[var(--border)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={acc.profile_url}
                placeholder="https://..."
                onChange={(e) =>
                  setAccounts((prev) =>
                    prev.map((a) => (a.id === acc.id ? { ...a, profile_url: e.target.value } : a))
                  )
                }
                className="w-full border border-[var(--border)] px-2.5 py-1.5 text-xs"
              />
              <select
                value={acc.api_mode}
                onChange={(e) =>
                  setAccounts((prev) =>
                    prev.map((a) => (a.id === acc.id ? { ...a, api_mode: e.target.value } : a))
                  )
                }
                className="w-full border border-[var(--border)] px-2.5 py-1.5 text-xs"
              >
                <option value="official_embed">Official Embeds + Manual</option>
                <option value="official_api">Official API Integration</option>
              </select>
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={acc.displayOnSite}
                    onChange={(e) =>
                      setAccounts((prev) =>
                        prev.map((a) => (a.id === acc.id ? { ...a, displayOnSite: e.target.checked } : a))
                      )
                    }
                  />
                  Show on site
                </label>
                <button
                  type="button"
                  onClick={() => saveAccount(acc)}
                  className="bg-[var(--fg)] px-3 py-1 text-xs font-semibold text-[var(--bg)]"
                >
                  Save
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Social Posts Manager */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="font-heading text-lg font-bold">Social Feed & Publishing ({posts.length})</h3>
            <p className="text-xs text-[var(--muted)]">
              Distinguishes Official API Sync, Official Embeds, and Manual Archive posts.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditing({
                platform: 'Instagram',
                sourceType: 'manual',
                postUrl: '',
                embedUrl: '',
                thumbnailUrl: '',
                caption: '',
                authorHandle: '@sarank.studio',
                publishedAt: new Date().toISOString().slice(0, 16),
                scheduledFor: '',
                pinned: false,
                featured: true,
                hidden: false,
              })
            }
            className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Social Post
          </button>
        </div>

        {editing && (
          <form onSubmit={savePost} className="space-y-4 border border-[var(--fg)] bg-[var(--surface)]/35 p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Platform</label>
                <select
                  value={editing.platform}
                  onChange={(e) => setEditing({ ...editing, platform: e.target.value })}
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Facebook">Facebook</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Publishing Origin</label>
                <select
                  value={editing.sourceType}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      sourceType: e.target.value as 'api_synced' | 'official_embed' | 'manual',
                    })
                  }
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <option value="manual">Manual Archive Entry</option>
                  <option value="official_embed">Official Platform Embed</option>
                  <option value="api_synced">Official Integration Sync</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Handle</label>
                <input
                  type="text"
                  value={editing.authorHandle}
                  onChange={(e) => setEditing({ ...editing, authorHandle: e.target.value })}
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                placeholder="Official Post URL (https://instagram.com/p/...)"
                value={editing.postUrl}
                onChange={(e) => setEditing({ ...editing, postUrl: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Thumbnail Image URL"
                  value={editing.thumbnailUrl}
                  onChange={(e) => setEditing({ ...editing, thumbnailUrl: e.target.value })}
                  className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
                <MediaUploadButton accept="image/*" onUploaded={(url) => setEditing({ ...editing, thumbnailUrl: url })} />
              </div>
            </div>

            <textarea
              rows={3}
              required
              placeholder="Caption / studio update..."
              value={editing.caption}
              onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Schedule For (optional)</label>
                <input
                  type="datetime-local"
                  value={editing.scheduledFor}
                  onChange={(e) => setEditing({ ...editing, scheduledFor: e.target.value })}
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={editing.pinned}
                    onChange={(e) => setEditing({ ...editing, pinned: e.target.checked })}
                  />
                  Pin to Top
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={editing.featured}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  />
                  Feature on Home
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={editing.hidden}
                    onChange={(e) => setEditing({ ...editing, hidden: e.target.checked })}
                  />
                  Hidden
                </label>
              </div>
            </div>

            {/* Live Card Preview */}
            <div className="border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="mb-2 font-mono-tabular text-[11px] text-[var(--muted)]">
                PREVIEW · {editing.platform} ·{' '}
                {editing.sourceType === 'official_embed'
                  ? 'Official Embed'
                  : editing.sourceType === 'api_synced'
                    ? 'Official API'
                    : 'Manual Entry'}
              </div>
              <p className="text-sm">{editing.caption || 'Caption preview...'}</p>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="border border-[var(--border)] px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white">
                <Save className="h-3.5 w-3.5" /> Publish Post
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--border)] border border-[var(--border)]">
          {posts.map((p, idx) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex max-w-2xl items-center gap-4">
                {p.thumbnail_url && (
                  <img src={p.thumbnail_url} alt="" className="h-14 w-14 border border-[var(--border)] object-cover" />
                )}
                <div>
                  <div className="font-mono-tabular text-xs text-[var(--muted)]">
                    {p.platform} · {p.source_type.replace('_', ' ')} {p.pinned ? '· PINNED' : ''} {p.hidden ? '· HIDDEN' : ''}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--fg)]">{p.caption}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/admin/social/posts/${p.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          platform: p.platform,
                          sourceType: p.source_type,
                          postUrl: p.post_url,
                          embedUrl: p.embed_url,
                          thumbnailUrl: p.thumbnail_url,
                          caption: p.caption,
                          authorHandle: p.author_handle,
                          publishedAt: p.published_at,
                          scheduledFor: p.scheduled_for,
                          pinned: !p.pinned,
                          featured: p.featured,
                          hidden: p.hidden,
                        }),
                      });
                      await load();
                      await reloadSite();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to update pin status.');
                    }
                  }}
                  className={`border px-2 py-1.5 text-xs ${p.pinned ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)]'}`}
                  title="Toggle Pin"
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/admin/social/posts/${p.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          platform: p.platform,
                          sourceType: p.source_type,
                          postUrl: p.post_url,
                          embedUrl: p.embed_url,
                          thumbnailUrl: p.thumbnail_url,
                          caption: p.caption,
                          authorHandle: p.author_handle,
                          publishedAt: p.published_at,
                          scheduledFor: p.scheduled_for,
                          pinned: p.pinned,
                          featured: p.featured,
                          hidden: !p.hidden,
                        }),
                      });
                      await load();
                      await reloadSite();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to update visibility.');
                    }
                  }}
                  className="border border-[var(--border)] px-2 py-1.5 text-xs"
                  title="Show/Hide"
                >
                  {p.hidden ? <EyeOff className="h-3.5 w-3.5 text-[var(--muted)]" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => movePost(idx, -1)} className="border border-[var(--border)] p-1.5">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => movePost(idx, 1)} className="border border-[var(--border)] p-1.5">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      id: p.id,
                      platform: p.platform,
                      sourceType: p.source_type,
                      postUrl: p.post_url,
                      embedUrl: p.embed_url,
                      thumbnailUrl: p.thumbnail_url,
                      caption: p.caption,
                      authorHandle: p.author_handle,
                      publishedAt: p.published_at,
                      scheduledFor: p.scheduled_for || '',
                      pinned: p.pinned,
                      featured: p.featured,
                      hidden: p.hidden,
                    })
                  }
                  className="border border-[var(--border)] px-2.5 py-1 text-xs"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/admin/social/posts/${p.id}`, { method: 'DELETE' });
                      await load();
                      await reloadSite();
                      showToast('Social post deleted.');
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to delete social post.');
                    }
                  }}
                  className="border border-[var(--border)] p-1.5 text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
