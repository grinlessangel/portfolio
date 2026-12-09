import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Edit3, Eye, EyeOff, Plus, Save, Search, Star, Trash2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import type { Project, ProjectCategory, ProjectMediaItem } from '../../types/cms';
import { MediaUploadButton } from './MediaUploadButton';
import { RichTextEditor } from './RichTextEditor';

interface ProjectFormState {
  id?: number;
  title: string;
  slug: string;
  summary: string;
  descriptionHtml: string;
  thumbnailUrl: string;
  videoUrl: string;
  toolsText: string;
  projectDate: string;
  externalUrl: string;
  repoUrl: string;
  client: string;
  role: string;
  status: 'published' | 'draft';
  featured: boolean;
  categoryIds: number[];
  media: ProjectMediaItem[];
}

const emptyForm = (): ProjectFormState => ({
  title: '',
  slug: '',
  summary: '',
  descriptionHtml: '<p></p>',
  thumbnailUrl: '',
  videoUrl: '',
  toolsText: '',
  projectDate: new Date().toISOString().slice(0, 7),
  externalUrl: '',
  repoUrl: '',
  client: '',
  role: '',
  status: 'published',
  featured: false,
  categoryIds: [],
  media: [],
});

export const CmsProjectsTab: React.FC = () => {
  const { reloadSite, showToast } = useSite();
  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [form, setForm] = useState<ProjectFormState | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'featured'>('all');
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    const [pRes, cRes] = await Promise.all([
      apiRequest<{ projects: Project[] }>('/api/admin/projects'),
      apiRequest<{ categories: ProjectCategory[] }>('/api/admin/categories'),
    ]);
    setProjects(pRes.projects);
    setCategories(cRes.categories);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const openEdit = (p: Project) => {
    setForm({
      id: p.id,
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      descriptionHtml: p.descriptionHtml,
      thumbnailUrl: p.thumbnailUrl,
      videoUrl: p.videoUrl,
      toolsText: p.tools.join(', '),
      projectDate: p.projectDate,
      externalUrl: p.externalUrl,
      repoUrl: p.repoUrl,
      client: p.client,
      role: p.role,
      status: p.status,
      featured: p.featured,
      categoryIds: p.categories.map((c) => c.id),
      media: p.media.map((m) => ({ ...m })),
    });
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        slug: form.slug,
        summary: form.summary,
        descriptionHtml: form.descriptionHtml,
        thumbnailUrl: form.thumbnailUrl,
        videoUrl: form.videoUrl,
        tools: form.toolsText.split(',').map((s) => s.trim()).filter(Boolean),
        projectDate: form.projectDate,
        externalUrl: form.externalUrl,
        repoUrl: form.repoUrl,
        client: form.client,
        role: form.role,
        status: form.status,
        featured: form.featured,
        categoryIds: form.categoryIds,
        media: form.media.map((m) => ({
          mediaType: m.media_type,
          url: m.url,
          caption: m.caption,
        })),
      };

      if (form.id) {
        await apiRequest(`/api/admin/projects/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Project updated.');
      } else {
        await apiRequest('/api/admin/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Project created.');
      }
      setForm(null);
      await loadAll();
      await reloadSite();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error saving project');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim(), description: newCategoryDesc.trim() }),
      });
      setNewCategoryName('');
      setNewCategoryDesc('');
      await loadAll();
      await reloadSite();
      showToast('Project category created.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create category');
    }
  };

  const moveProject = async (idx: number, dir: -1 | 1) => {
    if (statusFilter !== 'all' || searchQuery.trim()) {
      showToast('Clear filters before reordering projects.');
      return;
    }
    const next = [...projects];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setProjects(next);
    try {
      await apiRequest('/api/admin/projects/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((p) => p.id) }),
      });
      await reloadSite();
    } catch (err) {
      await loadAll().catch(() => {});
      showToast(err instanceof Error ? err.message : 'Failed to reorder projects.');
    }
  };

  const quickToggleProject = async (p: Project, patch: Partial<Pick<Project, 'featured' | 'status'>>) => {
    try {
      const payload = {
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        descriptionHtml: p.descriptionHtml,
        thumbnailUrl: p.thumbnailUrl,
        videoUrl: p.videoUrl,
        tools: p.tools,
        projectDate: p.projectDate,
        externalUrl: p.externalUrl,
        repoUrl: p.repoUrl,
        client: p.client,
        role: p.role,
        status: patch.status ?? p.status,
        featured: patch.featured ?? p.featured,
        categoryIds: p.categories.map((c) => c.id),
        media: p.media.map((m) => ({
          mediaType: m.media_type,
          url: m.url,
          caption: m.caption,
        })),
      };
      await apiRequest(`/api/admin/projects/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await loadAll();
      await reloadSite();
      showToast(`Updated "${p.title}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update project.');
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'published' && p.status === 'published') ||
      (statusFilter === 'draft' && p.status !== 'published') ||
      (statusFilter === 'featured' && p.featured);
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.categories.some((c) => c.name.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-5">
        <div>
          <h3 className="font-heading text-lg font-bold">Projects & Work Archive ({projects.length})</h3>
          <p className="text-xs text-[var(--muted)]">
            Create, edit, quick-publish, duplicate, reorder, and assign projects across disciplines.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm(emptyForm())}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> New Project
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${projects.length})` },
              { id: 'published', label: `Published (${projects.filter((p) => p.status === 'published').length})` },
              { id: 'draft', label: `Drafts (${projects.filter((p) => p.status !== 'published').length})` },
              { id: 'featured', label: `Featured (${projects.filter((p) => p.featured).length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter projects..."
            className="w-full rounded-full border border-[var(--border)] bg-[var(--bg)] py-2 pr-4 pl-9 text-xs text-[var(--fg)] outline-none focus:border-[var(--fg)]"
          />
        </div>
      </div>

      {/* Editor Modal / Inline Form */}
      {form && (
        <form onSubmit={handleSaveProject} className="space-y-5 rounded-2xl border border-[var(--fg)] bg-[var(--surface)]/45 p-5">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h4 className="font-heading text-base font-bold">
              {form.id ? `Editing: ${form.title}` : 'Create New Project'}
            </h4>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="text-xs font-medium text-[var(--muted)] hover:text-[var(--fg)]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Slug (auto if blank)</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono-tabular text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Project Date</label>
              <input
                type="text"
                value={form.projectDate}
                onChange={(e) => setForm({ ...form, projectDate: e.target.value })}
                placeholder="2026-03"
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Short Summary</label>
            <textarea
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Rich-Text Case Study Description
            </label>
            <RichTextEditor
              value={form.descriptionHtml}
              onChange={(html) => setForm({ ...form, descriptionHtml: html })}
            />
          </div>

          {/* Categories Multi-Select */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-[var(--muted)]">
              Assign Categories (multi-select)
            </label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = form.categoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        categoryIds: selected
                          ? form.categoryIds.filter((id) => id !== cat.id)
                          : [...form.categoryIds, cat.id],
                      })
                    }
                    className={`border px-3 py-1.5 text-xs font-medium ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Thumbnail Image</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={form.thumbnailUrl}
                  onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
                  placeholder="/uploads/... or /src/assets/..."
                  className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
                <MediaUploadButton
                  label="Upload Image"
                  accept="image/*"
                  onUploaded={(url) => setForm({ ...form, thumbnailUrl: url })}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Video Upload or YouTube/Vimeo URL</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={form.videoUrl}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://youtube.com/... or /uploads/..."
                  className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
                <MediaUploadButton
                  label="Upload Video"
                  accept="video/mp4,video/webm"
                  onUploaded={(url) => setForm({ ...form, videoUrl: url })}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Tools (comma separated)</label>
              <input
                type="text"
                value={form.toolsText}
                onChange={(e) => setForm({ ...form, toolsText: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Role</label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Client / Context</label>
              <input
                type="text"
                value={form.client}
                onChange={(e) => setForm({ ...form, client: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">External URL</label>
              <input
                type="text"
                value={form.externalUrl}
                onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Gallery Media Builder */}
          <div className="border border-[var(--border)] bg-[var(--bg)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold">Project Gallery Media ({form.media.length})</span>
              <div className="flex items-center gap-2">
                <MediaUploadButton
                  label="Add Gallery Image/Video"
                  accept="image/*,video/mp4,video/webm"
                  onUploaded={(url) =>
                    setForm({
                      ...form,
                      media: [
                        ...form.media,
                        { media_type: url.endsWith('.mp4') || url.endsWith('.webm') ? 'video' : 'image', url, caption: '' },
                      ],
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              {form.media.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 border border-[var(--border)] p-2 sm:grid-cols-12">
                  <select
                    value={m.media_type}
                    onChange={(e) => {
                      const next = [...form.media];
                      next[idx] = { ...m, media_type: e.target.value as 'image' | 'video' };
                      setForm({ ...form, media: next });
                    }}
                    className="border border-[var(--border)] px-2 py-1 text-xs sm:col-span-2"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                  <input
                    type="text"
                    value={m.url}
                    onChange={(e) => {
                      const next = [...form.media];
                      next[idx] = { ...m, url: e.target.value };
                      setForm({ ...form, media: next });
                    }}
                    className="border border-[var(--border)] px-2 py-1 text-xs sm:col-span-5"
                  />
                  <input
                    type="text"
                    value={m.caption}
                    placeholder="Caption"
                    onChange={(e) => {
                      const next = [...form.media];
                      next[idx] = { ...m, caption: e.target.value };
                      setForm({ ...form, media: next });
                    }}
                    className="border border-[var(--border)] px-2 py-1 text-xs sm:col-span-4"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, media: form.media.filter((_, i) => i !== idx) })}
                    className="flex items-center justify-center border border-[var(--border)] text-red-600 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-medium">
                <span>Status:</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as 'published' | 'draft' })}
                  className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Feature on Homepage
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      {/* Projects Table */}
      <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
        {filteredProjects.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--muted)]">
            No projects match your current filter.
          </div>
        ) : (
          filteredProjects.map((p) => {
            const realIdx = projects.findIndex((x) => x.id === p.id);
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-[var(--surface)]/25">
                <div className="flex items-center gap-4">
                  {p.thumbnailUrl ? (
                    <img src={p.thumbnailUrl} alt={p.title} className="h-14 w-20 rounded-xl border border-[var(--border)] object-cover" />
                  ) : (
                    <div className="h-14 w-20 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-sm font-bold">{p.title}</span>
                      {p.featured && <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-xs text-[var(--muted)]">
                      {p.status.toUpperCase()} · {p.projectDate} · {p.categories.map((c) => c.name).join(', ') || 'Uncategorized'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => quickToggleProject(p, { featured: !p.featured })}
                    className={`rounded-full border p-1.5 transition-colors ${
                      p.featured
                        ? 'border-[var(--accent)] text-[var(--accent)]'
                        : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)]'
                    }`}
                    title={p.featured ? 'Remove from Home Featured' : 'Feature on Home'}
                  >
                    <Star className={`h-3.5 w-3.5 ${p.featured ? 'fill-[var(--accent)]' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      quickToggleProject(p, { status: p.status === 'published' ? 'draft' : 'published' })
                    }
                    className="rounded-full border border-[var(--border)] p-1.5 text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]"
                    title={p.status === 'published' ? 'Unpublish to Draft' : 'Publish Live'}
                  >
                    {p.status === 'published' ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={() => moveProject(realIdx, -1)} className="rounded-full border border-[var(--border)] p-1.5" title="Move up">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => moveProject(realIdx, 1)} className="rounded-full border border-[var(--border)] p-1.5" title="Move down">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--fg)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/api/admin/projects/${p.id}/duplicate`, { method: 'POST' });
                        await loadAll();
                        await reloadSite();
                        showToast('Project duplicated as draft.');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Failed to duplicate project.');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--fg)]"
                  >
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/api/admin/projects/${p.id}`, { method: 'DELETE' });
                        await loadAll();
                        await reloadSite();
                        showToast('Project deleted.');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Failed to delete project.');
                      }
                    }}
                    className="rounded-full border border-[var(--border)] p-1.5 text-red-600 hover:border-red-600"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Category Manager */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <h3 className="font-heading text-base font-bold">Project Categories ({categories.length})</h3>
        <form onSubmit={handleCreateCategory} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            required
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="New category name (e.g. Sound Installations)"
            className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={newCategoryDesc}
            onChange={(e) => setNewCategoryDesc(e.target.value)}
            placeholder="Short description (optional)"
            className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
          />
          <button type="submit" className="bg-[var(--fg)] px-4 py-2 text-xs font-semibold text-[var(--bg)]">
            Create Category
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between border border-[var(--border)] px-3 py-2 text-xs">
              <div>
                <div className="font-semibold">{c.name}</div>
                <div className="font-mono-tabular text-[10px] text-[var(--muted)]">
                  /{c.slug} · {c.project_count || 0} projects
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                    await loadAll();
                    await reloadSite();
                    showToast(`Removed category "${c.name}".`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to remove category.');
                  }
                }}
                className="p-1 text-red-600 hover:opacity-75"
                title="Delete category"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
