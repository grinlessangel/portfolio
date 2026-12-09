import React, { useRef, useState } from 'react';
import { FolderOpen, Upload, X } from 'lucide-react';
import { apiRequest, uploadMediaFile } from '../../lib/api';
import type { MediaAsset } from '../../types/cms';

interface MediaUploadButtonProps {
  label?: string;
  accept?: string;
  onUploaded: (url: string) => void;
}

export const MediaUploadButton: React.FC<MediaUploadButtonProps> = ({
  label = 'Upload',
  accept = 'image/*,video/mp4,video/webm,audio/*',
  onUploaded,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const asset = await uploadMediaFile(file);
      onUploaded(asset.url);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const openLibrary = async () => {
    setLibraryOpen(true);
    try {
      const res = await apiRequest<{ assets: MediaAsset[] }>('/api/admin/media');
      setAssets(res.assets);
    } catch {
      setAssets([]);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFile}
        className="hidden"
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] disabled:opacity-50"
      >
        <Upload className="h-3.5 w-3.5" />
        {uploading ? 'Uploading...' : label}
      </button>
      <button
        type="button"
        onClick={openLibrary}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
      >
        <FolderOpen className="h-3.5 w-3.5" />
        Library
      </button>
      {err && <span className="text-xs text-red-600">{err}</span>}

      {libraryOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLibraryOpen(false);
          }}
        >
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-6 text-[var(--fg)] shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h4 className="font-heading text-sm font-bold">Uploaded Media Library</h4>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="rounded-full p-1 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {assets.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted)]">
                No uploaded files yet. Upload an image, video, or audio file to reuse it here.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {assets.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      onUploaded(a.url);
                      setLibraryOpen(false);
                    }}
                    className="overflow-hidden rounded-2xl border border-[var(--border)] p-2 text-left transition-colors hover:border-[var(--accent)]"
                  >
                    {a.mime_type.startsWith('image/') ? (
                      <img src={a.url} alt={a.original_name} className="aspect-square w-full rounded-xl object-cover" />
                    ) : (
                      <div className="flex aspect-square items-center justify-center rounded-xl bg-[var(--surface)] font-mono-tabular text-[10px] text-[var(--muted)]">
                        {a.mime_type}
                      </div>
                    )}
                    <div className="mt-1.5 truncate text-[11px]">{a.original_name}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
