import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Lock, Mail, Moon, Sun, X } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { resolveLogoColor, safeHref } from '../lib/api';
import type { GeneralSettings } from '../types/cms';

interface MaintenanceViewProps {
  previewGeneral?: GeneralSettings;
  onClosePreview?: () => void;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  previewGeneral,
  onClosePreview,
}) => {
  const { data, colorMode, toggleColorMode, registerLogoTap, setAuthModalOpen } = useSite();
  if (!data) return null;

  const general = previewGeneral || data.settings.general;
  const { logo, theme, contact, footer } = data.settings;
  const grainClass = theme.grainEnabled ? 'swiss-grain' : '';
  const animate = theme.animationsEnabled;

  const title = general.maintenanceTitle?.trim() || 'Archive Temporarily Offline';
  const eta = general.maintenanceEta?.trim();
  const message =
    general.maintenanceMessage?.trim() ||
    'The studio archive is undergoing scheduled curation. Check back shortly.';

  return (
    <div
      className={`relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[var(--bg)] text-[var(--fg)] ${grainClass}`}
    >
      {/* Subtle Ambient Accent */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute -top-24 left-1/4 h-[26rem] w-[26rem] rounded-full opacity-[0.07] blur-[130px]"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </div>

      {/* Preview Mode Return Bar */}
      {onClosePreview && (
        <div className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-xs">
          <span className="font-mono-tabular font-semibold text-[var(--accent)]">
            Maintenance Screen Preview
          </span>
          <button
            type="button"
            onClick={onClosePreview}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--fg)] px-4 py-1.5 text-xs font-semibold text-[var(--bg)]"
          >
            <X className="h-3.5 w-3.5" /> Close Preview
          </button>
        </div>
      )}

      {/* Top Architectural Header */}
      <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between border-b border-[var(--border)] px-5 py-6 sm:px-10">
        <button
          type="button"
          onClick={() => registerLogoTap()}
          className="font-logo cursor-pointer text-left tracking-tight text-[var(--fg)] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          style={{
            fontFamily: 'var(--font-logo)',
            fontSize: `${Math.max(20, logo.fontSizeHeader || 20)}px`,
            letterSpacing: logo.letterSpacing || '-0.04em',
            color: resolveLogoColor(logo.color),
          }}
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

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleColorMode}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/70 text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
            aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {colorMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!onClosePreview && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Studio Login</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Maintenance Editorial Stage */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-16 sm:px-10 lg:py-24">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          <motion.div
            initial={animate ? { opacity: 0, y: 18 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-8"
          >
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-xs text-[var(--accent)]">
              <span>Studio Curation Notice</span>
              {eta && (
                <>
                  <span aria-hidden="true" className="text-[var(--muted)]">
                    ·
                  </span>
                  <span className="text-[var(--muted)]">Expected Return: {eta}</span>
                </>
              )}
            </div>

            <h1 className="mt-4 font-heading text-4xl leading-[1.05] font-bold tracking-tight text-[var(--fg)] [text-wrap:balance] sm:text-6xl">
              {title}
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              {message}
            </p>

            {/* Accent Kinetic Bar */}
            <div className="mt-8 h-[2px] w-40 overflow-hidden bg-[var(--border)]">
              <motion.div
                className="h-full w-16 bg-[var(--accent)]"
                animate={animate ? { x: ['-100%', '280%'] } : undefined}
                transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
              />
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Mail className="h-4 w-4" />
                  <span>Direct Studio Email</span>
                </a>
              )}
              <span className="font-mono-tabular text-xs text-[var(--muted)]">
                {contact.location}
              </span>
            </div>
          </motion.div>

          {/* Direct Channels & Availability Card */}
          <motion.aside
            initial={animate ? { opacity: 0, y: 20 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]/55 p-6 backdrop-blur-md sm:p-8 lg:col-span-4"
          >
            <div className="font-mono-tabular text-xs text-[var(--muted)]">Studio Availability</div>
            <p className="mt-2 text-sm font-medium text-[var(--fg)]">
              {contact.availabilityText || 'Open to commissions and creative collaborations.'}
            </p>

            {contact.socialLinks.length > 0 && (
              <div className="mt-6 border-t border-[var(--border)] pt-5">
                <div className="mb-3 font-mono-tabular text-xs text-[var(--muted)]">
                  Active Channels
                </div>
                <div className="space-y-2">
                  {contact.socialLinks.map((link, idx) => (
                    <a
                      key={idx}
                      href={safeHref(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-4 py-2.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] hover:text-[var(--accent)]"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      </main>

      {/* Footer */}
      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] px-5 py-6 text-xs text-[var(--muted)] sm:px-10">
        <span>{footer.copyrightText}</span>
        <span>{footer.tagline}</span>
      </footer>
    </div>
  );
};
