import { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FileText,
  FolderGit2,
  Loader2,
  Sparkles,
  UploadCloud,
  Briefcase,
  Search,
  ArrowRight,
} from 'lucide-react'
import type { FormattingCheck, JDAnalysisResponse, StructuredResume } from './types'
import { formatBytes } from './utils'

interface UploadAndJDProps {
  resume: StructuredResume | null
  resumeMeta: { filename: string; size?: number; pageCount?: number; wordCount?: number } | null
  formattingChecks: FormattingCheck[]
  jdText: string
  targetRole: string
  github: string
  extraSkills: string
  jdAnalysis: JDAnalysisResponse | null
  uploading: boolean
  analyzing: boolean
  jdLoading: boolean
  loadingSample: boolean
  warnings: string[]
  error: string | null
  onUploadFile: (file: File) => void
  onLoadSample: () => void
  onStartFromScratch: () => void
  onJdChange: (val: string) => void
  onTargetRoleChange: (val: string) => void
  onGithubChange: (val: string) => void
  onExtraSkillsChange: (val: string) => void
  onAnalyzeJD: () => void
  onRunFullAnalysis: () => void
}

export function UploadAndJD({
  resume,
  resumeMeta,
  formattingChecks,
  jdText,
  targetRole,
  github,
  extraSkills,
  jdAnalysis,
  uploading,
  analyzing,
  jdLoading,
  loadingSample,
  warnings,
  error,
  onUploadFile,
  onLoadSample,
  onStartFromScratch,
  onJdChange,
  onTargetRoleChange,
  onGithubChange,
  onExtraSkillsChange,
  onAnalyzeJD,
  onRunFullAnalysis,
}: UploadAndJDProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (files: FileList | null) => {
    if (!files || !files[0]) return
    onUploadFile(files[0])
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header banner */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl text-ink">Upload Resume & Job Description</h2>
          <p className="mt-1 text-sm text-muted">
            Add your resume, the job description and your GitHub username. The analysis uses fixed rules, not AI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={onStartFromScratch} className="btn-secondary">
            <FilePlus2 className="h-4 w-4 text-gold" />
            No Resume Yet
          </button>
          <button onClick={onLoadSample} disabled={loadingSample} className="btn-secondary">
            {loadingSample ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-gold" />}
            Load Sample Resume & JD
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Resume Upload & Parsed Preview */}
        <div className="space-y-5 lg:col-span-6">
          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base text-ink">
                <FileText className="h-4 w-4 text-gold" />
                1. Resume File (PDF / DOCX)
              </h3>
              <span className="text-2xs text-muted">Max 4 MB</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                handleFiles(e.dataTransfer.files)
              }}
              onClick={() => inputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-all focus-within:border-gold ${
                dragging
                  ? 'border-gold bg-gold/10'
                  : 'border-line bg-paper/60 hover:border-gold/50 hover:bg-sheet'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx"
                className="sr-only"
                aria-label="Choose a resume file"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  handleFiles(e.target.files)
                  e.target.value = '' // so the same file can be chosen again
                }}
              />
              {uploading ? (
                <>
                  <Loader2 className="h-9 w-9 animate-spin text-gold" />
                  <p className="mt-3 text-sm font-medium text-ink">Parsing resume structure...</p>
                </>
              ) : (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/15 text-gold">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-ink">
                    Drag & drop your resume here, or <span className="text-gold">browse</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    PDF or DOCX with real text, not a scan
                  </p>
                </>
              )}
            </div>

            {warnings.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {warnings.map((w, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn"
                  >
                    {w}
                  </div>
                ))}
              </div>
            )}

            {resumeMeta && resume && (
              <div className="mt-4 rounded-xl border border-good/25 bg-good/10 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-good" />
                    <div>
                      <div className="text-sm font-semibold text-ink">{resumeMeta.filename}</div>
                      <div className="text-xs text-muted">
                        {resumeMeta.pageCount ? `${resumeMeta.pageCount} page(s)` : 'Parsed'}
                        {resumeMeta.wordCount ? ` · ${resumeMeta.wordCount} words` : ''}
                        {resumeMeta.size ? ` · ${formatBytes(resumeMeta.size)}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-good/15 px-2 py-0.5 text-2xs font-semibold uppercase tracking-wide text-good">
                    Ready
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Parsed Content Preview */}
          {resume && (
            <div className="glass-panel rounded-2xl p-5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                What We Read From It
              </h4>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <div className="font-display text-lg text-ink">
                    {resume.full_name || 'No name found'}
                  </div>
                  <div className="text-xs text-muted">
                    {[resume.email, resume.phone, resume.location].filter(Boolean).join(' · ') ||
                      'No contact details found'}
                  </div>
                </div>
                {resume.summary && (
                  <p className="rounded-lg bg-paper/60 p-3 text-xs leading-relaxed text-soft">
                    {resume.summary}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {resume.skills.slice(0, 14).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-line bg-paper/60 px-2 py-0.5 text-2xs text-ink"
                    >
                      {skill}
                    </span>
                  ))}
                  {resume.skills.length > 14 && (
                    <span className="px-1.5 py-0.5 text-2xs text-muted">
                      +{resume.skills.length - 14} more
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                  <div className="rounded-lg bg-paper/60 py-2">
                    <div className="font-bold text-ink">{resume.experience.length}</div>
                    <div className="text-2xs text-muted">Roles</div>
                  </div>
                  <div className="rounded-lg bg-paper/60 py-2">
                    <div className="font-bold text-ink">{resume.projects.length}</div>
                    <div className="text-2xs text-muted">Projects</div>
                  </div>
                  <div className="rounded-lg bg-paper/60 py-2">
                    <div className="font-bold text-ink">
                      {formattingChecks.filter((c) => c.status === 'pass').length}/
                      {formattingChecks.length}
                    </div>
                    <div className="text-2xs text-muted">Checks Pass</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Job Description Input & NLP Preview */}
        <div className="space-y-5 lg:col-span-6">
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="flex items-center gap-2 font-display text-base text-ink">
              <Briefcase className="h-4 w-4 text-earth" />
              2. Target Job Description
            </h3>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="role" className="mb-1.5 block text-xs font-medium text-soft">
                  Job Title (optional)
                </label>
                <input
                  id="role"
                  type="text"
                  value={targetRole}
                  onChange={(e) => onTargetRoleChange(e.target.value)}
                  placeholder="e.g., Full-Stack AI Engineer"
                  className="input-dark"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="job" className="text-xs font-medium text-soft">
                    Paste Job Description
                  </label>
                  <span className="text-2xs text-muted">
                    {jdText.trim().split(/\s+/).filter(Boolean).length} words
                  </span>
                </div>
                <textarea
                  id="job"
                  rows={10}
                  value={jdText}
                  onChange={(e) => onJdChange(e.target.value)}
                  placeholder="Paste the complete job posting including responsibilities, required skills, and qualifications..."
                  className="input-dark resize-y leading-relaxed"
                />
              </div>

              <div className="space-y-3 rounded-xl border border-gold/40 bg-gold/10 p-4">
                <div className="flex items-center gap-2 font-display text-base text-ink">
                  <FolderGit2 className="h-4 w-4 text-gold" />
                  3. Skills Your Resume Forgot (optional)
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-soft">
                    GitHub username
                    <input value={github} onChange={(e) => onGithubChange(e.target.value)} placeholder="octocat" autoComplete="off" className="input-dark mt-1.5" />
                  </label>
                  <label className="block text-xs font-medium text-soft">
                    Extra skills and certificates
                    <input value={extraSkills} onChange={(e) => onExtraSkillsChange(e.target.value)} placeholder="Figma, AWS Cloud Practitioner" className="input-dark mt-1.5" />
                  </label>
                </div>
                <p className="text-2xs text-muted">We read your public projects and show where we found each skill.</p>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  onClick={onAnalyzeJD}
                  disabled={jdLoading || jdText.trim().length < 30}
                  className="btn-secondary flex-1"
                >
                  {jdLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4 text-earth" />
                  )}
                  Read Job Skills
                </button>
                <button
                  onClick={onRunFullAnalysis}
                  disabled={analyzing || !resume || jdText.trim().length < 30}
                  className="btn-primary flex-1"
                >
                  {analyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {analyzing ? 'Analyzing...' : 'Run Full Analysis'}
                  {!analyzing && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Extracted JD Keywords Preview */}
          {jdAnalysis && (
            <div className="glass-panel rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-earth">
                  What This Job Asks For
                </h4>
                <span className="text-2xs text-muted">{jdAnalysis.experience_level}</span>
              </div>
              <div className="mt-3 space-y-3">
                <div>
                  <div className="text-2xs font-medium text-muted">
                    Required Skills ({jdAnalysis.required_skills.length})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {jdAnalysis.required_skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 text-2xs font-medium text-gold"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                {jdAnalysis.preferred_skills.length > 0 && (
                  <div>
                    <div className="text-2xs font-medium text-muted">
                      Preferred Skills ({jdAnalysis.preferred_skills.length})
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {jdAnalysis.preferred_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-md border border-earth/30 bg-earth/10 px-2 py-0.5 text-2xs text-earth"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
