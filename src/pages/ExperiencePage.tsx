import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink } from 'lucide-react';
import { MediaFallback } from '../components/MediaFallback';
import { useSite } from '../context/SiteContext';
import { apiRequest, safeHref } from '../lib/api';
import type { EducationItem, ExperienceItem } from '../types/cms';

export const ExperiencePage: React.FC = () => {
  const { data } = useSite();
  const animate = data?.settings?.theme?.animationsEnabled ?? true;

  const [experience, setExperience] = useState<ExperienceItem[]>([]);
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ experience: ExperienceItem[]; education: EducationItem[] }>('/api/public/experience')
      .then((res) => {
        setExperience(res.experience);
        setEducation(res.education);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:py-16">
      <motion.div
        initial={animate ? { opacity: 0, y: 14 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="border-b border-[var(--border)] pb-8"
      >
        <span className="font-mono-tabular text-xs text-[var(--accent)]">Practice & Collaborations</span>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight [text-wrap:balance] sm:text-5xl">
          Experience & Education
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--muted)]">
          Independent commissions, design internships, creative technology labs, and formal studies.
        </p>
      </motion.div>

      {loading ? (
        <div className="py-16 font-mono-tabular text-xs text-[var(--muted)]">LOADING EXPERIENCE...</div>
      ) : (
        <div className="space-y-16 pt-12">
          {/* Experience List */}
          <section>
            <h2 className="mb-6 border-b border-[var(--border)] pb-3 font-heading text-xl font-bold">
              Professional & Collaborative Roles
            </h2>
            {experience.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No experience entries recorded yet.</p>
            ) : (
              <div className="space-y-5">
                {experience.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={animate ? { opacity: 0, y: 16 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-1 gap-6 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 p-6 backdrop-blur-sm lg:grid-cols-12"
                  >
                    <div className="lg:col-span-3">
                      <div className="font-mono-tabular text-xs text-[var(--muted)]">
                        {item.start_date} — {item.isCurrent ? 'Present' : item.end_date}
                      </div>
                      <div className="mt-1 font-heading text-lg font-bold text-[var(--fg)]">
                        {item.organization}
                      </div>
                      {item.external_url && (
                        <a
                          href={safeHref(item.external_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                        >
                          Website <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className={item.image_url ? 'lg:col-span-6' : 'lg:col-span-9'}>
                      <h3 className="font-heading text-xl font-bold text-[var(--fg)]">{item.position}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{item.description}</p>
                      {item.skills.length > 0 && (
                        <p className="mt-4 font-mono-tabular text-xs text-[var(--fg)]">
                          {item.skills.join(' · ')}
                        </p>
                      )}
                    </div>

                    {item.image_url && (
                      <div className="lg:col-span-3">
                        <MediaFallback
                          src={item.image_url}
                          alt={item.organization}
                          aspectClass="aspect-[4/3] w-full rounded-xl object-cover border border-[var(--border)]"
                        />
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </section>

          {/* Education List */}
          <section>
            <h2 className="mb-6 border-b border-[var(--border)] pb-3 font-heading text-xl font-bold">
              Academic & Studio Training
            </h2>
            {education.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No education entries recorded yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {education.map((edu, idx) => (
                  <motion.div
                    key={edu.id}
                    initial={animate ? { opacity: 0, y: 16 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.2), ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-6 backdrop-blur-sm sm:p-7"
                  >
                    <div className="font-mono-tabular text-xs text-[var(--muted)]">
                      {edu.start_date} — {edu.end_date}
                    </div>
                    <h3 className="mt-2 font-heading text-xl font-bold">{edu.degree}</h3>
                    <div className="mt-1 text-sm font-semibold text-[var(--accent)]">
                      {edu.institution} {edu.field ? `· ${edu.field}` : ''}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{edu.description}</p>
                    {edu.achievements.length > 0 && (
                      <ul className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--fg)]">
                        {edu.achievements.map((a, i) => (
                          <li key={i}>— {a}</li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
