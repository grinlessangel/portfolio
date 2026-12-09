import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Disc3, Edit3, Plus, Save, Trash2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest } from '../../lib/api';
import { resolveSoundCloudWidgetSrc } from '../../lib/soundcloud';
import type { ArtworkItem, EducationItem, ExperienceItem, MusicRelease, MusicTrack } from '../../types/cms';
import { MediaUploadButton } from './MediaUploadButton';

// ── ARTWORK MANAGER ──────────────────────────────────────────────────────────
export const CmsArtTab: React.FC = () => {
  const { reloadSite, showToast } = useSite();
  const [items, setItems] = useState<ArtworkItem[]>([]);
  const [editing, setEditing] = useState<{
    id?: number;
    title: string;
    collection: string;
    medium: string;
    dimensions: string;
    year: string;
    imageUrl: string;
    processImages: string[];
    caption: string;
    featured: boolean;
  } | null>(null);

  const load = async () => {
    const res = await apiRequest<{ artwork: ArtworkItem[] }>('/api/admin/artwork');
    setItems(res.artwork);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      if (editing.id) {
        await apiRequest(`/api/admin/artwork/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
      } else {
        await apiRequest('/api/admin/artwork', { method: 'POST', body: JSON.stringify(editing) });
      }
      setEditing(null);
      await load();
      await reloadSite();
      showToast('Artwork archive updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save artwork.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
        <h3 className="font-heading text-lg font-bold">Art & Sketchbook Archive ({items.length})</h3>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              collection: 'Studio Sketchbook',
              medium: 'Charcoal & Ink',
              dimensions: '',
              year: '2026',
              imageUrl: '',
              processImages: [],
              caption: '',
              featured: false,
            })
          }
          className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Artwork
        </button>
      </div>

      {editing && (
        <form onSubmit={save} className="space-y-4 border border-[var(--fg)] bg-[var(--surface)]/35 p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Artwork title"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Collection"
              value={editing.collection}
              onChange={(e) => setEditing({ ...editing, collection: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Medium"
              value={editing.medium}
              onChange={(e) => setEditing({ ...editing, medium: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              type="text"
              placeholder="Dimensions (e.g. 42 × 59 cm)"
              value={editing.dimensions}
              onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Year"
              value={editing.year}
              onChange={(e) => setEditing({ ...editing, year: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
              />
              Featured on Home
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              placeholder="Primary artwork image URL"
              value={editing.imageUrl}
              onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
              className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <MediaUploadButton accept="image/*" onUploaded={(url) => setEditing({ ...editing, imageUrl: url })} />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--muted)]">
              <span>Process Images ({editing.processImages.length})</span>
              <MediaUploadButton
                label="Add Process Image"
                accept="image/*"
                onUploaded={(url) => setEditing({ ...editing, processImages: [...editing.processImages, url] })}
              />
            </div>
          </div>
          <textarea
            rows={2}
            placeholder="Editorial caption"
            value={editing.caption}
            onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
            className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="border border-[var(--border)] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white">
              <Save className="h-3.5 w-3.5" /> Save Artwork
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((art) => (
          <div key={art.id} className="flex flex-col justify-between border border-[var(--border)] p-3">
            <div>
              <img src={art.image_url} alt={art.title} className="aspect-[4/3] w-full object-cover" />
              <div className="mt-2.5 font-heading text-sm font-bold">{art.title}</div>
              <div className="font-mono-tabular text-xs text-[var(--muted)]">
                {art.collection} · {art.year}
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2 border-t border-[var(--border)] pt-2">
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    id: art.id,
                    title: art.title,
                    collection: art.collection,
                    medium: art.medium,
                    dimensions: art.dimensions,
                    year: art.year,
                    imageUrl: art.image_url,
                    processImages: art.processImages,
                    caption: art.caption,
                    featured: art.featured,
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
                    await apiRequest(`/api/admin/artwork/${art.id}`, { method: 'DELETE' });
                    await load();
                    await reloadSite();
                    showToast('Artwork entry removed.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to delete artwork.');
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
  );
};

// ── MUSIC RELEASES MANAGER ───────────────────────────────────────────────────
export const CmsMusicTab: React.FC = () => {
  const { data, reloadSite, showToast } = useSite();
  const [releases, setReleases] = useState<MusicRelease[]>([]);
  const [editing, setEditing] = useState<{
    id?: number;
    title: string;
    artistName: string;
    releaseType: string;
    releaseDate: string;
    coverUrl: string;
    audioUrl: string;
    soundcloudUrl: string;
    soundcloudEmbedUrl: string;
    soundcloudStyle: 'classic' | 'visual';
    spotifyUrl: string;
    youtubeUrl: string;
    description: string;
    tracks: MusicTrack[];
    featured: boolean;
  } | null>(null);

  const load = async () => {
    const res = await apiRequest<{ releases: MusicRelease[] }>('/api/admin/music');
    setReleases(res.releases);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      if (editing.id) {
        await apiRequest(`/api/admin/music/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
      } else {
        await apiRequest('/api/admin/music', { method: 'POST', body: JSON.stringify(editing) });
      }
      setEditing(null);
      await load();
      await reloadSite();
      showToast('Music release saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save music release.');
    }
  };

  const previewWidgetSrc = editing
    ? resolveSoundCloudWidgetSrc(
        editing.soundcloudUrl,
        editing.soundcloudEmbedUrl,
        data?.settings?.theme?.accentColor || '#D9381E',
        editing.soundcloudStyle
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
        <h3 className="font-heading text-lg font-bold">Music Releases & SoundCloud ({releases.length})</h3>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              artistName: 'Saran K',
              releaseType: 'EP',
              releaseDate: new Date().toISOString().slice(0, 10),
              coverUrl: '',
              audioUrl: '',
              soundcloudUrl: '',
              soundcloudEmbedUrl: '',
              soundcloudStyle: 'classic',
              spotifyUrl: '',
              youtubeUrl: '',
              description: '',
              tracks: [{ number: '01', title: 'Track 01', duration: '03:30', bpm: '120' }],
              featured: true,
            })
          }
          className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Release
        </button>
      </div>

      {editing && (
        <form onSubmit={save} className="space-y-4 border border-[var(--fg)] bg-[var(--surface)]/35 p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Release Title"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Artist Name"
              value={editing.artistName}
              onChange={(e) => setEditing({ ...editing, artistName: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Type (Single / EP / Album)"
              value={editing.releaseType}
              onChange={(e) => setEditing({ ...editing, releaseType: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Release Date (YYYY-MM-DD)"
              value={editing.releaseDate}
              onChange={(e) => setEditing({ ...editing, releaseDate: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Cover Artwork URL"
                value={editing.coverUrl}
                onChange={(e) => setEditing({ ...editing, coverUrl: e.target.value })}
                className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <MediaUploadButton accept="image/*" onUploaded={(url) => setEditing({ ...editing, coverUrl: url })} />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Audio File URL (MP3/WAV/OGG)"
                value={editing.audioUrl}
                onChange={(e) => setEditing({ ...editing, audioUrl: e.target.value })}
                className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <MediaUploadButton
                label="Upload Audio"
                accept="audio/*"
                onUploaded={(url) => setEditing({ ...editing, audioUrl: url })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              type="text"
              placeholder="SoundCloud Profile / Link URL"
              value={editing.soundcloudUrl}
              onChange={(e) => setEditing({ ...editing, soundcloudUrl: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Spotify URL"
              value={editing.spotifyUrl}
              onChange={(e) => setEditing({ ...editing, spotifyUrl: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="YouTube URL"
              value={editing.youtubeUrl}
              onChange={(e) => setEditing({ ...editing, youtubeUrl: e.target.value })}
              className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
          </div>

          {/* SoundCloud Widget Embed Builder & Live Preview */}
          <div className="space-y-3 border border-[var(--border)] bg-[var(--bg)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Disc3 className="h-4 w-4 text-[var(--accent)]" />
                <span>SoundCloud Embedded Player Widget</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="sc-style"
                    checked={editing.soundcloudStyle === 'classic'}
                    onChange={() => setEditing({ ...editing, soundcloudStyle: 'classic' })}
                  />
                  Classic Waveform (166px)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="sc-style"
                    checked={editing.soundcloudStyle === 'visual'}
                    onChange={() => setEditing({ ...editing, soundcloudStyle: 'visual' })}
                  />
                  Visual Cover (300px)
                </label>
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Paste any SoundCloud track/playlist URL (e.g. https://soundcloud.com/artist/track) OR full SoundCloud <iframe> embed code..."
              value={editing.soundcloudEmbedUrl}
              onChange={(e) => setEditing({ ...editing, soundcloudEmbedUrl: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--surface)]/40 px-3 py-2 font-mono-tabular text-xs"
            />

            {previewWidgetSrc ? (
              <div className="space-y-1.5">
                <div className="font-mono-tabular text-[11px] text-[var(--accent)]">
                  Live SoundCloud Widget Preview
                </div>
                <div className="overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
                  <iframe
                    title="SoundCloud Live Preview"
                    width="100%"
                    height={editing.soundcloudStyle === 'visual' ? 300 : 166}
                    scrolling="no"
                    frameBorder="no"
                    allow="autoplay"
                    src={previewWidgetSrc}
                  />
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[var(--muted)]">
                Enter a SoundCloud track or set URL (or paste the SoundCloud embed &lt;iframe&gt;) to stream directly on your portfolio.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
              />
              Featured in Home Sound Section
            </label>
          </div>

          <textarea
            rows={2}
            placeholder="Release notes & description"
            value={editing.description}
            onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
          />

          {/* Tracklist Editor */}
          <div className="border border-[var(--border)] bg-[var(--bg)] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold">Tracklist</span>
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    tracks: [
                      ...editing.tracks,
                      { number: String(editing.tracks.length + 1).padStart(2, '0'), title: '', duration: '03:00', bpm: '' },
                    ],
                  })
                }
                className="border border-[var(--border)] px-2 py-1 text-xs"
              >
                + Track
              </button>
            </div>
            <div className="space-y-2">
              {editing.tracks.map((tr, i) => (
                <div key={i} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={tr.number}
                    onChange={(e) => {
                      const next = [...editing.tracks];
                      next[i] = { ...tr, number: e.target.value };
                      setEditing({ ...editing, tracks: next });
                    }}
                    className="col-span-2 border border-[var(--border)] px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Track Title"
                    value={tr.title}
                    onChange={(e) => {
                      const next = [...editing.tracks];
                      next[i] = { ...tr, title: e.target.value };
                      setEditing({ ...editing, tracks: next });
                    }}
                    className="col-span-5 border border-[var(--border)] px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Duration"
                    value={tr.duration}
                    onChange={(e) => {
                      const next = [...editing.tracks];
                      next[i] = { ...tr, duration: e.target.value };
                      setEditing({ ...editing, tracks: next });
                    }}
                    className="col-span-2 border border-[var(--border)] px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="BPM"
                    value={tr.bpm || ''}
                    onChange={(e) => {
                      const next = [...editing.tracks];
                      next[i] = { ...tr, bpm: e.target.value };
                      setEditing({ ...editing, tracks: next });
                    }}
                    className="col-span-2 border border-[var(--border)] px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, tracks: editing.tracks.filter((_, idx) => idx !== i) })}
                    className="col-span-1 flex items-center justify-center border border-[var(--border)] text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="border border-[var(--border)] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white">
              Save Release
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[var(--border)] border border-[var(--border)]">
        {releases.map((rel) => (
          <div key={rel.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-4">
              {rel.cover_url && <img src={rel.cover_url} alt={rel.title} className="h-14 w-14 border border-[var(--border)] object-cover" />}
              <div>
                <div className="font-heading text-sm font-bold">{rel.title}</div>
                <div className="font-mono-tabular text-xs text-[var(--muted)]">
                  {rel.artist_name} · {rel.release_type} · {rel.release_date}
                  {(rel.soundcloud_embed_url || resolveSoundCloudWidgetSrc(rel.soundcloud_url, rel.soundcloud_embed_url)) && (
                    <span className="text-[var(--accent)]"> · SoundCloud Widget ({rel.soundcloud_style || 'classic'})</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    id: rel.id,
                    title: rel.title,
                    artistName: rel.artist_name,
                    releaseType: rel.release_type,
                    releaseDate: rel.release_date,
                    coverUrl: rel.cover_url,
                    audioUrl: rel.audio_url,
                    soundcloudUrl: rel.soundcloud_url,
                    soundcloudEmbedUrl: rel.soundcloud_embed_url || '',
                    soundcloudStyle: rel.soundcloud_style === 'visual' ? 'visual' : 'classic',
                    spotifyUrl: rel.spotify_url,
                    youtubeUrl: rel.youtube_url,
                    description: rel.description,
                    tracks: rel.tracks,
                    featured: rel.featured,
                  })
                }
                className="border border-[var(--border)] px-3 py-1.5 text-xs"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiRequest(`/api/admin/music/${rel.id}`, { method: 'DELETE' });
                    await load();
                    await reloadSite();
                    showToast('Music release deleted.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to delete music release.');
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
  );
};

// ── EXPERIENCE & EDUCATION MANAGER ───────────────────────────────────────────
export const CmsExperienceTab: React.FC = () => {
  const { showToast } = useSite();
  const [experience, setExperience] = useState<ExperienceItem[]>([]);
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [expForm, setExpForm] = useState<{
    id?: number;
    organization: string;
    position: string;
    description: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    skillsText: string;
    imageUrl: string;
    externalUrl: string;
  } | null>(null);

  const [eduForm, setEduForm] = useState<{
    id?: number;
    institution: string;
    degree: string;
    field: string;
    startDate: string;
    endDate: string;
    description: string;
    achievementsText: string;
  } | null>(null);

  const load = async () => {
    const [ex, ed] = await Promise.all([
      apiRequest<{ experience: ExperienceItem[] }>('/api/admin/experience'),
      apiRequest<{ education: EducationItem[] }>('/api/admin/education'),
    ]);
    setExperience(ex.experience);
    setEducation(ed.education);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const saveExp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm) return;
    try {
      const payload = {
        ...expForm,
        skills: expForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (expForm.id) {
        await apiRequest(`/api/admin/experience/${expForm.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/admin/experience', { method: 'POST', body: JSON.stringify(payload) });
      }
      setExpForm(null);
      await load();
      showToast('Experience updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save experience.');
    }
  };

  const saveEdu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eduForm) return;
    try {
      const payload = {
        ...eduForm,
        achievements: eduForm.achievementsText.split('\n').map((s) => s.trim()).filter(Boolean),
      };
      if (eduForm.id) {
        await apiRequest(`/api/admin/education/${eduForm.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/admin/education', { method: 'POST', body: JSON.stringify(payload) });
      }
      setEduForm(null);
      await load();
      showToast('Education updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save education.');
    }
  };

  const moveExp = async (idx: number, dir: -1 | 1) => {
    const next = [...experience];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setExperience(next);
    try {
      await apiRequest('/api/admin/experience/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((x) => x.id) }),
      });
    } catch (err) {
      await load().catch(() => {});
      showToast(err instanceof Error ? err.message : 'Failed to reorder roles.');
    }
  };

  return (
    <div className="space-y-10">
      {/* Experience Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="font-heading text-lg font-bold">Work Experience & Collaborations</h3>
          <button
            type="button"
            onClick={() =>
              setExpForm({
                organization: '',
                position: '',
                description: '',
                startDate: '2026-01',
                endDate: '',
                isCurrent: true,
                skillsText: '',
                imageUrl: '',
                externalUrl: '',
              })
            }
            className="inline-flex items-center gap-1 bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Role
          </button>
        </div>

        {expForm && (
          <form onSubmit={saveExp} className="space-y-3 border border-[var(--fg)] bg-[var(--surface)]/35 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Organization"
                value={expForm.organization}
                onChange={(e) => setExpForm({ ...expForm, organization: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Position"
                value={expForm.position}
                onChange={(e) => setExpForm({ ...expForm, position: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="text"
                placeholder="Start Date (YYYY-MM)"
                value={expForm.startDate}
                onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="End Date"
                disabled={expForm.isCurrent}
                value={expForm.isCurrent ? 'Present' : expForm.endDate}
                onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs disabled:opacity-50"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={expForm.isCurrent}
                  onChange={(e) => setExpForm({ ...expForm, isCurrent: e.target.checked })}
                />
                Current Role
              </label>
            </div>
            <textarea
              rows={2}
              placeholder="Role description"
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                placeholder="Skills (comma separated)"
                value={expForm.skillsText}
                onChange={(e) => setExpForm({ ...expForm, skillsText: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="External URL"
                value={expForm.externalUrl}
                onChange={(e) => setExpForm({ ...expForm, externalUrl: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Optional image URL"
                value={expForm.imageUrl}
                onChange={(e) => setExpForm({ ...expForm, imageUrl: e.target.value })}
                className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <MediaUploadButton accept="image/*" onUploaded={(url) => setExpForm({ ...expForm, imageUrl: url })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExpForm(null)} className="border border-[var(--border)] px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white">
                Save Role
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--border)] border border-[var(--border)]">
          {experience.map((exp, idx) => (
            <div key={exp.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="font-heading text-sm font-bold">
                  {exp.position} — {exp.organization}
                </div>
                <div className="font-mono-tabular text-xs text-[var(--muted)]">
                  {exp.start_date} – {exp.isCurrent ? 'Present' : exp.end_date}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => moveExp(idx, -1)} className="border border-[var(--border)] p-1.5">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => moveExp(idx, 1)} className="border border-[var(--border)] p-1.5">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpForm({
                      id: exp.id,
                      organization: exp.organization,
                      position: exp.position,
                      description: exp.description,
                      startDate: exp.start_date,
                      endDate: exp.end_date,
                      isCurrent: exp.isCurrent,
                      skillsText: exp.skills.join(', '),
                      imageUrl: exp.image_url,
                      externalUrl: exp.external_url,
                    })
                  }
                  className="border border-[var(--border)] px-2.5 py-1 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/admin/experience/${exp.id}`, { method: 'DELETE' });
                      await load();
                      showToast('Experience entry deleted.');
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to delete role.');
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

      {/* Education Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="font-heading text-lg font-bold">Education</h3>
          <button
            type="button"
            onClick={() =>
              setEduForm({
                institution: '',
                degree: '',
                field: '',
                startDate: '2023',
                endDate: '2027',
                description: '',
                achievementsText: '',
              })
            }
            className="inline-flex items-center gap-1 border border-[var(--fg)] px-3.5 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Education
          </button>
        </div>

        {eduForm && (
          <form onSubmit={saveEdu} className="space-y-3 border border-[var(--fg)] bg-[var(--surface)]/35 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Institution"
                value={eduForm.institution}
                onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Degree / Program"
                value={eduForm.degree}
                onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Field of Study"
                value={eduForm.field}
                onChange={(e) => setEduForm({ ...eduForm, field: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Start Year"
                value={eduForm.startDate}
                onChange={(e) => setEduForm({ ...eduForm, startDate: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="End Year"
                value={eduForm.endDate}
                onChange={(e) => setEduForm({ ...eduForm, endDate: e.target.value })}
                className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Description"
              value={eduForm.description}
              onChange={(e) => setEduForm({ ...eduForm, description: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              placeholder="Achievements (one per line)"
              value={eduForm.achievementsText}
              onChange={(e) => setEduForm({ ...eduForm, achievementsText: e.target.value })}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEduForm(null)} className="border border-[var(--border)] px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white">
                Save Education
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--border)] border border-[var(--border)]">
          {education.map((ed) => (
            <div key={ed.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <div className="font-heading text-sm font-bold">{ed.degree} — {ed.institution}</div>
                <div className="font-mono-tabular text-xs text-[var(--muted)]">{ed.start_date} – {ed.end_date}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setEduForm({
                      id: ed.id,
                      institution: ed.institution,
                      degree: ed.degree,
                      field: ed.field,
                      startDate: ed.start_date,
                      endDate: ed.end_date,
                      description: ed.description,
                      achievementsText: ed.achievements.join('\n'),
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
                      await apiRequest(`/api/admin/education/${ed.id}`, { method: 'DELETE' });
                      await load();
                      showToast('Education entry deleted.');
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to delete education entry.');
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
