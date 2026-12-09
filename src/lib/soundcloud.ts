export function extractSoundCloudCandidate(input: string | null | undefined): string {
  if (!input || typeof input !== 'string') return '';
  let candidate = input.trim();
  if (!candidate) return '';

  const iframeMatch = candidate.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeMatch?.[1]) {
    candidate = iframeMatch[1].trim();
  }
  return candidate;
}

export function resolveSoundCloudWidgetSrc(
  soundcloudUrl?: string | null,
  soundcloudEmbedUrl?: string | null,
  accentColor = '#D9381E',
  style: 'classic' | 'visual' = 'classic'
): string | null {
  const raw = extractSoundCloudCandidate(soundcloudEmbedUrl) || extractSoundCloudCandidate(soundcloudUrl);
  if (!raw) return null;

  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();

    if (host === 'w.soundcloud.com' && parsed.pathname.includes('/player')) {
      const cleanHex = (accentColor || '#D9381E').replace('#', '');
      parsed.searchParams.set('visual', style === 'visual' ? 'true' : 'false');
      parsed.searchParams.set('color', `#${cleanHex}`);
      return parsed.toString();
    }

    if (host === 'soundcloud.com' || host === 'www.soundcloud.com' || host === 'on.soundcloud.com') {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length === 0) return null;

      const cleanHex = (accentColor || '#D9381E').replace('#', '');
      const params = new URLSearchParams({
        url: parsed.toString(),
        color: `#${cleanHex}`,
        auto_play: 'false',
        hide_related: 'true',
        show_comments: 'false',
        show_user: 'true',
        show_reposts: 'false',
        show_teaser: 'false',
        visual: style === 'visual' ? 'true' : 'false',
      });
      return `https://w.soundcloud.com/player/?${params.toString()}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveSoundCloudExternalUrl(
  soundcloudUrl?: string | null,
  soundcloudEmbedUrl?: string | null
): string | null {
  const direct = extractSoundCloudCandidate(soundcloudUrl);
  if (direct) return direct;

  const candidate = extractSoundCloudCandidate(soundcloudEmbedUrl);
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.hostname.toLowerCase() === 'w.soundcloud.com') {
      const inner = parsed.searchParams.get('url');
      if (inner) return inner;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

