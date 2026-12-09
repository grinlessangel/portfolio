import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest } from '../lib/api';
import type { EducationItem, ExperienceItem } from '../types/cms';

export const AboutPage: React.FC = () => {
  const { data } = useSite();
  const [expData, setExpData] = useState<{ experience: ExperienceItem[]; education: EducationItem[] } | null>(null);

  useEffect(() => {
    apiRequest<{ experience: ExperienceItem[]; education: EducationItem[] }>('/api/public/experience')
      .then(setExpData)
      .catch(() => {});
  }, []);

  if (!data) return null;
  const { about, theme } = data.settings;
  const animate = theme.animationsEnabled;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-10"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Profile · Saran K</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          {about.heading}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[var(--muted)]">{about.lead}</p>
      </motion.div>

      {/* Bio + Portrait Split */}
      <motion.div
        initial={animate ? { opacity: 0, y: 18 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 items-stretch gap-8 border-b border-[var(--border)] py-12 lg:grid-cols-12"
      >
        <div className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--bg)]/85 p-6 backdrop-blur-md sm:p-9 lg:col-span-7">
          <div>
            <h2 className="font-heading text-xl font-bold">Biography</h2>
            <p className="mt-3 text-base leading-relaxed whitespace-pre-line text-[var(--fg)]/90">{about.bio}</p>
          </div>
          <div className="border-t border-[var(--border)] pt-6">
            <h2 className="font-heading text-xl font-bold">Creative Philosophy</h2>
            <p className="mt-3 text-base leading-relaxed whitespace-pre-line text-[var(--muted)]">{about.philosophy}</p>
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-5">
          <MediaFallback
            src={about.portraitUrl}
            alt="Saran K Studio"
            aspectClass="aspect-[4/3] lg:h-full w-full object-cover"
            fallbackTitle="SARAN K"
          />
        </div>
      </motion.div>

      {/* Skills, Tools, Interests */}
      <motion.div
        initial={animate ? { opacity: 0, y: 18 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 gap-6 border-b border-[var(--border)] py-12 md:grid-cols-3"
      >
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-6 backdrop-blur-sm">
          <h2 className="border-b border-[var(--border)] pb-3 font-heading text-lg font-bold">Disciplines & Skills</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--fg)]">
            {about.skills.map((skill, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs text-[var(--accent)]">{String(i + 1).padStart(2, '0')}</span>
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-6 backdrop-blur-sm">
          <h2 className="border-b border-[var(--border)] pb-3 font-heading text-lg font-bold">Tools & Software</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--fg)]">
            {about.tools.map((tool, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs text-[var(--muted)]">/</span>
                <span>{tool}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-6 backdrop-blur-sm">
          <h2 className="border-b border-[var(--border)] pb-3 font-heading text-lg font-bold">Personal Interests</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--fg)]">
            {about.interests.map((interest, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs text-[var(--muted)]">·</span>
                <span>{interest}</span>
              </li>
            ))}
          </ul>
        </div>
      </motion.div>

      {/* Education & Experience Snapshot */}
      {expData && (
        <div className="grid grid-cols-1 gap-8 border-b border-[var(--border)] py-12 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/35 p-6 sm:p-8">
            <h2 className="mb-6 font-heading text-xl font-bold">Education</h2>
            <div className="space-y-6">
              {expData.education.map((edu) => (
                <div key={edu.id} className="border-b border-[var(--border)] pb-5 last:border-none">
                  <div className="font-mono-tabular text-xs text-[var(--muted)]">
                    {edu.start_date} — {edu.end_date}
                  </div>
                  <h3 className="mt-1 font-heading text-base font-bold">{edu.degree}</h3>
                  <div className="text-sm font-medium text-[var(--accent)]">
                    {edu.institution} {edu.field ? `· ${edu.field}` : ''}
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">{edu.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/35 p-6 sm:p-8">
            <h2 className="mb-6 font-heading text-xl font-bold">Work & Collaborations</h2>
            <div className="space-y-6">
              {expData.experience.map((exp) => (
                <div key={exp.id} className="border-b border-[var(--border)] pb-5 last:border-none">
                  <div className="font-mono-tabular text-xs text-[var(--muted)]">
                    {exp.start_date} — {exp.isCurrent ? 'Present' : exp.end_date}
                  </div>
                  <h3 className="mt-1 font-heading text-base font-bold">{exp.position}</h3>
                  <div className="text-sm font-medium text-[var(--accent)]">{exp.organization}</div>
                  <p className="mt-2 text-sm text-[var(--muted)]">{exp.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Achievement Timeline */}
      <motion.div
        initial={animate ? { opacity: 0, y: 18 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="pt-12"
      >
        <h2 className="mb-6 font-heading text-xl font-bold">Timeline of Milestones</h2>
        <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 px-6 backdrop-blur-sm">
          {about.timeline.map((item, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-3 py-5 md:grid-cols-12">
              <div className="font-mono-tabular text-sm font-semibold text-[var(--accent)] md:col-span-2">
                {item.year}
              </div>
              <div className="font-heading text-base font-bold md:col-span-4">{item.title}</div>
              <div className="text-sm leading-relaxed text-[var(--muted)] md:col-span-6">{item.detail}</div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
