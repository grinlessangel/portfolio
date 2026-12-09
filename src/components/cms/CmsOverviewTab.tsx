import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Eye,
  Inbox,
  Moon,
  Palette,
  Rocket,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import type { ContactMessage, Project } from '../../types/cms';
import { MaintenanceView } from '../MaintenanceView';

export type CmsTabId =
  | 'overview'
  | 'site_editor'
  | 'projects'
  | 'art'
  | 'music'
  | 'experience'
  | 'social'
  | 'media'
  | 'messages'
  | 'settings';

interface OverviewResponse {
  stats: {
    totalProjects: number;
    publishedProjects: number;
    draftProjects: number;
    categoriesCount: number;
    artworkCount: number;
    experienceCount: number;
    educationCount: number;
    musicCount: number;
    socialPostsCount: number;
    unreadMessages: number;
    pagesCount: number;
  };
  maintenanceMode: boolean;
  recentActivity: Array<{
    id: number;
    action: string;
    entity_type: string;
    summary: string;
    created_at: string;
  }>;
}

const ACCENT_SWATCHES = [
  { name: 'Swiss Vermilion', hex: '#D9381E' },
  { name: 'Electric Cobalt', hex: '#2563EB' },
  { name: 'Acid Lime', hex: '#65A30D' },
  { name: 'Signal Amber', hex: '#D97706' },
  { name: 'Ultraviolet', hex: '#7C3AED' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Crimson', hex: '#E11D48' },
];

const AVAILABILITY_PRESETS = [
  'Available for select commissions & studio collaborations.',
  'Open for Q2/Q3 design & creative coding projects.',
  'Booked this month — accepting inquiries for next month.',
  'Limited studio hours during university semester.',
];

export const CmsOverviewTab: React.FC<{ onNavigateTab: (tab: CmsTabId) => void }> = ({
  onNavigateTab,
}) => {
  const { data, colorMode, toggleColorMode, reloadSite, showToast } = useSite();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [latestMessages, setLatestMessages] = useState<ContactMessage[]>([]);
  const [draftProjects, setDraftProjects] = useState<Project[]>([]);
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [customAccent, setCustomAccent] = useState('#D9381E');
  const [availabilityDraft, setAvailabilityDraft] = useState('');
  const [previewMaintenance, setPreviewMaintenance] = useState(false);

  const loadOverview = async () => {
    const [ov, msgs, projRes] = await Promise.all([
      apiRequest<OverviewResponse>('/api/admin/overview'),
      apiRequest<{ messages: ContactMessage[] }>('/api/admin/messages').catch(() => ({ messages: [] })),
      apiRequest<{ projects: Project[] }>('/api/admin/projects').catch(() => ({ projects: [] })),
    ]);
    setOverview(ov);
    setLatestMessages(msgs.messages.slice(0, 3));
    setDraftProjects(projRes.projects.filter((p) => p.status === 'draft'));
  };

  useEffect(() => {
    loadOverview()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (data?.settings?.theme?.accentColor) {
      setCustomAccent(data.settings.theme.accentColor);
    }
    if (data?.settings?.contact?.availabilityText !== undefined) {
      setAvailabilityDraft(data.settings.contact.availabilityText);
    }
  }, [data?.settings?.theme?.accentColor, data?.settings?.contact?.availabilityText]);

  if (loading || !overview) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45" />
          ))}
        </div>
      </div>
    );
  }

  const { stats } = overview;
  const theme = data?.settings?.theme;
  const general = data?.settings?.general;
  const contact = data?.settings?.contact;

  const toggleDefaultPolarity = async () => {
    if (!theme) return;
    setTogglingKey('polarity');
    try {
      const nextPolarity = theme.polarity === 'dark' ? 'light' : 'dark';
      const updated =
        nextPolarity === 'dark'
          ? {
              ...theme,
              polarity: 'dark',
              bgColor: '#0A0A0A',
              surfaceColor: '#141414',
              textColor: '#F4F2EC',
              mutedColor: '#A39F96',
              borderColor: '#282724',
              accentColor: theme.accentColor === '#D9381E' ? '#E6482E' : theme.accentColor,
            }
          : {
              ...theme,
              polarity: 'light',
              bgColor: '#F7F5F0',
              surfaceColor: '#EFECE4',
              textColor: '#0B0B0B',
              mutedColor: '#55524C',
              borderColor: '#D6D2C7',
              accentColor: theme.accentColor === '#E6482E' ? '#D9381E' : theme.accentColor,
            };

      await apiRequest('/api/admin/settings/theme', {
        method: 'PUT',
        body: JSON.stringify(updated),
      });
      await reloadSite();
      await loadOverview();
      showToast(`Default site canvas switched to ${nextPolarity} mode.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to switch site polarity.');
    } finally {
      setTogglingKey(null);
    }
  };

  const toggleMaintenance = async () => {
    if (!general) return;
    setTogglingKey('maintenance');
    try {
      const nextMode = !general.maintenanceMode;
      await apiRequest('/api/admin/settings/general', {
        method: 'PUT',
        body: JSON.stringify({ ...general, maintenanceMode: nextMode }),
      });
      await reloadSite();
      await loadOverview();
      showToast(nextMode ? 'Maintenance mode enabled.' : 'Public portfolio is live.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update maintenance mode.');
    } finally {
      setTogglingKey(null);
    }
  };

  const toggleAnimations = async () => {
    if (!theme) return;
    setTogglingKey('animations');
    try {
      const nextAnim = !theme.animationsEnabled;
      await apiRequest('/api/admin/settings/theme', {
        method: 'PUT',
        body: JSON.stringify({ ...theme, animationsEnabled: nextAnim }),
      });
      await reloadSite();
      showToast(nextAnim ? 'Editorial animations enabled.' : 'Motion animations disabled.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to toggle animations.');
    } finally {
      setTogglingKey(null);
    }
  };

  const updateAccentColor = async (hex: string, label?: string) => {
    if (!theme) return;
    setTogglingKey('accent');
    try {
      await apiRequest('/api/admin/settings/theme', {
        method: 'PUT',
        body: JSON.stringify({ ...theme, accentColor: hex }),
      });
      setCustomAccent(hex);
      await reloadSite();
      await loadOverview();
      showToast(`Accent color updated${label ? ` to ${label}` : ''}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update accent color.');
    } finally {
      setTogglingKey(null);
    }
  };

  const saveAvailability = async () => {
    if (!contact) return;
    setTogglingKey('availability');
    try {
      await apiRequest('/api/admin/settings/contact', {
        method: 'PUT',
        body: JSON.stringify({ ...contact, availabilityText: availabilityDraft }),
      });
      await reloadSite();
      await loadOverview();
      showToast('Client availability status updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update availability.');
    } finally {
      setTogglingKey(null);
    }
  };

  const publishDraftProject = async (project: Project) => {
    setTogglingKey(`draft-${project.id}`);
    try {
      await apiRequest(`/api/admin/projects/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: project.title,
          slug: project.slug,
          summary: project.summary,
          descriptionHtml: project.descriptionHtml,
          thumbnailUrl: project.thumbnailUrl,
          videoUrl: project.videoUrl,
          tools: project.tools,
          projectDate: project.projectDate,
          externalUrl: project.externalUrl,
          repoUrl: project.repoUrl,
          client: project.client,
          role: project.role,
          status: 'published',
          featured: project.featured,
          categoryIds: project.categories.map((c) => c.id),
          media: project.media.map((m) => ({
            mediaType: m.media_type,
            url: m.url,
            caption: m.caption,
          })),
        }),
      });
      await reloadSite();
      await loadOverview();
      showToast(`Published "${project.title}" to the live portfolio.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish project.');
    } finally {
      setTogglingKey(null);
    }
  };

  const cards = [
    {
      label: 'Projects',
      value: stats.totalProjects,
      sub: `${stats.publishedProjects} published · ${stats.draftProjects} draft`,
      tab: 'projects' as CmsTabId,
    },
    {
      label: 'Artwork Archive',
      value: stats.artworkCount,
      sub: 'Traditional & digital studies',
      tab: 'art' as CmsTabId,
    },
    {
      label: 'Music & SoundCloud',
      value: stats.musicCount,
      sub: 'Releases & embedded widgets',
      tab: 'music' as CmsTabId,
    },
    {
      label: 'Experience & Edu',
      value: stats.experienceCount + stats.educationCount,
      sub: `${stats.experienceCount} roles · ${stats.educationCount} academic`,
      tab: 'experience' as CmsTabId,
    },
    {
      label: 'Social Dispatches',
      value: stats.socialPostsCount,
      sub: 'Instagram, TikTok & Facebook',
      tab: 'social' as CmsTabId,
    },
    {
      label: 'Contact Inbox',
      value: stats.unreadMessages,
      sub: stats.unreadMessages > 0 ? 'Unread inquiries awaiting reply' : 'All inquiries triaged',
      tab: 'messages' as CmsTabId,
    },
  ];

  const totalCatalog = Math.max(
    1,
    stats.publishedProjects + stats.draftProjects + stats.artworkCount + stats.musicCount + stats.socialPostsCount
  );

  const filteredActivity =
    activityFilter === 'all'
      ? overview.recentActivity
      : overview.recentActivity.filter((a) => a.entity_type === activityFilter);

  return (
    <div className="space-y-8">
      {/* Studio Publication & Quick Controls Banner */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]/50 p-6 backdrop-blur-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <div className="font-mono-tabular text-xs text-[var(--accent)]">Studio Command Center</div>
            <h2 className="mt-1 font-heading text-xl font-bold tracking-tight sm:text-2xl">
              {overview.maintenanceMode ? 'Maintenance Screen Active' : 'Public Portfolio Live'}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Control site polarity, live accent color, maintenance mode, motion settings, and draft releases.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
            >
              Open Live Tab <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setPreviewMaintenance(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
            >
              <Eye className="h-3.5 w-3.5" /> Preview Maintenance
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="rounded-full bg-[var(--fg)] px-4 py-2 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90"
            >
              Theme & Logo Studio
            </button>
          </div>
        </div>

        {/* 1-Click Live System Controls */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={toggleColorMode}
            className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left transition-colors hover:border-[var(--fg)]"
          >
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Preview Mode</div>
              <div className="font-mono-tabular text-[11px] text-[var(--muted)]">
                {colorMode === 'dark' ? 'Dark Obsidian' : 'Light Swiss Paper'}
              </div>
            </div>
            {colorMode === 'dark' ? (
              <Moon className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--accent)]" />
            )}
          </button>

          <button
            type="button"
            disabled={togglingKey === 'polarity'}
            onClick={toggleDefaultPolarity}
            className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left transition-colors hover:border-[var(--fg)] disabled:opacity-50"
          >
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Site Default Polarity</div>
              <div className="font-mono-tabular text-[11px] text-[var(--muted)]">
                {theme?.polarity === 'dark' ? 'Dark First' : 'Light First'}
              </div>
            </div>
            <Zap className="h-4 w-4 text-[var(--accent)]" />
          </button>

          <button
            type="button"
            disabled={togglingKey === 'maintenance'}
            onClick={toggleMaintenance}
            className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left transition-colors hover:border-[var(--fg)] disabled:opacity-50"
          >
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Availability</div>
              <div className="font-mono-tabular text-[11px] text-[var(--muted)]">
                {overview.maintenanceMode ? 'Offline Maintenance' : 'Publicly Accessible'}
              </div>
            </div>
            <span className="font-mono-tabular text-[11px] font-semibold text-[var(--accent)]">
              {overview.maintenanceMode ? 'OFF' : 'LIVE'}
            </span>
          </button>

          <button
            type="button"
            disabled={togglingKey === 'animations'}
            onClick={toggleAnimations}
            className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left transition-colors hover:border-[var(--fg)] disabled:opacity-50"
          >
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Editorial Motion</div>
              <div className="font-mono-tabular text-[11px] text-[var(--muted)]">
                {theme?.animationsEnabled ? 'Enabled' : 'Reduced / Static'}
              </div>
            </div>
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          </button>
        </div>

        {/* 1-Click Live Accent Color Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]">
              <Palette className="h-3.5 w-3.5 text-[var(--accent)]" /> Live Accent Color
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const isActive = theme?.accentColor?.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    disabled={togglingKey === 'accent'}
                    onClick={() => updateAccentColor(swatch.hex, swatch.name)}
                    title={`${swatch.name} (${swatch.hex})`}
                    aria-label={`Set accent color to ${swatch.name}`}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                      isActive ? 'border-[var(--fg)] ring-2 ring-[var(--fg)]/30' : 'border-black/15'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {isActive && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="color"
              value={customAccent}
              onChange={(e) => setCustomAccent(e.target.value)}
              aria-label="Custom accent color picker"
              className="h-8 w-10 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0.5"
            />
            <span className="font-mono-tabular text-xs text-[var(--muted)]">{customAccent.toUpperCase()}</span>
            <button
              type="button"
              disabled={togglingKey === 'accent'}
              onClick={() => updateAccentColor(customAccent)}
              className="rounded-full bg-[var(--fg)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigateTab(c.tab)}
            className="group rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--fg)]"
          >
            <div className="font-mono-tabular text-xs text-[var(--muted)]">{c.label}</div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold">{c.value}</div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--muted)]">
              <span>{c.sub}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--accent)] transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        ))}
      </div>

      {/* Catalog Composition Bar (Real Database Proportions) */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-bold">Archive Distribution</h3>
          <span className="font-mono-tabular text-xs text-[var(--muted)]">
            {totalCatalog} published & draft items across {stats.categoriesCount} disciplines
          </span>
        </div>
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
          <div
            style={{ width: `${(stats.publishedProjects / totalCatalog) * 100}%`, backgroundColor: 'var(--accent)' }}
            title={`Published Projects: ${stats.publishedProjects}`}
          />
          <div
            style={{ width: `${(stats.artworkCount / totalCatalog) * 100}%`, backgroundColor: 'var(--fg)' }}
            title={`Artworks: ${stats.artworkCount}`}
          />
          <div
            style={{ width: `${(stats.musicCount / totalCatalog) * 100}%`, backgroundColor: 'var(--muted)' }}
            title={`Music Releases: ${stats.musicCount}`}
          />
          <div
            style={{ width: `${(stats.socialPostsCount / totalCatalog) * 100}%`, opacity: 0.45, backgroundColor: 'var(--fg)' }}
            title={`Social Posts: ${stats.socialPostsCount}`}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 font-mono-tabular text-[11px] text-[var(--muted)]">
          <span>Projects ({stats.publishedProjects} live / {stats.draftProjects} draft)</span>
          <span>·</span>
          <span>Artwork ({stats.artworkCount})</span>
          <span>·</span>
          <span>Music ({stats.musicCount})</span>
          <span>·</span>
          <span>Social ({stats.socialPostsCount})</span>
          <span>·</span>
          <span>Custom Pages ({stats.pagesCount})</span>
        </div>
      </div>

      {/* Client Availability Quick Editor & Drafts Radar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 lg:col-span-6">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-heading text-base font-bold">Client Availability Status</h3>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Displayed on the Contact page and Maintenance notice.
            </p>
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={availabilityDraft}
                onChange={(e) => setAvailabilityDraft(e.target.value)}
                placeholder="e.g., Available for Q2/Q3 commissions"
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--fg)]"
              />
              <button
                type="button"
                disabled={togglingKey === 'availability'}
                onClick={saveAvailability}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                Update Status
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABILITY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAvailabilityDraft(preset)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/40 px-2.5 py-1 text-left text-[11px] text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="font-heading text-base font-bold">Drafts Radar ({draftProjects.length})</h3>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Unpublished projects ready for final review or launch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('projects')}
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Manage All
            </button>
          </div>

          {draftProjects.length === 0 ? (
            <p className="py-6 text-xs text-[var(--muted)]">
              All projects are currently published live.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[var(--border)]">
              {draftProjects.slice(0, 4).map((proj) => (
                <div key={proj.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[var(--fg)]">{proj.title}</div>
                    <div className="font-mono-tabular text-[11px] text-[var(--muted)]">
                      {proj.projectDate || 'No date'} · {proj.role || 'Multidisciplinary'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingKey === `draft-${proj.id}`}
                    onClick={() => publishDraftProject(proj)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--fg)] px-3 py-1.5 text-[11px] font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Rocket className="h-3 w-3" /> Publish Live
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shortcuts, Inbox Preview & Activity Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Shortcuts + Inbox Preview */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <h3 className="border-b border-[var(--border)] pb-3 font-heading text-base font-bold">
              Quick Workflows
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-2">
              {[
                { label: 'Edit Homepage & Navigation', tab: 'site_editor' as CmsTabId },
                { label: 'Add or Reorder Projects', tab: 'projects' as CmsTabId },
                { label: 'Embed SoundCloud Tracks', tab: 'music' as CmsTabId },
                { label: 'Manage Uploaded Media', tab: 'media' as CmsTabId },
                { label: 'Publish Artwork / Sketch', tab: 'art' as CmsTabId },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => onNavigateTab(q.tab)}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium transition-colors hover:border-[var(--fg)] hover:bg-[var(--surface)]/50"
                >
                  <span>{q.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="flex items-center gap-2 font-heading text-base font-bold">
                <Inbox className="h-4 w-4 text-[var(--accent)]" />
                Latest Inquiries
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('messages')}
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Open Inbox
              </button>
            </div>
            {latestMessages.length === 0 ? (
              <p className="py-6 text-xs text-[var(--muted)]">No messages received yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border)]">
                {latestMessages.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigateTab('messages')}
                    className="block w-full py-3 text-left transition-opacity hover:opacity-80"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--fg)]">{m.name}</span>
                      <span className="font-mono-tabular text-[11px] uppercase text-[var(--accent)]">
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[var(--muted)]">
                      {m.subject || m.message}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Filterable Activity Log */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h3 className="font-heading text-base font-bold">Recent Studio Activity</h3>
            <div className="flex flex-wrap gap-1">
              {['all', 'project', 'settings', 'social', 'media'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActivityFilter(f)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                    activityFilter === f
                      ? 'bg-[var(--fg)] text-[var(--bg)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 divide-y divide-[var(--border)]">
            {filteredActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted)]">No matching activity logged yet.</p>
            ) : (
              filteredActivity.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-4 py-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono-tabular text-[11px] uppercase text-[var(--accent)]">
                      {log.entity_type}
                    </span>
                    <span className="mx-2 text-[var(--muted)]">·</span>
                    <span className="text-[var(--fg)]">{log.summary}</span>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--muted)]">
                    {log.created_at.slice(0, 16)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {previewMaintenance && (
        <div className="fixed inset-0 z-[80] overflow-y-auto">
          <MaintenanceView onClosePreview={() => setPreviewMaintenance(false)} />
        </div>
      )}
    </div>
  );
};
