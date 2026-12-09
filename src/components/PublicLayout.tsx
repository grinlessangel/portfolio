import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, Moon, RefreshCw, SlidersHorizontal, Sun, X } from 'lucide-react';
import { resolveLogoColor, safeHref } from '../lib/api';
import { useSite } from '../context/SiteContext';
import { StudioLoader } from './StudioLoader';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    data,
    loading,
    error,
    reloadSite,
    colorMode,
    toggleColorMode,
    registerLogoTap,
    setCmsOpen,
    toastMessage,
  } = useSite();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const bootStartRef = useRef<number>(Date.now());
  const navigate = useNavigate();

  useEffect(() => {
    if (introDone || error) return;
    if (!loading && data) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        setIntroDone(true);
        return;
      }
      const elapsed = Date.now() - bootStartRef.current;
      const waitMs = Math.max(180, 740 - elapsed);
      const timer = window.setTimeout(() => setIntroDone(true), waitMs);
      return () => window.clearTimeout(timer);
    }
  }, [loading, data, error, introDone]);

  const handleRetry = () => {
    bootStartRef.current = Date.now();
    setIntroDone(false);
    reloadSite();
  };

  if ((error || !data) && !loading) {
    return (
      <div className="swiss-grain flex min-h-screen flex-col justify-between bg-[var(--bg)] p-6 text-[var(--fg)] sm:p-10">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between border-b border-[var(--border)] pb-4">
          <span className="font-logo text-lg tracking-[-0.04em]">SARAN K</span>
          <span className="font-mono-tabular text-xs text-[var(--accent)]">Connection Interrupted</span>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col items-start gap-4 py-16">
          <p className="font-mono-tabular text-xs tracking-wide text-[var(--muted)]">
            Studio Archive Unavailable
          </p>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            {error || 'Unable to load portfolio data.'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            The archive server did not respond cleanly. Please retry in a moment.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--fg)] px-6 py-2.5 text-xs font-semibold text-[var(--bg)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </button>
        </div>

        <div className="mx-auto w-full max-w-[1440px] border-t border-[var(--border)] pt-4 font-mono-tabular text-xs text-[var(--muted)]">
          Saran K Studio Archive
        </div>
      </div>
    );
  }

  const loaderOverlay = (
    <AnimatePresence>
      {!introDone && (
        <StudioLoader key="studio-loader" isReady={Boolean(data)} />
      )}
    </AnimatePresence>
  );

  if (!data) {
    return loaderOverlay;
  }

  const { general, logo, theme, contact, footer } = data.settings;
  const grainClass = theme.grainEnabled ? 'swiss-grain' : '';

  const handleLogoInteraction = (e: React.MouseEvent) => {
    const triggered = registerLogoTap();
    if (triggered) {
      e.preventDefault();
    } else {
      navigate('/');
    }
  };

  if (general.maintenanceMode && !data.isAdminAuthenticated) {
    return (
      <div className={`min-h-screen bg-[var(--bg)] text-[var(--fg)] ${grainClass} flex flex-col justify-between p-6 md:p-12`}>
        <header>
          <button
            type="button"
            onClick={() => registerLogoTap()}
            className="font-logo text-left tracking-tight text-[var(--fg)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            style={{
              fontSize: `${Math.max(20, logo.fontSizeHeader)}px`,
              letterSpacing: logo.letterSpacing,
              color: resolveLogoColor(logo.color),
            }}
          >
            {logo.text || 'SARAN K'}
          </button>
        </header>
        <main className="mx-auto max-w-2xl py-20">
          <p className="mb-3 font-mono-tabular text-xs text-[var(--accent)]">Studio Maintenance</p>
          <h1 className="font-heading text-3xl font-bold tracking-tight md:text-5xl">
            Archive Temporarily Offline
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--muted)]">
            {general.maintenanceMessage || 'Scheduled updates are underway.'}
          </p>
        </main>
        <footer className="border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)]">
          {footer.copyrightText}
        </footer>
      </div>
    );
  }

  return (
    <>
      {loaderOverlay}
      <div className={`relative min-h-screen bg-[var(--bg)] text-[var(--fg)] ${grainClass} flex flex-col overflow-x-hidden`}>
      {/* Subtle atmospheric ambient glow inspired by contemporary studio interfaces */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute -top-24 left-1/4 h-[28rem] w-[28rem] rounded-full opacity-[0.06] blur-[130px]"
          style={{ backgroundColor: 'var(--accent)' }}
        />
        <div
          className="absolute right-1/5 bottom-1/4 h-[32rem] w-[32rem] rounded-full opacity-[0.04] blur-[150px]"
          style={{ backgroundColor: 'var(--fg)' }}
        />
      </div>

      {/* Floating Centered Glass-Dock Navbar (3-Zone Contract) */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex flex-col items-center px-3 pt-4 sm:px-6 sm:pt-5">
        <motion.div
          initial={theme.animationsEnabled ? { y: -24, opacity: 0 } : false}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-4 rounded-full border border-[var(--border)]/90 bg-[var(--bg)]/80 px-4 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.07)] backdrop-blur-2xl dark:shadow-[0_10px_36px_rgba(0,0,0,0.45)] sm:px-5"
        >
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={handleLogoInteraction}
            className="flex shrink-0 cursor-pointer items-center whitespace-nowrap pl-1 text-left transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            style={{
              fontFamily: 'var(--font-logo)',
              fontSize: `${logo.fontSizeHeader || 19}px`,
              letterSpacing: logo.letterSpacing || '-0.04em',
              color: resolveLogoColor(logo.color),
            }}
            title="Saran K"
          >
            {logo.imageUrl ? (
              <img
                src={logo.imageUrl}
                alt={logo.text || 'SARAN K'}
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain"
              />
            ) : (
              logo.text || 'SARAN K'
            )}
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {data.navigation.map((item) =>
              item.is_external ? (
                <a
                  key={item.id}
                  href={safeHref(item.destination)}
                  target={item.open_in_new_tab ? '_blank' : undefined}
                  rel={item.open_in_new_tab ? 'noopener noreferrer' : undefined}
                  className="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                >
                  {item.label}
                </a>
              ) : (
                <NavLink
                  key={item.id}
                  to={item.destination}
                  end={item.destination === '/'}
                  className={({ isActive }) =>
                    `shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-[var(--fg)] text-[var(--bg)] shadow-xs'
                        : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
          </nav>

          {/* Zone 3: Theme Switch + 1 Primary CTA + Mobile Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleColorMode}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/70 text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
              aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {colorMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {data.isAdminAuthenticated ? (
              <button
                type="button"
                onClick={() => setCmsOpen(true)}
                className="hidden items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition-transform hover:scale-[1.03] active:scale-[0.97] md:inline-flex"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Open CMS
              </button>
            ) : (
              <Link
                to="/contact"
                className="hidden rounded-full bg-[var(--fg)] px-5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--bg)] shadow-sm transition-transform hover:scale-[1.03] active:scale-[0.97] md:inline-flex"
              >
                Contact
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/70 text-[var(--fg)] md:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </motion.div>

        {/* Floating Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto mt-2.5 w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--bg)]/95 p-5 shadow-2xl backdrop-blur-2xl md:hidden"
            >
              <nav className="flex flex-col gap-1.5">
                {data.navigation.map((item) =>
                  item.is_external ? (
                    <a
                      key={item.id}
                      href={safeHref(item.destination)}
                      target={item.open_in_new_tab ? '_blank' : undefined}
                      rel={item.open_in_new_tab ? 'noopener noreferrer' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface)]"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <NavLink
                      key={item.id}
                      to={item.destination}
                      end={item.destination === '/'}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `rounded-xl px-4 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-[var(--fg)] text-[var(--bg)]'
                            : 'text-[var(--fg)] hover:bg-[var(--surface)]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  )
                )}
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-[var(--fg)] px-4 py-3 text-sm font-semibold text-[var(--bg)]"
                >
                  Contact
                </Link>
                {data.isAdminAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setCmsOpen(true);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Open Studio CMS
                  </button>
                )}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 pt-20 sm:pt-24">{children}</main>

      {/* Modern Editorial Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]/45 backdrop-blur-sm">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div
                className="font-logo text-2xl tracking-tight text-[var(--fg)]"
                style={{ fontFamily: 'var(--font-logo)', letterSpacing: logo.letterSpacing }}
              >
                {logo.text || 'SARAN K'}
              </div>
              <p className="mt-2.5 max-w-sm text-sm text-[var(--muted)]">{footer.tagline}</p>
            </div>

            <div className="md:col-span-4">
              <div className="mb-3 text-xs font-semibold text-[var(--fg)]">Archive Sections</div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                {data.navigation.map((n) =>
                  n.is_external ? (
                    <a key={n.id} href={safeHref(n.destination)} className="transition-colors hover:text-[var(--fg)]">
                      {n.label}
                    </a>
                  ) : (
                    <Link key={n.id} to={n.destination} className="transition-colors hover:text-[var(--fg)]">
                      {n.label}
                    </Link>
                  )
                )}
                <Link to="/contact" className="transition-colors hover:text-[var(--fg)]">
                  Contact
                </Link>
              </div>
            </div>

            <div className="md:col-span-3">
              <div className="mb-3 text-xs font-semibold text-[var(--fg)]">Connect</div>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-[var(--muted)]">
                {contact.socialLinks.map((s, idx) => (
                  <a
                    key={idx}
                    href={safeHref(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--accent)]"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)] sm:flex-row sm:items-center">
            <span>{footer.copyrightText}</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={toggleColorMode}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
              >
                {colorMode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{colorMode === 'dark' ? 'Light Canvas' : 'Dark Canvas'}</span>
              </button>
              <a href={`mailto:${contact.email}`} className="font-mono-tabular hover:text-[var(--fg)]">
                {contact.email}
              </a>
            </div>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 rounded-full border border-[var(--fg)] bg-[var(--fg)] px-5 py-2.5 text-xs font-medium text-[var(--bg)] shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
    </>
  );
};
