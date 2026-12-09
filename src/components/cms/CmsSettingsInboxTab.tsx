import React, { useEffect, useState } from 'react';
import { Check, CheckCheck, Download, Eye, KeyRound, Mail, Plus, Reply, Save, Search, Trash2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import type {
  ContactMessage,
  ContactSettings,
  FooterSettings,
  GeneralSettings,
  LogoSettings,
  ThemeSettings,
} from '../../types/cms';
import { MaintenanceView } from '../MaintenanceView';
import { MediaUploadButton } from './MediaUploadButton';

export const CmsMessagesTab: React.FC = () => {
  const { showToast } = useSite();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'read' | 'archived'>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await apiRequest<{ messages: ContactMessage[] }>('/api/admin/messages');
    setMessages(res.messages);
    setLoading(false);
  };

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, []);

  const updateStatus = async (id: number, status: 'new' | 'read' | 'archived') => {
    try {
      await apiRequest(`/api/admin/messages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await load();
      showToast(`Message marked as ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update message status.');
    }
  };

  const markAllRead = async () => {
    const unread = messages.filter((m) => m.status === 'new');
    if (unread.length === 0) return;
    try {
      await Promise.all(
        unread.map((m) =>
          apiRequest(`/api/admin/messages/${m.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'read' }),
          })
        )
      );
      await load();
      showToast(`Marked ${unread.length} inquiries as read.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to mark messages as read.');
    }
  };

  if (loading) return <div className="py-10 font-mono-tabular text-xs text-[var(--muted)]">LOADING INBOX...</div>;

  const filtered = messages.filter((m) => {
    const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q) ||
      m.message.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const unreadCount = messages.filter((m) => m.status === 'new').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-5">
        <div>
          <h3 className="font-heading text-lg font-bold">Contact Inbox ({messages.length})</h3>
          <p className="text-xs text-[var(--muted)]">
            {unreadCount} unread · Triage client inquiries, commissions, and collaborations.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fg)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold hover:bg-[var(--fg)] hover:text-[var(--bg)]"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </button>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${messages.length})` },
              { id: 'new', label: `New (${unreadCount})` },
              { id: 'read', label: `Read (${messages.filter((m) => m.status === 'read').length})` },
              { id: 'archived', label: `Archived (${messages.filter((m) => m.status === 'archived').length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === f.id
                  ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sender, subject, message..."
            className="w-full rounded-full border border-[var(--border)] bg-[var(--bg)] py-2 pr-4 pl-9 text-xs text-[var(--fg)] outline-none focus:border-[var(--fg)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-10 text-center text-xs text-[var(--muted)]">
          No messages match the current view.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          {filtered.map((m) => (
            <div key={m.id} className="space-y-2.5 p-5 transition-colors hover:bg-[var(--surface)]/25">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Mail className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="font-bold">{m.name}</span>
                  <span className="font-mono-tabular text-[var(--muted)]">({m.email})</span>
                  <span className="text-[var(--muted)]">· {m.inquiry_type}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || m.inquiry_type}`)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/60 px-3 py-1 text-xs font-medium text-[var(--fg)] hover:border-[var(--fg)]"
                  >
                    <Reply className="h-3 w-3" /> Reply
                  </a>
                  <span className="font-mono-tabular text-[11px] uppercase text-[var(--accent)]">
                    {m.status}
                  </span>
                  <select
                    value={m.status}
                    onChange={(e) => updateStatus(m.id, e.target.value as ContactMessage['status'])}
                    className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs"
                  >
                    <option value="new">New</option>
                    <option value="read">Read</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/api/admin/messages/${m.id}`, { method: 'DELETE' });
                        await load();
                        showToast('Message deleted.');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Failed to delete message.');
                      }
                    }}
                    className="rounded-full border border-[var(--border)] p-1.5 text-red-600 hover:border-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {m.subject && <div className="text-xs font-semibold">{m.subject}</div>}
              <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--fg)]/90">{m.message}</p>
              <div className="font-mono-tabular text-[11px] text-[var(--muted)]">{m.created_at}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CmsSettingsTab: React.FC = () => {
  const { data, reloadSite, showToast } = useSite();
  const [section, setSection] = useState<'logo' | 'theme' | 'general' | 'contact' | 'security'>('logo');

  const [general, setGeneral] = useState<GeneralSettings | null>(null);
  const [logo, setLogo] = useState<LogoSettings | null>(null);
  const [theme, setTheme] = useState<ThemeSettings | null>(null);
  const [contact, setContact] = useState<ContactSettings | null>(null);
  const [footer, setFooter] = useState<FooterSettings | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewMaintenance, setPreviewMaintenance] = useState(false);

  useEffect(() => {
    if (!data?.settings) return;
    setGeneral(structuredClone(data.settings.general));
    setLogo(structuredClone(data.settings.logo));
    setTheme(structuredClone(data.settings.theme));
    setContact(structuredClone(data.settings.contact));
    setFooter(structuredClone(data.settings.footer));
  }, [data]);

  const saveGroup = async (key: string, payload: unknown, label: string) => {
    setSaving(true);
    try {
      await apiRequest(`/api/admin/settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await reloadSite();
      showToast(`${label} saved and published.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const applyThemePreset = (
    preset:
      | 'swiss_paper'
      | 'obsidian_brutalist'
      | 'slate_editorial'
      | 'acid_darkroom'
      | 'gallery_mono'
      | 'warm_stone'
  ) => {
    if (!theme) return;
    if (preset === 'swiss_paper') {
      setTheme({
        ...theme,
        polarity: 'light',
        bgColor: '#F7F5F0',
        surfaceColor: '#EFECE4',
        textColor: '#0B0B0B',
        mutedColor: '#55524C',
        borderColor: '#D6D2C7',
        accentColor: '#D9381E',
      });
    } else if (preset === 'obsidian_brutalist') {
      setTheme({
        ...theme,
        polarity: 'dark',
        bgColor: '#0A0A0A',
        surfaceColor: '#141414',
        textColor: '#F4F2EC',
        mutedColor: '#A39F96',
        borderColor: '#282724',
        accentColor: '#E6482E',
      });
    } else if (preset === 'slate_editorial') {
      setTheme({
        ...theme,
        polarity: 'light',
        bgColor: '#F2F4F5',
        surfaceColor: '#E5E8EB',
        textColor: '#0E1114',
        mutedColor: '#4B525A',
        borderColor: '#CBD1D8',
        accentColor: '#1D4ED8',
      });
    } else if (preset === 'acid_darkroom') {
      setTheme({
        ...theme,
        polarity: 'dark',
        bgColor: '#0D0F0B',
        surfaceColor: '#171B14',
        textColor: '#F2F5EC',
        mutedColor: '#9AA391',
        borderColor: '#2A3024',
        accentColor: '#84CC16',
      });
    } else if (preset === 'gallery_mono') {
      setTheme({
        ...theme,
        polarity: 'light',
        bgColor: '#FAFAFA',
        surfaceColor: '#EFEFEF',
        textColor: '#111111',
        mutedColor: '#5C5C5C',
        borderColor: '#D4D4D4',
        accentColor: '#111111',
      });
    } else {
      setTheme({
        ...theme,
        polarity: 'light',
        bgColor: '#EAE5DC',
        surfaceColor: '#DFD8CC',
        textColor: '#161411',
        mutedColor: '#5D574D',
        borderColor: '#C9C0B1',
        accentColor: '#B45309',
      });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Administrator password updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-4">
        {[
          { id: 'logo', label: 'Logo & Wordmark' },
          { id: 'theme', label: 'Theme, Dark Mode & CSS' },
          { id: 'general', label: 'SEO, Favicon & Maintenance' },
          { id: 'contact', label: 'Contact & Footer' },
          { id: 'security', label: 'Security & Backup' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id as typeof section)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              section === t.id
                ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                : 'border-[var(--border)] text-[var(--muted)] hover:border-[var(--fg)] hover:text-[var(--fg)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* LOGO CONFIGURATION */}
      {section === 'logo' && logo && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Logo Text</label>
              <input
                type="text"
                value={logo.text}
                onChange={(e) => setLogo({ ...logo, text: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Logo Font</label>
              <select
                value={logo.fontFamily}
                onChange={(e) => setLogo({ ...logo, fontFamily: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              >
                <option value="Archivo Black">Archivo Black</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="DM Sans">DM Sans</option>
                <option value="Fraunces">Fraunces</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Alignment</label>
              <select
                value={logo.alignment}
                onChange={(e) => setLogo({ ...logo, alignment: e.target.value as LogoSettings['alignment'] })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Hero Size (px)</label>
              <input
                type="number"
                value={logo.fontSizeDesktop}
                onChange={(e) => setLogo({ ...logo, fontSizeDesktop: Number(e.target.value) })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Header Size (px)</label>
              <input
                type="number"
                value={logo.fontSizeHeader}
                onChange={(e) => setLogo({ ...logo, fontSizeHeader: Number(e.target.value) })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Letter Spacing</label>
              <input
                type="text"
                value={logo.letterSpacing}
                onChange={(e) => setLogo({ ...logo, letterSpacing: e.target.value })}
                placeholder="-0.04em"
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Logo Color (optional)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={logo.color || '#0B0B0B'}
                  onChange={(e) => setLogo({ ...logo, color: e.target.value })}
                  className="h-9 w-12 border border-[var(--border)]"
                />
                <button
                  type="button"
                  onClick={() => setLogo({ ...logo, color: '' })}
                  className="border border-[var(--border)] px-2 py-1.5 text-xs"
                >
                  Auto
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Optional Logo Image Upload</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={logo.imageUrl}
                onChange={(e) => setLogo({ ...logo, imageUrl: e.target.value })}
                placeholder="Leave blank to use Archivo Black wordmark"
                className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              />
              <MediaUploadButton accept="image/*" onUploaded={(url) => setLogo({ ...logo, imageUrl: url })} />
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveGroup('logo', logo, 'Logo configuration')}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Save className="h-4 w-4" /> Save Logo Settings
          </button>
        </div>
      )}

      {/* THEME, COLORS & CSS */}
      {section === 'theme' && theme && (
        <div className="space-y-6">
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/35 p-4">
            <div className="text-xs font-bold">Studio Theme Presets</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyThemePreset('swiss_paper')}
                className="rounded-full border border-[var(--border)] bg-[#F7F5F0] px-3.5 py-1.5 text-xs font-semibold text-[#0B0B0B]"
              >
                Off-White Swiss Paper
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('obsidian_brutalist')}
                className="rounded-full border border-[var(--border)] bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-semibold text-[#F4F2EC]"
              >
                Obsidian Neo-Brutalist
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('slate_editorial')}
                className="rounded-full border border-[var(--border)] bg-[#F2F4F5] px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8]"
              >
                International Cobalt Print
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('acid_darkroom')}
                className="rounded-full border border-[var(--border)] bg-[#0D0F0B] px-3.5 py-1.5 text-xs font-semibold text-[#84CC16]"
              >
                Acid Darkroom
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('gallery_mono')}
                className="rounded-full border border-[var(--border)] bg-[#FAFAFA] px-3.5 py-1.5 text-xs font-semibold text-[#111111]"
              >
                Gallery Monochrome
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('warm_stone')}
                className="rounded-full border border-[var(--border)] bg-[#EAE5DC] px-3.5 py-1.5 text-xs font-semibold text-[#B45309]"
              >
                Warm Stone Studio
              </button>
            </div>
          </div>

          {/* Quick Accent Swatch Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
            <span className="text-xs font-semibold">Quick Accent Swatches</span>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'Swiss Vermilion', hex: '#D9381E' },
                { label: 'Electric Cobalt', hex: '#2563EB' },
                { label: 'Acid Lime', hex: '#65A30D' },
                { label: 'Signal Amber', hex: '#D97706' },
                { label: 'Ultraviolet', hex: '#7C3AED' },
                { label: 'Emerald', hex: '#059669' },
                { label: 'Crimson', hex: '#E11D48' },
              ].map((sw) => {
                const active = theme.accentColor?.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={`${sw.label} (${sw.hex})`}
                    onClick={() => setTheme({ ...theme, accentColor: sw.hex })}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                      active ? 'border-[var(--fg)] ring-2 ring-[var(--fg)]/30' : 'border-black/15'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {[
              { key: 'bgColor', label: 'Background' },
              { key: 'surfaceColor', label: 'Surface' },
              { key: 'textColor', label: 'Primary Text' },
              { key: 'mutedColor', label: 'Muted Text' },
              { key: 'borderColor', label: 'Hairline Border' },
              { key: 'accentColor', label: 'Accent Color' },
            ].map((c) => (
              <div key={c.key} className="rounded-xl border border-[var(--border)] p-3">
                <label className="mb-1.5 block text-[11px] font-semibold text-[var(--muted)]">{c.label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={(theme as unknown as Record<string, string>)[c.key] || '#000000'}
                    onChange={(e) => setTheme({ ...theme, [c.key]: e.target.value })}
                    className="h-8 w-10 border border-[var(--border)]"
                  />
                  <input
                    type="text"
                    value={(theme as unknown as Record<string, string>)[c.key] || ''}
                    onChange={(e) => setTheme({ ...theme, [c.key]: e.target.value })}
                    className="w-full font-mono-tabular text-[11px]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live Theme Preview Card */}
          <div
            className="rounded-2xl border p-5 transition-colors"
            style={{
              backgroundColor: theme.bgColor,
              borderColor: theme.borderColor,
              color: theme.textColor,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono-tabular text-[11px]" style={{ color: theme.accentColor }}>
                  Live Palette Preview · {theme.polarity === 'dark' ? 'Dark Canvas' : 'Light Canvas'}
                </div>
                <div className="mt-1 font-heading text-lg font-bold">
                  SARAN K — Multidisciplinary Studio
                </div>
                <p className="mt-1 text-xs" style={{ color: theme.mutedColor }}>
                  Typography, surface contrast, hairline borders, and accent call-to-actions update live when published.
                </p>
              </div>
              <div
                className="rounded-full px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: theme.accentColor }}
              >
                Sample Accent CTA
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Polarity</label>
              <select
                value={theme.polarity}
                onChange={(e) => setTheme({ ...theme, polarity: e.target.value as 'light' | 'dark' })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              >
                <option value="light">Light / Off-White</option>
                <option value="dark">Dark / Obsidian</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Heading Font</label>
              <select
                value={theme.headingFont}
                onChange={(e) => setTheme({ ...theme, headingFont: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="Archivo Black">Archivo Black</option>
                <option value="Fraunces">Fraunces</option>
                <option value="DM Sans">DM Sans</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Body Font</label>
              <select
                value={theme.bodyFont}
                onChange={(e) => setTheme({ ...theme, bodyFont: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="DM Sans">DM Sans</option>
                <option value="Fraunces">Fraunces</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Metadata Mono Font</label>
              <select
                value={theme.monoFont}
                onChange={(e) => setTheme({ ...theme, monoFont: e.target.value })}
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              >
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={theme.animationsEnabled}
                onChange={(e) => setTheme({ ...theme, animationsEnabled: e.target.checked })}
              />
              Enable Editorial Reveal Animations
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={theme.customCursorEnabled}
                onChange={(e) => setTheme({ ...theme, customCursorEnabled: e.target.checked })}
              />
              Enable Desktop Custom Cursor
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={theme.grainEnabled}
                onChange={(e) => setTheme({ ...theme, grainEnabled: e.target.checked })}
              />
              Subtle Paper Grain Texture
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Safe Custom CSS (sanitized server-side)
            </label>
            <textarea
              rows={4}
              value={theme.customCss}
              onChange={(e) => setTheme({ ...theme, customCss: e.target.value })}
              placeholder="/* Optional CSS overrides */"
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 p-3 font-mono-tabular text-xs"
            />
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveGroup('theme', theme, 'Theme & typography')}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Save className="h-4 w-4" /> Publish Theme Changes
          </button>
        </div>
      )}

      {/* GENERAL / SEO / MAINTENANCE */}
      {section === 'general' && general && (
        <div className="space-y-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Website Title</label>
            <input
              type="text"
              value={general.siteTitle}
              onChange={(e) => setGeneral({ ...general, siteTitle: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Meta Description</label>
            <textarea
              rows={2}
              value={general.siteDescription}
              onChange={(e) => setGeneral({ ...general, siteDescription: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">SEO Keywords</label>
            <input
              type="text"
              value={general.seoKeywords}
              onChange={(e) => setGeneral({ ...general, seoKeywords: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">Favicon Upload</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={general.faviconUrl}
                  onChange={(e) => setGeneral({ ...general, faviconUrl: e.target.value })}
                  className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
                />
                <MediaUploadButton accept="image/*" onUploaded={(url) => setGeneral({ ...general, faviconUrl: url })} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">OpenGraph Share Image</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={general.ogImage}
                  onChange={(e) => setGeneral({ ...general, ogImage: e.target.value })}
                  className="flex-1 border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
                />
                <MediaUploadButton accept="image/*" onUploaded={(url) => setGeneral({ ...general, ogImage: url })} />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={general.maintenanceMode}
                  onChange={(e) => setGeneral({ ...general, maintenanceMode: e.target.checked })}
                />
                Enable Website Maintenance Mode
              </label>
              <button
                type="button"
                onClick={() => setPreviewMaintenance(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-1.5 text-xs font-semibold text-[var(--fg)] hover:border-[var(--fg)]"
              >
                <Eye className="h-3.5 w-3.5" /> Preview Maintenance Screen
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                  Maintenance Page Heading
                </label>
                <input
                  type="text"
                  value={general.maintenanceTitle || ''}
                  onChange={(e) => setGeneral({ ...general, maintenanceTitle: e.target.value })}
                  placeholder="Archive Temporarily Offline"
                  className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                  Expected Return / ETA
                </label>
                <input
                  type="text"
                  value={general.maintenanceEta || ''}
                  onChange={(e) => setGeneral({ ...general, maintenanceEta: e.target.value })}
                  placeholder="e.g., Back online Friday 18:00"
                  className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                Maintenance Notice Message
              </label>
              <textarea
                rows={2}
                value={general.maintenanceMessage}
                onChange={(e) => setGeneral({ ...general, maintenanceMessage: e.target.value })}
                placeholder="Maintenance screen message"
                className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveGroup('general', general, 'General & SEO settings')}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Save className="h-4 w-4" /> Save General Settings
          </button>
        </div>
      )}

      {/* CONTACT & FOOTER */}
      {section === 'contact' && contact && footer && (
        <div className="space-y-6">
          <div className="space-y-4 border border-[var(--border)] p-5">
            <h3 className="font-heading text-base font-bold">Contact Details</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <input
                type="email"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
                placeholder="Studio email"
                className="border border-[var(--border)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={contact.location}
                onChange={(e) => setContact({ ...contact, location: e.target.value })}
                placeholder="Location"
                className="border border-[var(--border)] px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              value={contact.heading}
              onChange={(e) => setContact({ ...contact, heading: e.target.value })}
              placeholder="Contact heading"
              className="w-full border border-[var(--border)] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={contact.subheading}
              onChange={(e) => setContact({ ...contact, subheading: e.target.value })}
              className="w-full border border-[var(--border)] px-3 py-2 text-xs"
            />
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                <span>Social Links</span>
                <button
                  type="button"
                  onClick={() => setContact({ ...contact, socialLinks: [...contact.socialLinks, { label: '', url: 'https://' }] })}
                  className="inline-flex items-center gap-1 border border-[var(--border)] px-2 py-1"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="space-y-2">
                {contact.socialLinks.map((sl, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={sl.label}
                      onChange={(e) => {
                        const next = [...contact.socialLinks];
                        next[i] = { ...sl, label: e.target.value };
                        setContact({ ...contact, socialLinks: next });
                      }}
                      className="col-span-4 border border-[var(--border)] px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      value={sl.url}
                      onChange={(e) => {
                        const next = [...contact.socialLinks];
                        next[i] = { ...sl, url: e.target.value };
                        setContact({ ...contact, socialLinks: next });
                      }}
                      className="col-span-7 border border-[var(--border)] px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setContact({ ...contact, socialLinks: contact.socialLinks.filter((_, idx) => idx !== i) })
                      }
                      className="col-span-1 flex items-center justify-center border border-[var(--border)] text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => saveGroup('contact', contact, 'Contact settings')}
              className="bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Contact Details
            </button>
          </div>

          <div className="space-y-3 border border-[var(--border)] p-5">
            <h3 className="font-heading text-base font-bold">Footer Configuration</h3>
            <input
              type="text"
              value={footer.copyrightText}
              onChange={(e) => setFooter({ ...footer, copyrightText: e.target.value })}
              placeholder="Copyright line"
              className="w-full border border-[var(--border)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={footer.tagline}
              onChange={(e) => setFooter({ ...footer, tagline: e.target.value })}
              placeholder="Footer tagline"
              className="w-full border border-[var(--border)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => saveGroup('footer', footer, 'Footer settings')}
              className="bg-[var(--fg)] px-4 py-2 text-xs font-semibold text-[var(--bg)]"
            >
              Save Footer
            </button>
          </div>
        </div>
      )}

      {/* SECURITY & BACKUP */}
      {section === 'security' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handlePasswordChange} className="space-y-4 border border-[var(--border)] p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-heading text-base font-bold">Change Administrator Password</h3>
            </div>
            <input
              type="password"
              required
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-xs"
            />
            <button type="submit" className="bg-[var(--fg)] px-4 py-2 text-xs font-semibold text-[var(--bg)]">
              Update Password
            </button>
          </form>

          <div className="flex flex-col justify-between border border-[var(--border)] p-5">
            <div>
              <h3 className="font-heading text-base font-bold">Database Backup</h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Export a complete JSON snapshot of all portfolio projects, artwork, music releases, experience records, navigation, settings, and contact messages.
              </p>
            </div>
            <a
              href="/api/admin/backup"
              download
              className="mt-6 inline-flex w-fit items-center gap-2 border border-[var(--fg)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--fg)] hover:text-[var(--bg)]"
            >
              <Download className="h-4 w-4" /> Download Database Backup
            </a>
          </div>
        </div>
      )}
      {previewMaintenance && general && (
        <div className="fixed inset-0 z-[80] overflow-y-auto">
          <MaintenanceView
            previewGeneral={general}
            onClosePreview={() => setPreviewMaintenance(false)}
          />
        </div>
      )}
    </div>
  );
};
