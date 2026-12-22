import type { ExperienceItem, ProjectItem, StructuredResume, WrittenEntry, WrittenResume } from './types'

export const newId = (kind: string) => `${kind}-${Math.random().toString(36).slice(2, 10)}`

export const EMPTY_RESUME: StructuredResume = {
  full_name: '', headline: '', email: '', phone: '', location: '', linkedin: '', github: '',
  summary: '', skills: [], experience: [], projects: [], education: [], certifications: [],
}

const join = (parts: string[], mark: string) => parts.map((part) => part.trim()).filter(Boolean).join(mark)

/** The resume as plain text, without the name and contact details, so they never reach the AI. */
export function resumeToText(resume: StructuredResume): string {
  const parts: [string, string[]][] = [
    ['Summary', [resume.headline, resume.summary]],
    ['Skills', [resume.skills.join(', ')]],
    ['Experience', resume.experience.flatMap((job) => [join([job.role, job.company, job.location, job.dates], ' | '), ...job.bullets])],
    ['Projects', resume.projects.flatMap((project) => [join([project.name, project.tech_stack, project.dates], ' | '), ...project.bullets])],
    ['Education', resume.education.flatMap((item) => [join([item.degree, item.institution, item.dates], ' | '), item.details])],
    ['Achievements', resume.certifications],
  ]
  return parts
    .map(([title, lines]) => [title, lines.filter((line) => line.trim())] as const)
    .filter(([, lines]) => lines.length > 0)
    .map(([title, lines]) => [title, ...lines].join('\n'))
    .join('\n')
}

/** The shape that the Word export expects. */
export function toWordFile(resume: StructuredResume) {
  const entry = (heading: string, detail: string, bullets: string[], url = '') => ({
    heading, detail, url, bullets: bullets.filter((text) => text.trim()).map((text) => ({ text })),
  })
  return {
    name: resume.full_name,
    contact: join([resume.email, resume.phone, resume.location, resume.linkedin, resume.github], ' | '),
    summary: join([resume.headline, resume.summary], '. '),
    skills: resume.skills,
    sections: [
      { title: 'Experience', entries: resume.experience.map((job) => entry(job.role, join([job.company, job.location, job.dates], ' | '), job.bullets)) },
      { title: 'Projects', entries: resume.projects.map((p) => entry(p.name, join([p.tech_stack, p.dates], ' | '), p.bullets, p.url)) },
      { title: 'Education', entries: resume.education.map((item) => entry(item.degree, join([item.institution, item.dates, item.details], ' | '), [])) },
      { title: 'Certificates and Additional Information', entries: resume.certifications.filter((line) => line.trim()).map((line) => entry(line, '', [])) },
    ].filter((section) => section.entries.length > 0),
  }
}

const squeeze = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * Put the AI's checked text into the editable resume. Names, dates, education and contact details stay
 * as the user wrote them: only the summary, the skills and the bullet points change, and projects are added.
 */
export function applyWritten(old: StructuredResume, { resume }: WrittenResume): StructuredResume {
  const entriesOf = (...titles: string[]) => resume.sections.filter((s) => titles.includes(s.title)).flatMap((s) => s.entries)
  const bulletsOf = (entry: WrittenEntry) => entry.bullets.map((bullet) => bullet.text)

  function merge<T extends { id: string; bullets: string[] }>(oldItems: T[], entries: WrittenEntry[], nameOf: (item: T) => string, create: (entry: WrittenEntry) => T): T[] {
    const used = new Set<string>()
    return entries.map((entry) => {
      const heading = squeeze(entry.heading)
      const same = oldItems.find((item) => !used.has(item.id) && nameOf(item) && heading.includes(squeeze(nameOf(item))))
      if (!same) return create(entry)
      used.add(same.id)
      return { ...same, bullets: entry.bullets.length ? bulletsOf(entry) : same.bullets }
    })
  }

  const experience = merge<ExperienceItem>(old.experience, entriesOf('Experience'), (job) => job.role, (entry) => ({
    id: newId('exp'), role: entry.heading, company: entry.detail, location: '', dates: '', bullets: bulletsOf(entry),
  }))
  const projects = merge<ProjectItem>(old.projects, entriesOf('Projects'), (project) => project.name, (entry) => ({
    id: newId('proj'), name: entry.heading, tech_stack: entry.detail, dates: '', url: entry.url, bullets: bulletsOf(entry),
  }))
  const known = squeeze(old.certifications.join(' '))
  const extra = entriesOf('Certificates')
    .filter((entry) => !known.includes(squeeze(entry.heading)))
    .map((entry) => join([entry.heading, entry.detail], ', '))
  // A past job is never dropped, even if the AI left it out.
  const forgotten = old.experience.filter((job) => !experience.some((item) => item.id === job.id))
  return {
    ...old,
    summary: resume.summary || old.summary,
    skills: resume.skills,
    experience: [...experience, ...forgotten],
    projects,
    certifications: [...old.certifications, ...extra],
  }
}
