import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileAudio, Film, Image as ImageIcon, Search, Trash2, Upload } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiRequest, uploadMediaFile } from '../../lib/api';
import type { MediaAsset } from '../../types/cms';

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CmsMediaTab: React.FC = () => {
  const { showToast } = useSite();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'image' | 'audio' | 'video'>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ assets: MediaAsset[] }>('/api/admin/media');
      setAssets(res.assets);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let count = 0;
    try {
      for (const file of Array.from(files)) {
        await uploadMediaFile(file);
        count += 1;
      }
      await load();
      showToast(`Uploaded ${count} ${count === 1 ? 'file' : 'files'} to library.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopy = async (asset: MediaAsset) => {
    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      showToast(`Copied ${asset.url}`);
      window.setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 1800);
    } catch {
      showToast(asset.url);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    try {
      await apiRequest(`/api/admin/media/${id}`, { method: 'DELETE' });
      await load();
      showToast(`Deleted "${name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete asset.');
    }
  };

  const filtered = assets.filter((a) => {
    const matchesType =
      filterType === 'all' ||
      (filterType === 'image' && a.mime_type.startsWith('image/')) ||
      (filterType === 'audio' && a.mime_type.startsWith('audio/')) ||
      (filterType === 'video' && a.mime_type.startsWith('video/'));
    const matchesQuery =
      !query.trim() ||
      a.original_name.toLowerCase().includes(query.trim().toLowerCase()) ||
      a.url.toLowerCase().includes(query.trim().toLowerCase());
    return matchesType && matchesQuery;
  });

  const totalBytes = assets.reduce((sum, a) => sum + (a.size_bytes || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header & Upload Drop Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-5">
        <div>
          <h3 className="font-heading text-lg font-bold">Studio Media Library</h3>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--muted)]">
            {assets.length} files stored · {formatBytes(totalBytes)} total
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm,audio/*"
            onChange={(e) => handleUploadFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Upload Assets'}
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${assets.length})` },
              { id: 'image', label: 'Images' },
              { id: 'audio', label: 'Audio' },
              { id: 'video', label: 'Video' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filterType === f.id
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
            placeholder="Search filename or path..."
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)]/55 py-2 pr-4 pl-9 text-xs text-[var(--fg)] outline-none focus:border-[var(--fg)]"
          />
        </div>
      </div>

      {/* Asset Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/30 p-12 text-center">
          <ImageIcon className="mx-auto h-7 w-7 text-[var(--muted)]" />
          <p className="mt-3 text-sm font-semibold text-[var(--fg)]">No media assets match this filter</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Upload artwork, project photography, audio masters, or MP4 clips to manage and reuse their URLs across your site.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((asset) => {
            const isImage = asset.mime_type.startsWith('image/');
            const isAudio = asset.mime_type.startsWith('audio/');
            const isVideo = asset.mime_type.startsWith('video/');

            return (
              <div
                key={asset.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)] transition-colors hover:border-[var(--fg)]/50"
              >
                <div className="aspect-[16/10] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
                  {isImage ? (
                    <img
                      src={asset.url}
                      alt={asset.original_name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : isVideo ? (
                    <video src={asset.url} controls className="h-full w-full bg-black object-cover" />
                  ) : isAudio ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
                      <FileAudio className="h-7 w-7 text-[var(--accent)]" />
                      <audio src={asset.url} controls className="w-full" />
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-[var(--muted)]">
                      <Film className="h-6 w-6" />
                      <span className="font-mono-tabular text-[11px]">{asset.mime_type}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <div className="truncate text-xs font-semibold text-[var(--fg)]" title={asset.original_name}>
                      {asset.original_name}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-[11px] text-[var(--muted)]">
                      {formatBytes(asset.size_bytes)} · {asset.created_at.slice(0, 10)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleCopy(asset)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/60 px-3 py-1.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Copied URL</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(asset.id, asset.original_name)}
                      className="rounded-full border border-[var(--border)] p-1.5 text-red-600 transition-colors hover:border-red-600"
                      title="Delete asset"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
