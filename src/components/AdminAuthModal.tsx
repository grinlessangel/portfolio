import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSite } from '../context/SiteContext';

interface AuthStatusResponse {
  authenticated: boolean;
  username: string | null;
  needsSetup: boolean;
  defaultUsernameHint: string;
}

export const AdminAuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, setCmsOpen, reloadSite, showToast } = useSite();
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('saran');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!authModalOpen) return;
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    setStatusLoading(true);
    apiRequest<AuthStatusResponse>('/api/auth/status')
      .then((res) => {
        if (res.authenticated) {
          setAuthModalOpen(false);
          setCmsOpen(true);
          return;
        }
        setNeedsSetup(res.needsSetup);
        setUsername(res.defaultUsernameHint || 'saran');
      })
      .catch(() => {
        setAuthModalOpen(false);
      })
      .finally(() => setStatusLoading(false));
  }, [authModalOpen, setAuthModalOpen, setCmsOpen]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (needsSetup) {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      await reloadSite();
      setAuthModalOpen(false);
      setCmsOpen(true);
      showToast(needsSetup ? 'Administrator account claimed.' : 'Signed in to Studio CMS.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      // Per security spec: return user to the normal public website on failed authentication
      setAuthModalOpen(false);
      showToast(msg.includes('Too many') ? msg : 'Authentication unsuccessful.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Administrator Access"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAuthModalOpen(false);
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-6 text-[var(--fg)] shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[var(--accent)]" />
            <div>
              <h2 className="font-heading text-base font-bold tracking-tight">
                {needsSetup ? 'Initialize Studio Admin' : 'Studio Admin Access'}
              </h2>
              <p className="text-xs text-[var(--muted)]">
                {needsSetup
                  ? 'Set the initial administrator password for this instance.'
                  : 'Verify credentials to unlock the content dashboard.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {statusLoading ? (
          <div className="py-8 text-center font-mono-tabular text-xs text-[var(--muted)]">
            Checking session status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {localError && (
              <div className="border border-red-600/40 bg-red-600/10 px-3 py-2 text-xs text-red-700 dark:text-red-400">
                {localError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]" htmlFor="cms-username">
                Username
              </label>
              <input
                id="cms-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none focus:border-[var(--fg)]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]" htmlFor="cms-password">
                {needsSetup ? 'Create Password (min 8 chars)' : 'Password'}
              </label>
              <input
                id="cms-password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none focus:border-[var(--fg)]"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]" htmlFor="cms-confirm">
                  Confirm Password
                </label>
                <input
                  id="cms-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none focus:border-[var(--fg)]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-full border border-[var(--border)] px-5 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[var(--fg)] px-5 py-2 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? 'Verifying...' : needsSetup ? 'Claim Admin Access' : 'Sign In'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
