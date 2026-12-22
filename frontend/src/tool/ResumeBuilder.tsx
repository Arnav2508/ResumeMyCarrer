import { useState } from 'react'
import type { ReactNode } from 'react'
import { Download, FileText, Loader2, Palette, Plus, Save, Trash2 } from 'lucide-react'
import type { StructuredResume } from './types'
import { newId } from './resume'

interface ResumeBuilderProps {
  resume: StructuredResume
  exporting: boolean
  onChange: (next: StructuredResume) => void
  onExportPdf: (template: Template, accentColor: string) => void
  onExportWord: () => void
  onSaveVersion: (label: string) => void
}

type Template = 'modern' | 'executive' | 'minimal'

const TEMPLATES: { id: Template; name: string; desc: string }[] = [
  { id: 'modern', name: 'Modern', desc: 'Clean letters with a colour of your choice' },
  { id: 'executive', name: 'Executive Classic', desc: 'Traditional serif letters' },
  { id: 'minimal', name: 'Minimal', desc: 'Plain and dark, no colour' },
]
const ACCENTS = ['#8A6116', '#2B2721', '#0F766E', '#1D4ED8']

const CONTACT: [keyof StructuredResume & ('full_name' | 'headline' | 'email' | 'phone' | 'location' | 'linkedin' | 'github'), string][] = [
  ['full_name', 'Full name'], ['headline', 'Headline, for example Computer Engineering Student'], ['email', 'Email'],
  ['phone', 'Phone'], ['location', 'City'], ['linkedin', 'LinkedIn link'], ['github', 'GitHub link'],
]

