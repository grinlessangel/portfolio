import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Send } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { apiRequest, safeHref } from '../lib/api';

export const ContactPage: React.FC = () => {
  const { data } = useSite();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inquiryType, setInquiryType] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) return null;
  const { contact, theme } = data.settings;
  const animate = theme.animationsEnabled;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          inquiryType: inquiryType || contact.inquiryTypes[0] || 'General',
          subject,
          message,
        }),
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, filter: 'blur(12px)', y: 14 } : false}
        animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Inquiries & Commissions</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          {contact.heading}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">{contact.subheading}</p>
      </motion.div>

      <div className="grid grid-cols-1 gap-8 pt-10 lg:grid-cols-12">
        {/* Direct Channels */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/55 p-6 backdrop-blur-sm sm:p-7">
            <div className="font-mono-tabular text-xs text-[var(--muted)]">Direct Email</div>
            <a
              href={`mailto:${contact.email}`}
              className="mt-2 block font-heading text-xl font-bold text-[var(--fg)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
            >
              {contact.email}
            </a>
            <p className="mt-4 text-sm text-[var(--muted)]">{contact.availabilityText}</p>
            <p className="mt-2 font-mono-tabular text-xs text-[var(--muted)]">{contact.location}</p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 p-6 backdrop-blur-sm sm:p-7">
            <h2 className="font-heading text-base font-bold">Social & Audio Channels</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {contact.socialLinks.map((s, idx) => (
                <a
                  key={idx}
                  href={safeHref(s.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] hover:text-[var(--accent)]"
                >
                  <span>{s.label}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7">
          {submitted ? (
            <div className="rounded-3xl border border-[var(--fg)] bg-[var(--surface)]/55 p-8 sm:p-10">
              <h2 className="font-heading text-2xl font-bold">Message Received</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Thank you for reaching out. Your inquiry has been stored in the studio inbox and Saran will respond directly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 rounded-full bg-[var(--fg)] px-6 py-2.5 text-xs font-semibold text-[var(--bg)]"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--bg)]/85 p-6 backdrop-blur-md sm:p-8">
              {error && (
                <div className="rounded-xl border border-red-600/40 bg-red-600/10 px-4 py-3 text-xs text-red-700 dark:text-red-400">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]" htmlFor="c-name">
                    Name
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]" htmlFor="c-email">
                    Email
                  </label>
                  <input
                    id="c-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]" htmlFor="c-type">
                    Inquiry Scope
                  </label>
                  <select
                    id="c-type"
                    value={inquiryType || contact.inquiryTypes[0] || 'General'}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg)]"
                  >
                    {contact.inquiryTypes.map((t, idx) => (
                      <option key={idx} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]" htmlFor="c-subject">
                    Subject
                  </label>
                  <input
                    id="c-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Project or collaboration title"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]" htmlFor="c-msg">
                  Message
                </label>
                <textarea
                  id="c-msg"
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share context, timeline, or ideas..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg)]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
