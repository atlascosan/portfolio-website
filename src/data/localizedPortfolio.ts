import { translate, useLocale } from '../lib/i18n';
import type { Locale } from '../lib/locale';
import { education, experiences, profile, projects, skills, training } from './portfolio';

function localize(locale: Locale) {
  const t = (text: string) => translate(locale, text);
  const entries = (rows: typeof experiences) => rows.map(row => ({
    ...row,
    organization: t(row.organization),
    role: t(row.role),
    dates: t(row.dates),
    description: t(row.description),
    current: /present/i.test(row.dates),
  }));
  return {
    profile: {
      ...profile,
      focus: t(profile.focus),
      intro: t(profile.intro),
      location: t(profile.location),
      availability: t(profile.availability),
      cv: locale === 'tr' ? '/assets/atlas-deha-cosan-cv-tr.pdf?v=2' : profile.cv,
    },
    projects: projects.map(project => ({
      ...project,
      title: t(project.title),
      shortTitle: t(project.shortTitle),
      category: t(project.category),
      summary: t(project.summary),
      technologies: project.technologies.map(t),
      problem: t(project.problem),
      contribution: t(project.contribution),
      workflow: project.workflow.map(t),
      decisions: project.decisions.map(t),
      outcomes: project.outcomes.map(t),
      links: project.links.map(link => ({ ...link, label: t(link.label) })),
      screenshotCaption: t(project.screenshotCaption),
    })),
    education: entries(education),
    experiences: entries(experiences),
    training: entries(training),
    skills: skills.map(group => ({ group: t(group.group), items: group.items.map(t) })),
  };
}

export const localizedPortfolio = { en: localize('en'), tr: localize('tr') };

export function usePortfolio() {
  return localizedPortfolio[useLocale().locale];
}