export function ResumeBuilder({ resume, exporting, onChange, onExportPdf, onExportWord, onSaveVersion }: ResumeBuilderProps) {
  const [template, setTemplate] = useState<Template>('modern')
  const [accent, setAccent] = useState(ACCENTS[0])
  const [skillInput, setSkillInput] = useState('')
  const [versionLabel, setVersionLabel] = useState('My resume')

  const update = (change: Partial<StructuredResume>) => onChange({ ...resume, ...change })
  const addSkill = () => {
    const skill = skillInput.trim()
    if (skill && !resume.skills.includes(skill)) update({ skills: [...resume.skills, skill] })
    setSkillInput('')
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-2xl text-ink">Resume Builder</h2>
          <p className="mt-1 text-sm text-muted">Edit anything, choose a design, then download it.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} aria-label="Version name" maxLength={100} className="input-dark !w-44 py-2 text-xs" />
          <button onClick={() => onSaveVersion(versionLabel.trim() || 'My resume')} className="btn-secondary">
            <Save className="h-4 w-4 text-gold" />
            Save Version
          </button>
          <button onClick={onExportWord} disabled={exporting} className="btn-secondary">
            <FileText className="h-4 w-4 text-gold" />
            Download Word
          </button>
          <button onClick={() => onExportPdf(template, accent)} disabled={exporting} className="btn-primary">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            onClick={() => setTemplate(t.id)}
            aria-pressed={template === t.id}
            className={`rounded-xl border p-3.5 text-left transition-all ${template === t.id ? 'border-gold bg-gold/10' : 'border-line bg-sheet hover:border-gold'}`}
          >
            <div className="text-sm font-semibold text-ink">{t.name}</div>
            <div className="mt-0.5 text-2xs text-muted">{t.desc}</div>
          </button>
        ))}
        <div className="flex flex-col justify-center rounded-xl border border-line bg-sheet p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-soft">
            <Palette className="h-3.5 w-3.5 text-gold" />
            Modern colour
          </div>
          <div className="mt-2 flex gap-2">
            {ACCENTS.map((hex) => (
              <button
                key={hex}
                onClick={() => { setAccent(hex); setTemplate('modern') }}
                className={`h-6 w-6 rounded-full border-2 transition ${accent === hex && template === 'modern' ? 'scale-110 border-ink' : 'border-transparent'}`}
                style={{ backgroundColor: hex }}
                aria-label={`Use colour ${hex}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-6">
          <Panel title="Name & Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              {CONTACT.map(([key, label]) => (
                <input key={key} value={resume[key]} onChange={(e) => update({ [key]: e.target.value })} placeholder={label} aria-label={label} className="input-dark" />
              ))}
            </div>
          </Panel>

          <Panel title="Summary">
            <textarea rows={3} value={resume.summary} onChange={(e) => update({ summary: e.target.value })} aria-label="Summary" className="input-dark resize-y" />
          </Panel>

          <Panel title="Skills">
            <div className="flex gap-2">
              <input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addSkill() }}
                placeholder="Add a skill you really have"
                aria-label="New skill"
                className="input-dark"
              />
              <button onClick={addSkill} className="btn-secondary shrink-0"><Plus className="h-4 w-4" />Add</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {resume.skills.map((skill) => (
                <span key={skill} className="inline-flex items-center gap-1 rounded-md border border-line bg-paper/60 px-2 py-1 text-xs text-ink">
                  {skill}
                  <button onClick={() => update({ skills: resume.skills.filter((s) => s !== skill) })} className="px-1 text-muted hover:text-bad" aria-label={`Remove ${skill}`}>×</button>
                </span>
              ))}
            </div>
          </Panel>

          <EntryPanel
            title="Experience" addLabel="Add job" items={resume.experience}
            fields={[['role', 'Job title'], ['company', 'Company'], ['location', 'City'], ['dates', 'Dates']]}
            onChange={(experience) => update({ experience })}
            onAdd={() => update({ experience: [...resume.experience, { id: newId('exp'), role: '', company: '', location: '', dates: '', bullets: [''] }] })}
          />
          <EntryPanel
            title="Projects" addLabel="Add project" items={resume.projects}
            fields={[['name', 'Project name'], ['tech_stack', 'Tools used'], ['dates', 'Dates'], ['url', 'Link']]}
            onChange={(projects) => update({ projects })}
            onAdd={() => update({ projects: [...resume.projects, { id: newId('proj'), name: '', tech_stack: '', dates: '', url: '', bullets: [''] }] })}
          />
          <EntryPanel
            title="Education" addLabel="Add education" items={resume.education}
            fields={[['degree', 'Degree or course'], ['institution', 'College or school'], ['dates', 'Years'], ['details', 'CGPA or other details']]}
            onChange={(education) => update({ education })}
            onAdd={() => update({ education: [...resume.education, { id: newId('edu'), degree: '', institution: '', dates: '', details: '' }] })}
          />
          <Panel title="Certificates & Additional Information">
            <textarea
              rows={4}
              value={resume.certifications.join('\n')}
              onChange={(e) => update({ certifications: e.target.value ? e.target.value.split('\n') : [] })}
              placeholder="One per line: certificates, achievements, activities, languages"
              aria-label="Certificates and additional information, one per line"
              className="input-dark resize-y"
            />
          </Panel>
        </div>

        <div className="xl:col-span-6">
          <Preview resume={resume} template={template} color={template === 'modern' ? accent : '#2B2721'} />
        </div>
      </div>
    </div>
  )
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass-panel space-y-3 rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

interface EntryPanelProps<T> {
  title: string
  addLabel: string
  items: T[]
  fields: [keyof T & string, string][]
  onChange: (items: T[]) => void
  onAdd: () => void
}

// Jobs, projects and education are edited the same way: a few short fields, then bullet points if it has them.
function EntryPanel<T extends { id: string; bullets?: string[] }>({ title, addLabel, items, fields, onChange, onAdd }: EntryPanelProps<T>) {
  const change = (id: string, part: Partial<T>) => onChange(items.map((item) => (item.id === id ? { ...item, ...part } : item)))
  const setBullets = (id: string, bullets: string[]) => change(id, { bullets } as Partial<T>)
  const small = 'inline-flex items-center gap-1 text-xs text-gold hover:text-ink'
  return (
    <Panel title={title} action={<button onClick={onAdd} className={small}><Plus className="h-3.5 w-3.5" />{addLabel}</button>}>
      {items.length === 0 && <p className="text-xs text-muted">Nothing here yet.</p>}
      {items.map((item) => (
        <div key={item.id} className="space-y-2 rounded-xl border border-line bg-paper/60 p-3.5">
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map(([key, label]) => (
              <input key={key} value={item[key] as string} onChange={(e) => change(item.id, { [key]: e.target.value } as Partial<T>)} placeholder={label} aria-label={label} className="input-dark py-1.5 text-xs" />
            ))}
          </div>
          {item.bullets?.map((bullet, index) => (
            <div key={index} className="flex items-start gap-2">
              <textarea
                rows={2} value={bullet} aria-label={`Bullet ${index + 1}`} className="input-dark text-xs"
                onChange={(e) => setBullets(item.id, item.bullets!.map((old, i) => (i === index ? e.target.value : old)))}
              />
              <button onClick={() => setBullets(item.id, item.bullets!.filter((_, i) => i !== index))} className="mt-2 text-muted hover:text-bad" aria-label="Delete bullet">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex justify-between">
            {item.bullets ? <button onClick={() => setBullets(item.id, [...item.bullets!, ''])} className={small}><Plus className="h-3.5 w-3.5" />Bullet</button> : <span />}
            <button onClick={() => onChange(items.filter((other) => other.id !== item.id))} className="text-xs text-muted hover:text-bad">Remove</button>
          </div>
        </div>
      ))}
    </Panel>
  )
}

function Preview({ resume, template, color }: { resume: StructuredResume; template: Template; color: string }) {
  const contact = [resume.email, resume.phone, resume.location, resume.linkedin, resume.github].filter(Boolean).join('  |  ')
  const title = (text: string) => <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider" style={{ color }}>{text}</h4>
  const entry = (id: string, heading: string, dates: string, below: string, bullets: string[] = []) => (
    <div key={id} className="mb-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-bold">{heading}</span>
        <span className="shrink-0 text-muted">{dates}</span>
      </div>
      {below && <div className="text-muted">{below}</div>}
      <ul className="list-disc space-y-0.5 pl-4">{bullets.filter((b) => b.trim()).map((b, i) => <li key={i}>{b}</li>)}</ul>
    </div>
  )
  const list = (parts: string[], mark: string) => parts.filter(Boolean).join(mark)
  return (
    <article
      className={`sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-line bg-white p-7 text-[11.5px] leading-[1.45] text-ink shadow-md [overflow-wrap:anywhere] sm:p-9 ${template === 'executive' ? 'font-[Times_New_Roman,serif]' : 'font-sans'}`}
      aria-label="Resume preview"
      tabIndex={0}
    >
      <div className="text-[24px] font-bold leading-tight" style={{ color }}>{resume.full_name || 'Your Name'}</div>
      {resume.headline && <div className="text-muted">{resume.headline}</div>}
      {contact && <div className="text-muted">{contact}</div>}
      <hr className="my-3 border-t" style={{ borderColor: color, borderTopWidth: template === 'modern' ? 2 : 1 }} />
      {resume.summary && <section className="mb-3">{title('Summary')}<p>{resume.summary}</p></section>}
      {resume.skills.length > 0 && <section className="mb-3">{title('Skills')}<p>{resume.skills.join(', ')}</p></section>}
      {resume.experience.length > 0 && <section className="mb-3">{title('Experience')}{resume.experience.map((job) => entry(job.id, list([job.role, job.company], ' | '), job.dates, job.location, job.bullets))}</section>}
      {resume.projects.length > 0 && <section className="mb-3">{title('Projects')}{resume.projects.map((p) => entry(p.id, p.name, p.dates, list([p.tech_stack, p.url], ' | '), p.bullets))}</section>}
      {resume.education.length > 0 && <section className="mb-3">{title('Education')}{resume.education.map((e) => entry(e.id, list([e.degree, e.institution], ', '), e.dates, e.details))}</section>}
      {resume.certifications.some((line) => line.trim()) && (
        <section>{title('Certificates and Additional Information')}
          <ul className="list-disc pl-4">{resume.certifications.filter((line) => line.trim()).map((line, i) => <li key={i}>{line}</li>)}</ul>
        </section>
      )}
    </article>
  )
}
