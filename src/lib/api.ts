export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let message =
      res.status === 413
        ? 'File exceeds the 4.5 MB serverless upload limit. Upload a file under 4 MB or paste an external URL.'
        : `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // keep status message
    }
    throw new Error(message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  if (contentType.includes('text/html')) {
    throw new Error('Portfolio API returned HTML instead of JSON. Verify backend deployment.');
  }
  return {} as T;
}

export async function uploadMediaFile(file: File): Promise<{
  id: number;
  url: string;
  originalName: string;
  mimeType: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiRequest<{
    asset: { id: number; url: string; originalName: string; mimeType: string };
  }>('/api/admin/media', {
    method: 'POST',
    body: formData,
  });
  return res.asset;
}

export function safeHref(url: string | null | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return trimmed;
  } catch {
    return '#';
  }
  return '#';
}

const NEUTRAL_INK_HEXES = new Set([
  '#0b0b0b',
  '#0a0a0a',
  '#000000',
  '#141414',
  '#f4f2ec',
  '#f7f5f0',
  '#ffffff',
]);

export function resolveLogoColor(configuredColor?: string | null): string {
  const trimmed = (configuredColor || '').trim();
  if (!trimmed || NEUTRAL_INK_HEXES.has(trimmed.toLowerCase())) {
    return 'var(--fg)';
  }
  return trimmed;
}

