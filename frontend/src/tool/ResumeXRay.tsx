import { useMemo, useState } from 'react'
import { ScanSearch, AlertTriangle, CheckCircle2, XCircle, Wand2, Filter } from 'lucide-react'
import type { AnalyzeResponse, StructuredResume, WeakBulletItem } from './types'
import { getScoreColor } from './utils'

interface ResumeXRayProps {
  resume: StructuredResume
  analysis: AnalyzeResponse
  onGoToRewriter: () => void
}

interface SelectedDiagnostic {
  title: string
  severity: 'high' | 'medium' | 'low' | 'strong'
  original: string
  issues: string[]
  tip: string
}

export function ResumeXRay({ resume, analysis, onGoToRewriter }: ResumeXRayProps) {
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [selected, setSelected] = useState<SelectedDiagnostic | null>(() => {
    const first = analysis.weak_bullets[0]
    if (!first) return null
    return {
      title: first.parent_title,
      severity: first.severity,
      original: first.original,
      issues: first.issues,
      tip: 'Start with what you did, then name the tools. The AI Rewriter can suggest wording.',
    }
  })

  const weakMap = useMemo(() => {
    const map = new Map<string, WeakBulletItem>()
    analysis.weak_bullets.forEach((w) => map.set(w.id, w))
    return map
  }, [analysis.weak_bullets])

  const sectionMap = useMemo(() => {
    const map = new Map<string, (typeof analysis.section_evaluations)[number]>()
    analysis.section_evaluations.forEach((s) => map.set(s.section.toLowerCase(), s))
    return map
  }, [analysis.section_evaluations])

  const getBulletStyle = (wb?: WeakBulletItem) => {
    if (!wb) {
      return 'border-l-4 border-good/70 bg-good/[0.05] hover:bg-good/[0.11]'
    }
    if (wb.severity === 'high') {
      return 'border-l-4 border-bad bg-bad/[0.11] hover:bg-bad/[0.18]'
    }
    if (wb.severity === 'medium') {
      return 'border-l-4 border-warn bg-warn/[0.09] hover:bg-warn/[0.16]'
    }
    return 'border-l-4 border-gold bg-gold/[0.08] hover:bg-gold/[0.14]'
  }

  const getSectionBadge = (name: string) => {
    const sec = sectionMap.get(name.toLowerCase())
    if (!sec) return null
    return (
      <span
        className="rounded-full px-2 py-0.5 text-2xs font-bold"
        style={{
          color: getScoreColor(sec.score),
          backgroundColor: `${getScoreColor(sec.score)}1F`,
        }}
      >
        {sec.score}/100 · {sec.status.replace('_', ' ')}
      </span>
    )
  }

  const highCount = analysis.weak_bullets.filter((w) => w.severity === 'high').length
  const medCount = analysis.weak_bullets.filter((w) => w.severity === 'medium').length
  const totalBullets =
    resume.experience.reduce((acc, e) => acc + e.bullets.length, 0) +
    resume.projects.reduce((acc, p) => acc + p.bullets.length, 0)
  const strongCount = Math.max(0, totalBullets - analysis.weak_bullets.length)

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl text-ink">Resume X-Ray</h2>
            <span className="rounded-full border border-earth/30 bg-earth/10 px-2.5 py-0.5 text-2xs font-semibold text-earth">
              Inline Diagnostics
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Click any highlighted section or bullet point to inspect exactly why it helps or weakens your resume.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setFlaggedOnly((v) => !v)}
            className={`btn-secondary text-xs ${flaggedOnly ? 'border-warn/60 text-warn' : ''}`}
          >
            <Filter className="h-3.5 w-3.5" />
            {flaggedOnly ? 'Showing Flagged Only' : 'Filter Weak Points'}
          </button>
          <button onClick={onGoToRewriter} className="btn-primary text-xs">
            <Wand2 className="h-3.5 w-3.5" />
            Fix in AI Rewriter
          </button>
        </div>
      </div>

      {/* Legend Strip */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 text-bad">
            <span className="h-2.5 w-2.5 rounded-sm bg-bad" />
            Critical Weak Bullet ({highCount})
          </span>
          <span className="flex items-center gap-1.5 text-warn">
            <span className="h-2.5 w-2.5 rounded-sm bg-warn" />
            Moderate Improvement ({medCount})
          </span>
          <span className="flex items-center gap-1.5 text-good">
            <span className="h-2.5 w-2.5 rounded-sm bg-good" />
            Strong Bullet ({strongCount})
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-muted">
          <ScanSearch className="h-3.5 w-3.5 text-gold" />
          Click a line to see why
        </span>
      </div>

      {/* Split Layout: Annotated Resume Sheet + Inspector */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Annotated Resume Document */}
        <div className="glass-panel rounded-2xl p-6 space-y-6 xl:col-span-8">
          <div className="border-b border-line pb-4">
            <div className="font-display text-xl text-ink">{resume.full_name}</div>
            <div className="mt-0.5 text-xs text-muted">
              {[resume.headline, resume.email, resume.location].filter(Boolean).join(' · ')}
            </div>
          </div>

          {/* Summary X-Ray */}
          <div
            onClick={() => {
              const sec = sectionMap.get('summary')
              if (!sec) return
              setSelected({
                title: 'Section: Professional Summary',
                severity: sec.status === 'strong' ? 'strong' : sec.status === 'moderate' ? 'medium' : 'high',
                original: resume.summary || '(Empty Summary)',
                issues: [sec.feedback],
                tip: sec.recommendations[0],
              })
            }}
            className={`cursor-pointer rounded-xl border p-4 transition ${
              sectionMap.get('summary')?.status === 'needs_work'
                ? 'border-bad/40 bg-bad/[0.06]'
                : 'border-line bg-paper/60 hover:border-gold/40'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-soft">
                Professional Summary
              </span>
              {getSectionBadge('Summary')}
            </div>
            <p className="text-xs leading-relaxed text-ink">
              {resume.summary || 'No summary detected — click to view diagnostic.'}
            </p>
          </div>

          {/* Experience Bullets X-Ray */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-soft">
                Work Experience
              </span>
              {getSectionBadge('Experience')}
            </div>
            {resume.experience.map((exp) => (
              <div key={exp.id} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-ink">
                  <span>
                    {exp.role}
                    {exp.company ? ` — ${exp.company}` : ''}
                  </span>
                  <span className="text-xs font-normal text-muted">{exp.dates}</span>
                </div>
                <div className="space-y-2">
                  {exp.bullets.map((bullet, idx) => {
                    const id = `${exp.id}-b${idx}`
                    const wb = weakMap.get(id)
                    if (flaggedOnly && !wb) return null
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setSelected(
                            wb
                              ? {
                                  title: `${exp.role} · ${exp.company || 'Experience'}`,
                                  severity: wb.severity,
                                  original: bullet,
                                  issues: wb.issues,
                                  tip: 'Start with what you did, then name the tools and the result. Keep it true.',
                                }
                              : {
                                  title: `${exp.role} · Strong Bullet`,
                                  severity: 'strong',
                                  original: bullet,
                                  issues: ['No structural weaknesses or passive openers detected.'],
                                  tip: 'Keep this bullet as it is.',
                                },
                          )
                        }
                        className={`w-full rounded-r-xl px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink transition ${getBulletStyle(wb)}`}
                      >
                        {bullet}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Projects X-Ray */}
          {resume.projects.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-2xs font-bold uppercase tracking-wider text-soft">
                  Projects
                </span>
                {getSectionBadge('Projects')}
              </div>
              {resume.projects.map((proj) => (
                <div key={proj.id} className="space-y-2">
                  <div className="text-sm font-semibold text-ink">
                    {proj.name}{' '}
                    {proj.tech_stack && (
                      <span className="text-xs font-normal text-muted">({proj.tech_stack})</span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {proj.bullets.map((bullet, idx) => {
                      const id = `${proj.id}-b${idx}`
                      const wb = weakMap.get(id)
                      if (flaggedOnly && !wb) return null
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setSelected(
                              wb
                                ? {
                                    title: `Project · ${proj.name}`,
                                    severity: wb.severity,
                                    original: bullet,
                                    issues: wb.issues,
                                    tip: 'Say what the project does and which tools you used, without exaggerating.',
                                  }
                                : {
                                    title: `Project · ${proj.name}`,
                                    severity: 'strong',
                                    original: bullet,
                                    issues: ['Clear technical bullet with no passive phrasing detected.'],
                                    tip: 'Strong baseline bullet.',
                                  },
                            )
                          }
                          className={`w-full rounded-r-xl px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink transition ${getBulletStyle(wb)}`}
                        >
                          {bullet}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky X-Ray Inspector Panel */}
        <div className="xl:col-span-4">
          <div className="glass-panel sticky top-20 rounded-2xl p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-gold">
              X-Ray Diagnostic Inspector
            </div>
            {selected ? (
              <div className="mt-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display text-sm text-ink">{selected.title}</div>
                  {selected.severity === 'strong' ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-good" />
                  ) : selected.severity === 'high' ? (
                    <XCircle className="h-5 w-5 shrink-0 text-bad" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-warn" />
                  )}
                </div>

                <div className="rounded-xl border border-line bg-paper/60 p-3 text-xs leading-relaxed text-ink">
                  "{selected.original}"
                </div>

                <div>
                  <div className="text-2xs font-semibold uppercase tracking-wider text-muted">
                    Why This Was Highlighted
                  </div>
                  <ul className="mt-2 space-y-2">
                    {selected.issues.map((iss, i) => (
                      <li
                        key={i}
                        className="rounded-lg border border-line bg-paper/60 px-3 py-2 text-xs text-ink"
                      >
                        {iss}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-gold/25 bg-gold/[0.08] p-3 text-xs leading-relaxed text-ink">
                  <span className="font-semibold text-gold">Recommended Fix: </span>
                  {selected.tip}
                </div>

                <button onClick={onGoToRewriter} className="btn-primary w-full text-xs">
                  <Wand2 className="h-3.5 w-3.5" />
                  Open in AI Rewriter
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-muted">
                Select any highlighted bullet or section in the X-Ray document to inspect detailed explanations.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
