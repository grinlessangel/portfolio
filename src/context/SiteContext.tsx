import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { BootstrapPayload } from '../types/cms';

export type ColorMode = 'light' | 'dark';

const COLOR_MODE_STORAGE_KEY = 'saran-portfolio-color-mode';

interface SiteContextValue {
  data: BootstrapPayload | null;
  loading: boolean;
  error: string | null;
  reloadSite: () => Promise<void>;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode, persistVisitorChoice?: boolean) => void;
  toggleColorMode: () => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  cmsOpen: boolean;
  setCmsOpen: (open: boolean) => void;
  registerLogoTap: () => boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const SiteContext = createContext<SiteContextValue | undefined>(undefined);

const FONT_STACKS: Record<string, string> = {
  'Archivo Black': "'Archivo Black', sans-serif",
  'Plus Jakarta Sans': "'Plus Jakarta Sans', sans-serif",
  'DM Sans': "'DM Sans', sans-serif",
  'Fraunces': "'Fraunces', serif",
  'JetBrains Mono': "'JetBrains Mono', monospace",
};

function getStoredColorMode(): ColorMode | null {
  try {
    const val = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [colorMode, setColorModeState] = useState<ColorMode>(() => getStoredColorMode() || 'light');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cmsOpen, setCmsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const tapTimestamps = useRef<number[]>([]);
  const toastTimer = useRef<number | null>(null);
  const lastServerPolarity = useRef<ColorMode | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(null), 4200);
  }, []);

  const setColorMode = useCallback((mode: ColorMode, persistVisitorChoice = true) => {
    setColorModeState(mode);
    if (persistVisitorChoice) {
      try {
        window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const toggleColorMode = useCallback(() => {
    setColorMode(colorMode === 'dark' ? 'light' : 'dark', true);
  }, [colorMode, setColorMode]);

  const reloadSite = useCallback(async () => {
    try {
      const payload = await apiRequest<BootstrapPayload>('/api/public/bootstrap');
      if (!payload || typeof payload !== 'object' || !payload.settings) {
        throw new Error('Portfolio configuration returned an incomplete response.');
      }
      setData(payload);
      const serverPolarity: ColorMode = payload.settings?.theme?.polarity === 'dark' ? 'dark' : 'light';
      const stored = getStoredColorMode();
      if (!stored) {
        setColorModeState(serverPolarity);
      } else if (lastServerPolarity.current && lastServerPolarity.current !== serverPolarity) {
        // When admin changes default polarity inside CMS, sync active mode immediately
        setColorModeState(serverPolarity);
        try {
          window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, serverPolarity);
        } catch {
          // ignore
        }
      }
      lastServerPolarity.current = serverPolarity;
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portfolio data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadSite();
  }, [reloadSite]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', colorMode === 'dark');
  }, [colorMode]);

  // Apply dynamic theme tokens, dark mode polarity, SEO metadata, favicon, and custom CSS
  useEffect(() => {
    if (!data?.settings) return;
    const { general, logo, theme } = data.settings;
    const root = document.documentElement;
    const cmsPolarity: ColorMode = theme.polarity === 'dark' ? 'dark' : 'light';
    const isDark = colorMode === 'dark';

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // If active visitor mode matches the saved CMS polarity, honor all CMS hex palette overrides;
    // otherwise smoothly adapt surface/ink tokens so contrast remains crisp in the toggled mode.
    const matchesCmsPolarity = colorMode === cmsPolarity;

    if (matchesCmsPolarity) {
      root.style.setProperty('--bg', theme.bgColor || (isDark ? '#0A0A0A' : '#F7F5F0'));
      root.style.setProperty('--surface', theme.surfaceColor || (isDark ? '#141414' : '#EFECE4'));
      root.style.setProperty('--fg', theme.textColor || (isDark ? '#F4F2EC' : '#0B0B0B'));
      root.style.setProperty('--muted', theme.mutedColor || (isDark ? '#A39F96' : '#55524C'));
      root.style.setProperty('--border', theme.borderColor || (isDark ? '#282724' : '#D6D2C7'));
      root.style.setProperty('--accent', theme.accentColor || (isDark ? '#E6482E' : '#D9381E'));
    } else if (isDark) {
      root.style.setProperty('--bg', '#0A0A0A');
      root.style.setProperty('--surface', '#141414');
      root.style.setProperty('--fg', '#F4F2EC');
      root.style.setProperty('--muted', '#A39F96');
      root.style.setProperty('--border', '#282724');
      root.style.setProperty('--accent', theme.accentColor === '#D9381E' ? '#E6482E' : theme.accentColor || '#E6482E');
    } else {
      root.style.setProperty('--bg', '#F7F5F0');
      root.style.setProperty('--surface', '#EFECE4');
      root.style.setProperty('--fg', '#0B0B0B');
      root.style.setProperty('--muted', '#55524C');
      root.style.setProperty('--border', '#D6D2C7');
      root.style.setProperty('--accent', theme.accentColor === '#E6482E' ? '#D9381E' : theme.accentColor || '#D9381E');
    }

    root.style.setProperty('--font-logo', FONT_STACKS[logo.fontFamily] || `'${logo.fontFamily}', sans-serif`);
    root.style.setProperty('--font-heading', FONT_STACKS[theme.headingFont] || `'${theme.headingFont}', sans-serif`);
    root.style.setProperty('--font-body', FONT_STACKS[theme.bodyFont] || `'${theme.bodyFont}', sans-serif`);
    root.style.setProperty('--font-mono', FONT_STACKS[theme.monoFont] || `'${theme.monoFont}', monospace`);

    if (general.siteTitle) {
      document.title = general.siteTitle;
    }
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && general.siteDescription) {
      descMeta.setAttribute('content', general.siteDescription);
    }
    if (general.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = general.faviconUrl;
    }

    let styleEl = document.getElementById('cms-custom-css') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'cms-custom-css';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = theme.customCss || '';
  }, [data, colorMode]);

  // Triple-tap logo secret trigger
  const registerLogoTap = useCallback((): boolean => {
    const now = Date.now();
    const recent = tapTimestamps.current.filter((t) => now - t < 1300);
    recent.push(now);
    tapTimestamps.current = recent;

    if (recent.length >= 3) {
      tapTimestamps.current = [];
      if (data?.isAdminAuthenticated) {
        setCmsOpen(true);
      } else {
        setAuthModalOpen(true);
      }
      return true;
    }
    return false;
  }, [data?.isAdminAuthenticated]);

  return (
    <SiteContext.Provider
      value={{
        data,
        loading,
        error,
        reloadSite,
        colorMode,
        setColorMode,
        toggleColorMode,
        authModalOpen,
        setAuthModalOpen,
        cmsOpen,
        setCmsOpen,
        registerLogoTap,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </SiteContext.Provider>
  );
};

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside SiteProvider');
  return ctx;
};
