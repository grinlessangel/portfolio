import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  FolderKanban,
  FolderOpen,
  Image,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  Music,
  Palette,
  Search,
  Settings,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import { CmsArtTab, CmsExperienceTab, CmsMusicTab } from './CmsArchiveTabs';
import { CmsMediaTab } from './CmsMediaTab';
import { CmsOverviewTab, type CmsTabId } from './CmsOverviewTab';
import { CmsProjectsTab } from './CmsProjectsTab';
import { CmsMessagesTab, CmsSettingsTab } from './CmsSettingsInboxTab';
import { CmsSocialTab } from './CmsSocialTab';
import { CmsSiteEditorTab } from './CmsSiteEditorTab';

interface NavGroup {
  group: string;
  items: Array<{ id: CmsTabId; label: string; keywords: string; icon: React.FC<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Workspace',
    items: [
      { id: 'overview', label: 'Command Center', keywords: 'dashboard stats overview quick controls', icon: LayoutDashboard },
      { id: 'site_editor', label: 'Site & Nav Editor', keywords: 'home about navigation custom pages sections', icon: Palette },
      { id: 'media', label: 'Media Library', keywords: 'uploads images audio video assets copy url', icon: FolderOpen },
    ],
  },
  {
    group: 'Creative Archives',
    items: [
      { id: 'projects', label: 'Projects & Categories', keywords: 'work case studies portfolio disciplines', icon: FolderKanban },
      { id: 'art', label: 'Art Archive', keywords: 'sketchbook drawings illustrations gallery', icon: Image },
      { id: 'music', label: 'Music & SoundCloud', keywords: 'audio tracks releases soundcloud player widget', icon: Music },
      { id: 'experience', label: 'Experience & Edu', keywords: 'resume cv collaborations work education', icon: Briefcase },
    ],
  },
  {
    group: 'Channels & System',
    items: [
      { id: 'social', label: 'Social Manager', keywords: 'instagram tiktok facebook feed embeds', icon: Share2 },
      { id: 'messages', label: 'Contact Inbox', keywords: 'inquiries email messages leads', icon: Inbox },
      { id: 'settings', label: 'Theme & Settings', keywords: 'logo colors dark mode css password backup', icon: Settings },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

export const AdminDashboardModal: React.FC = () => {
  const { cmsOpen, setCmsOpen, data, reloadSite, showToast, colorMode, toggleColorMode } = useSite();
  const [activeTab, setActiveTab] = useState<CmsTabId>('overview');
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (!cmsOpen || !data?.isAdminAuthenticated) return;
    apiRequest<{ stats?: { unreadMessages?: number } }>('/api/admin/overview')
      .then((res) => setUnreadCount(res.stats?.unreadMessages || 0))
      .catch(() => {});
  }, [cmsOpen, activeTab, data?.isAdminAuthenticated]);

  useEffect(() => {
    if (!cmsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((v) => !v);
        setQuickQuery('');
      } else if (e.key === 'Escape' && quickJumpOpen) {
        setQuickJumpOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmsOpen, quickJumpOpen]);

  if (!cmsOpen || !data?.isAdminAuthenticated) return null;

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setCmsOpen(false);
    await reloadSite();
    showToast('Signed out of Studio CMS.');
  };

  const activeLabel = FLAT_NAV.find((n) => n.id === activeTab)?.label || 'Command Center';
  const filteredCommands = FLAT_NAV.filter((item) => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return true;
    return item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--fg)]"
      role="dialog"
      aria-modal="true"
      aria-label="Saran K Studio CMS"
    >
      {/* Top Workspace Header */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="font-logo shrink-0 text-base tracking-tight">SARAN K</span>
          <span className="text-[var(--muted)]">/</span>
          <span className="truncate font-mono-tabular text-xs font-semibold text-[var(--accent)]">
            {activeLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQuickQuery('');
              setQuickJumpOpen(true);
            }}
            className="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/65 px-3.5 py-1.5 text-xs text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)] sm:inline-flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Quick Jump</span>
            <kbd className="font-mono-tabular text-[10px] opacity-75">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={toggleColorMode}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/70 text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
            aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {colorMode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setCmsOpen(false)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--fg)] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--bg)] transition-opacity hover:opacity-90"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">View Public Site</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--muted)] transition-colors hover:border-red-600 hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Selector */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 lg:hidden">
        {FLAT_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                active
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
              {item.id === 'messages' && unreadCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-bold text-[var(--accent)]">
                  ({unreadCount})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-68 shrink-0 flex-col justify-between overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)]/35 p-4 lg:flex">
          <div className="space-y-6">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.group}>
                <div className="mb-2 px-3 font-mono-tabular text-[11px] text-[var(--muted)]">
                  {grp.group}
                </div>
                <nav className="space-y-1">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[var(--fg)] text-[var(--bg)] shadow-xs'
                            : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'messages' && unreadCount > 0 && (
                          <span
                            className={`font-mono-tabular text-[11px] ${
                              active ? 'text-[var(--accent)]' : 'text-[var(--accent)]'
                            }`}
                          >
                            {unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="font-mono-tabular text-[11px] text-[var(--muted)]">Studio Edition</div>
            <div className="mt-1 text-xs font-semibold text-[var(--fg)]">Saran K Private CMS</div>
          </div>
        </aside>

        {/* Scrollable Content Viewport */}
        <div className="flex-1 overflow-y-auto bg-[var(--surface)]/15 p-4 sm:p-8">
          <div className="mx-auto max-w-5xl">
            {activeTab === 'overview' && <CmsOverviewTab onNavigateTab={setActiveTab} />}
            {activeTab === 'site_editor' && <CmsSiteEditorTab />}
            {activeTab === 'media' && <CmsMediaTab />}
            {activeTab === 'projects' && <CmsProjectsTab />}
            {activeTab === 'art' && <CmsArtTab />}
            {activeTab === 'music' && <CmsMusicTab />}
            {activeTab === 'experience' && <CmsExperienceTab />}
            {activeTab === 'social' && <CmsSocialTab />}
            {activeTab === 'messages' && <CmsMessagesTab />}
            {activeTab === 'settings' && <CmsSettingsTab />}
          </div>
        </div>
      </div>

      {/* Quick Jump Command Palette (Cmd+K) */}
      {quickJumpOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-start justify-center bg-black/65 p-4 pt-20 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickJumpOpen(false);
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--muted)]" />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to workspace section (e.g. SoundCloud, Media, Theme)..."
                className="flex-1 bg-transparent text-sm text-[var(--fg)] outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickJumpOpen(false)}
                className="rounded-full p-1 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto p-2">
              {filteredCommands.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setQuickJumpOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface)]"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--muted)]">Open</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  toggleColorMode();
                  setQuickJumpOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface)]"
              >
                <span className="flex items-center gap-3">
                  {colorMode === 'dark' ? (
                    <Sun className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--accent)]" />
                  )}
                  <span>Switch Preview to {colorMode === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--muted)]">Toggle</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
