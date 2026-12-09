import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save, Trash2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import type { AboutSettings, CustomPage, HomeSettings, NavigationItem } from '../../types/cms';
import { MediaUploadButton } from './MediaUploadButton';
import { RichTextEditor } from './RichTextEditor';

export const CmsSiteEditorTab: React.FC = () => {
  const { data, reloadSite, showToast } = useSite();
  const [subTab, setSubTab] = useState<'home' | 'about' | 'navigation' | 'pages'>('home');

  const [home, setHome] = useState<HomeSettings | null>(null);
  const [about, setAbout] = useState<AboutSettings | null>(null);
  const [navItems, setNavItems] = useState<NavigationItem[]>([]);
  const [pages, setPages] = useState<CustomPage[]>([]);
  const [saving, setSaving] = useState(false);

  // New Nav Form
  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavDest, setNewNavDest] = useState('/');
  const [newNavExt, setNewNavExt] = useState(false);

  // New Page Form
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageHeading, setNewPageHeading] = useState('');
  const [newPageSub, setNewPageSub] = useState('');
  const [activePageId, setActivePageId] = useState<number | null>(null);

  const loadEditorData = async () => {
    const [navRes, pageRes] = await Promise.all([
      apiRequest<{ items: NavigationItem[] }>('/api/admin/navigation'),
      apiRequest<{ pages: CustomPage[] }>('/api/admin/pages'),
    ]);
    setNavItems(navRes.items);
    setPages(pageRes.pages);
    if (pageRes.pages.length > 0 && !activePageId) {
      setActivePageId(pageRes.pages[0].id);
    }
  };

  useEffect(() => {
    if (data?.settings) {
      setHome(structuredClone(data.settings.home));
      setAbout(structuredClone(data.settings.about));
    }
    loadEditorData().catch(() => {});
  }, [data]);

  const saveHome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!home) return;
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings/home', {
        method: 'PUT',
        body: JSON.stringify(home),
      });
      await reloadSite();
      showToast('Homepage settings saved and published.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const saveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!about) return;
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings/about', {
        method: 'PUT',
        body: JSON.stringify(about),
      });
      await reloadSite();
      showToast('About page saved and published.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    if (!home) return;
    const next = [...home.sectionOrder];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setHome({ ...home, sectionOrder: next });
  };

  const addNavItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNavLabel.trim() || !newNavDest.trim()) return;
    try {
      await apiRequest('/api/admin/navigation', {
        method: 'POST',
        body: JSON.stringify({
          label: newNavLabel.trim(),
          destination: newNavDest.trim(),
          isExternal: newNavExt,
          visible: true,
          openInNewTab: newNavExt,
        }),
      });
      setNewNavLabel('');
      setNewNavDest('/');
      setNewNavExt(false);
      await loadEditorData();
      await reloadSite();
      showToast('Navigation item added.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add link');
    }
  };

  const updateNavItem = async (item: NavigationItem, patch: Partial<NavigationItem>) => {
    const merged = { ...item, ...patch };
    if (!merged.label.trim() || !merged.destination.trim()) {
      await loadEditorData().catch(() => {});
      showToast('Navigation label and destination are required.');
      return;
    }
    try {
      await apiRequest(`/api/admin/navigation/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          label: merged.label.trim(),
          destination: merged.destination.trim(),
          isExternal: Boolean(merged.is_external),
          visible: Boolean(merged.visible),
          openInNewTab: Boolean(merged.open_in_new_tab),
        }),
      });
      await loadEditorData();
      await reloadSite();
    } catch (err) {
      await loadEditorData().catch(() => {});
      showToast(err instanceof Error ? err.message : 'Failed to update navigation link.');
    }
  };

  const moveNav = async (index: number, dir: -1 | 1) => {
    const next = [...navItems];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setNavItems(next);
    try {
      await apiRequest('/api/admin/navigation/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((n) => n.id) }),
      });
      await reloadSite();
    } catch (err) {
      await loadEditorData().catch(() => {});
      showToast(err instanceof Error ? err.message : 'Failed to reorder navigation.');
    }
  };

  const deleteNav = async (id: number) => {
    try {
      await apiRequest(`/api/admin/navigation/${id}`, { method: 'DELETE' });
      await loadEditorData();
      await reloadSite();
      showToast('Navigation item removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove navigation item.');
    }
  };

  const createCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;
    try {
      const res = await apiRequest<{ id: number; slug: string }>('/api/admin/pages', {
        method: 'POST',
        body: JSON.stringify({
          title: newPageTitle.trim(),
          heroHeading: newPageHeading.trim() || newPageTitle.trim(),
          heroSubheading: newPageSub.trim(),
          published: true,
        }),
      });
      setNewPageTitle('');
      setNewPageHeading('');
      setNewPageSub('');
      await loadEditorData();
      setActivePageId(res.id);
      await reloadSite();
      showToast(`Created page /page/${res.slug}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create page.');
    }
  };

  const addSectionToPage = async (pageId: number) => {
    try {
      await apiRequest(`/api/admin/pages/${pageId}/sections`, {
        method: 'POST',
        body: JSON.stringify({
          title: 'New Editorial Block',
          sectionType: 'rich_text',
          visible: true,
          content: { body: '<p>Add content here...</p>', imageUrl: '' },
        }),
      });
      await loadEditorData();
      showToast('Section added.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add section.');
    }
  };

  const activePage = pages.find((p) => p.id === activePageId) || null;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-4">
        {[
          { id: 'home', label: 'Homepage Editor' },
          { id: 'about', label: 'About Page Editor' },
          { id: 'navigation', label: 'Visual Navigation Editor' },
          { id: 'pages', label: 'Custom Pages & Sections' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              subTab === t.id
                ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* HOMEPAGE EDITOR */}
      {subTab === 'home' && home && (
        <form onSubmit={saveHome} className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Hero Kicker</label>
              <input
                type="text"
                value={home.heroKicker}
                onChange={(e) => setHome({ ...home, heroKicker: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                Creative Roles (comma separated)
              </label>
              <input
                type="text"
                value={home.roles.join(', ')}
                onChange={(e) =>
                  setHome({
                    ...home,
                    roles: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Homepage Introduction Headline
            </label>
            <textarea
              rows={3}
              value={home.introText}
              onChange={(e) => setHome({ ...home, introText: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Sub-Introduction</label>
            <textarea
              rows={2}
              value={home.subIntro}
              onChange={(e) => setHome({ ...home, subIntro: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Hero Image URL</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={home.heroImageUrl}
                  onChange={(e) => setHome({ ...home, heroImageUrl: e.target.value })}
                  className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
                />
                <MediaUploadButton onUploaded={(url) => setHome({ ...home, heroImageUrl: url })} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Hero Image Caption</label>
              <input
                type="text"
                value={home.heroImageCaption}
                onChange={(e) => setHome({ ...home, heroImageCaption: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Primary CTA Label</label>
              <input
                type="text"
                value={home.ctaLabel}
                onChange={(e) => setHome({ ...home, ctaLabel: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Primary CTA Link</label>
              <input
                type="text"
                value={home.ctaLink}
                onChange={(e) => setHome({ ...home, ctaLink: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Secondary CTA Label</label>
              <input
                type="text"
                value={home.secondaryCtaLabel}
                onChange={(e) => setHome({ ...home, secondaryCtaLabel: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Secondary CTA Link</label>
              <input
                type="text"
                value={home.secondaryCtaLink}
                onChange={(e) => setHome({ ...home, secondaryCtaLink: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Section Ordering & Visibility */}
          <div className="border border-[var(--border)] p-4">
            <h3 className="mb-3 font-heading text-sm font-bold">Homepage Section Order, Headings & Visibility</h3>
            <div className="space-y-2">
              {home.sectionOrder.map((secKey, idx) => {
                const visible = home.visibleSections?.[secKey] !== false;
                return (
                  <div key={secKey} className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface)]/30 p-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-xs text-[var(--muted)]">{idx + 1}.</span>
                      <span className="text-xs font-semibold capitalize">{secKey.replace('_', ' ')}</span>
                      {secKey !== 'hero' && (
                        <input
                          type="text"
                          value={home.sectionHeadings?.[secKey] || ''}
                          onChange={(e) =>
                            setHome({
                              ...home,
                              sectionHeadings: { ...home.sectionHeadings, [secKey]: e.target.value },
                            })
                          }
                          placeholder="Section heading"
                          className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setHome({
                            ...home,
                            visibleSections: { ...home.visibleSections, [secKey]: !visible },
                          })
                        }
                        className="border border-[var(--border)] px-2.5 py-1 text-xs"
                      >
                        {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-[var(--muted)]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        className="border border-[var(--border)] p-1"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        className="border border-[var(--border)] p-1"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save & Publish Homepage'}
          </button>
        </form>
      )}

      {/* ABOUT PAGE EDITOR */}
      {subTab === 'about' && about && (
        <form onSubmit={saveAbout} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Page Heading</label>
              <input
                type="text"
                value={about.heading}
                onChange={(e) => setAbout({ ...about, heading: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Portrait / Studio Photo</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={about.portraitUrl}
                  onChange={(e) => setAbout({ ...about, portraitUrl: e.target.value })}
                  className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
                />
                <MediaUploadButton onUploaded={(url) => setAbout({ ...about, portraitUrl: url })} />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Lead Statement</label>
            <input
              type="text"
              value={about.lead}
              onChange={(e) => setAbout({ ...about, lead: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Biography</label>
            <textarea
              rows={4}
              value={about.bio}
              onChange={(e) => setAbout({ ...about, bio: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Creative Philosophy</label>
            <textarea
              rows={3}
              value={about.philosophy}
              onChange={(e) => setAbout({ ...about, philosophy: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Skills (one per line)</label>
              <textarea
                rows={5}
                value={about.skills.join('\n')}
                onChange={(e) => setAbout({ ...about, skills: e.target.value.split('\n').filter(Boolean) })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Tools & Software (one per line)</label>
              <textarea
                rows={5}
                value={about.tools.join('\n')}
                onChange={(e) => setAbout({ ...about, tools: e.target.value.split('\n').filter(Boolean) })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Personal Interests (one per line)</label>
              <textarea
                rows={5}
                value={about.interests.join('\n')}
                onChange={(e) => setAbout({ ...about, interests: e.target.value.split('\n').filter(Boolean) })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Timeline Milestones */}
          <div className="border border-[var(--border)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-sm font-bold">Timeline of Achievements</h3>
              <button
                type="button"
                onClick={() =>
                  setAbout({
                    ...about,
                    timeline: [{ year: '2026', title: 'New Milestone', detail: '' }, ...about.timeline],
                  })
                }
                className="inline-flex items-center gap-1 border border-[var(--border)] px-2.5 py-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </button>
            </div>
            <div className="space-y-3">
              {about.timeline.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 border border-[var(--border)] p-3 md:grid-cols-12">
                  <input
                    type="text"
                    value={item.year}
                    onChange={(e) => {
                      const next = [...about.timeline];
                      next[idx] = { ...item, year: e.target.value };
                      setAbout({ ...about, timeline: next });
                    }}
                    placeholder="Year"
                    className="border border-[var(--border)] px-2 py-1 text-xs md:col-span-2"
                  />
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => {
                      const next = [...about.timeline];
                      next[idx] = { ...item, title: e.target.value };
                      setAbout({ ...about, timeline: next });
                    }}
                    placeholder="Milestone title"
                    className="border border-[var(--border)] px-2 py-1 text-xs md:col-span-4"
                  />
                  <input
                    type="text"
                    value={item.detail}
                    onChange={(e) => {
                      const next = [...about.timeline];
                      next[idx] = { ...item, detail: e.target.value };
                      setAbout({ ...about, timeline: next });
                    }}
                    placeholder="Details"
                    className="border border-[var(--border)] px-2 py-1 text-xs md:col-span-5"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAbout({
                        ...about,
                        timeline: about.timeline.filter((_, i) => i !== idx),
                      })
                    }
                    className="flex items-center justify-center border border-[var(--border)] text-red-600 md:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save About Page'}
          </button>
        </form>
      )}

      {/* VISUAL NAVIGATION EDITOR */}
      {subTab === 'navigation' && (
        <div className="space-y-6">
          <form onSubmit={addNavItem} className="grid grid-cols-1 gap-3 border border-[var(--border)] bg-[var(--surface)]/35 p-4 md:grid-cols-12">
            <input
              type="text"
              required
              value={newNavLabel}
              onChange={(e) => setNewNavLabel(e.target.value)}
              placeholder="Link label (e.g. Manifesto)"
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs md:col-span-4"
            />
            <input
              type="text"
              required
              value={newNavDest}
              onChange={(e) => setNewNavDest(e.target.value)}
              placeholder="/work or https://..."
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs md:col-span-4"
            />
            <label className="flex items-center gap-2 text-xs md:col-span-2">
              <input
                type="checkbox"
                checked={newNavExt}
                onChange={(e) => setNewNavExt(e.target.checked)}
              />
              External link
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 bg-[var(--fg)] px-3 py-2 text-xs font-semibold text-[var(--bg)] md:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" /> Add Link
            </button>
          </form>

          <div className="space-y-2">
            {navItems.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-1 items-center gap-3 border border-[var(--border)] p-3 md:grid-cols-12">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) =>
                    setNavItems((prev) =>
                      prev.map((n) => (n.id === item.id ? { ...n, label: e.target.value } : n))
                    )
                  }
                  onBlur={() => updateNavItem(item, {})}
                  className="border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium md:col-span-3"
                />
                <input
                  type="text"
                  value={item.destination}
                  onChange={(e) =>
                    setNavItems((prev) =>
                      prev.map((n) => (n.id === item.id ? { ...n, destination: e.target.value } : n))
                    )
                  }
                  onBlur={() => updateNavItem(item, {})}
                  className="border border-[var(--border)] px-2.5 py-1.5 font-mono-tabular text-xs md:col-span-4"
                />
                <label className="flex items-center gap-1.5 text-xs md:col-span-2">
                  <input
                    type="checkbox"
                    checked={Boolean(item.is_external)}
                    onChange={(e) => updateNavItem(item, { is_external: e.target.checked ? 1 : 0 })}
                  />
                  External
                </label>
                <div className="flex items-center justify-end gap-1.5 md:col-span-3">
                  <button
                    type="button"
                    onClick={() => updateNavItem(item, { visible: item.visible ? 0 : 1 })}
                    className="border border-[var(--border)] px-2 py-1 text-xs"
                    title={item.visible ? 'Hide' : 'Show'}
                  >
                    {item.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-[var(--muted)]" />}
                  </button>
                  <button type="button" onClick={() => moveNav(idx, -1)} className="border border-[var(--border)] p-1">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => moveNav(idx, 1)} className="border border-[var(--border)] p-1">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNav(item.id)}
                    className="border border-[var(--border)] p-1 text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOM PAGES & SECTIONS */}
      {subTab === 'pages' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <form onSubmit={createCustomPage} className="space-y-2.5 border border-[var(--border)] p-4">
              <h3 className="font-heading text-sm font-bold">Create Custom Page</h3>
              <input
                type="text"
                required
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="Page title (e.g. Press Kit)"
                className="w-full border border-[var(--border)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newPageHeading}
                onChange={(e) => setNewPageHeading(e.target.value)}
                placeholder="Hero heading"
                className="w-full border border-[var(--border)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newPageSub}
                onChange={(e) => setNewPageSub(e.target.value)}
                placeholder="Subheading"
                className="w-full border border-[var(--border)] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 bg-[var(--fg)] py-2 text-xs font-semibold text-[var(--bg)]"
              >
                <Plus className="h-3.5 w-3.5" /> Create Page
              </button>
            </form>

            <div className="space-y-1.5">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePageId(p.id)}
                  className={`flex w-full items-center justify-between border px-3 py-2.5 text-left text-xs ${
                    activePageId === p.id
                      ? 'border-[var(--accent)] bg-[var(--surface)] font-semibold'
                      : 'border-[var(--border)]'
                  }`}
                >
                  <span>{p.title}</span>
                  <span className="font-mono-tabular text-[10px] text-[var(--muted)]">/page/{p.slug}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8">
            {activePage ? (
              <div className="space-y-5 border border-[var(--border)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                  <div>
                    <h3 className="font-heading text-base font-bold">{activePage.title}</h3>
                    <p className="font-mono-tabular text-xs text-[var(--muted)]">Route: /page/{activePage.slug}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addSectionToPage(activePage.id)}
                      className="inline-flex items-center gap-1 border border-[var(--fg)] px-3 py-1.5 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Section
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiRequest(`/api/admin/pages/${activePage.id}`, { method: 'DELETE' });
                          setActivePageId(null);
                          await loadEditorData();
                          await reloadSite();
                          showToast('Page deleted.');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to delete page.');
                        }
                      }}
                      className="border border-red-600/40 px-3 py-1.5 text-xs text-red-600"
                    >
                      Delete Page
                    </button>
                  </div>
                </div>

                {(activePage.sections || []).map((sec) => (
                  <div key={sec.id} className="space-y-3 border border-[var(--border)] bg-[var(--surface)]/30 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((pg) =>
                              pg.id === activePage.id
                                ? {
                                    ...pg,
                                    sections: (pg.sections || []).map((s) =>
                                      s.id === sec.id ? { ...s, title: e.target.value } : s
                                    ),
                                  }
                                : pg
                            )
                          )
                        }
                        className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiRequest(`/api/admin/sections/${sec.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({
                                title: sec.title,
                                sectionType: sec.section_type,
                                visible: sec.visible,
                                content: sec.content,
                              }),
                            });
                            showToast('Section saved.');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Failed to save section.');
                          }
                        }}
                        className="bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save Section
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiRequest(`/api/admin/sections/${sec.id}`, { method: 'DELETE' });
                            await loadEditorData();
                            showToast('Section removed.');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Failed to delete section.');
                          }
                        }}
                        className="border border-[var(--border)] p-1.5 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.content?.imageUrl || ''}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((pg) =>
                              pg.id === activePage.id
                                ? {
                                    ...pg,
                                    sections: (pg.sections || []).map((s) =>
                                      s.id === sec.id
                                        ? { ...s, content: { ...s.content, imageUrl: e.target.value } }
                                        : s
                                    ),
                                  }
                                : pg
                            )
                          )
                        }
                        placeholder="Optional section image URL"
                        className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                      />
                      <MediaUploadButton
                        onUploaded={(url) =>
                          setPages((prev) =>
                            prev.map((pg) =>
                              pg.id === activePage.id
                                ? {
                                    ...pg,
                                    sections: (pg.sections || []).map((s) =>
                                      s.id === sec.id ? { ...s, content: { ...s.content, imageUrl: url } } : s
                                    ),
                                  }
                                : pg
                            )
                          )
                        }
                      />
                    </div>
                    <RichTextEditor
                      value={sec.content?.body || ''}
                      onChange={(html) =>
                        setPages((prev) =>
                          prev.map((pg) =>
                            pg.id === activePage.id
                              ? {
                                  ...pg,
                                  sections: (pg.sections || []).map((s) =>
                                    s.id === sec.id ? { ...s, content: { ...s.content, body: html } } : s
                                  ),
                                }
                              : pg
                          )
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-[var(--border)] p-10 text-center text-xs text-[var(--muted)]">
                Select or create a custom page to edit its sections.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
