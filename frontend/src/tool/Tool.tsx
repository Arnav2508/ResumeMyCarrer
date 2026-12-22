import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle, CheckCircle2, FileEdit, FileSearch, GitCompare, History, LayoutDashboard, RefreshCw, ScanSearch, Target,
  UploadCloud, Wand2,
} from 'lucide-react'
import type { AnalyzeResponse, Evidence, FormattingCheck, JDAnalysisResponse, ResumeVersionRecord, StructuredResume, WorkspaceTab } from './types'
import {
  analyzeJobDescription, exportAnalysisPdf, exportResumePdf, exportWord, fetchSampleData, findEvidence, loadVersions,
  runFullAnalysis, storeVersions, uploadResumeFile,
} from './api'
import { EMPTY_RESUME, newId } from './resume'
import { Navbar } from './Navbar'
import { UploadAndJD } from './UploadAndJD'
import { AtsDashboard } from './AtsDashboard'
import { AnalysisReport } from './AnalysisReport'
import { ResumeXRay } from './ResumeXRay'
import { SkillGapAnalyser } from './SkillGapAnalyser'
import { MultiJobCompatibility } from './MultiJobCompatibility'
import { ResumeRewriter } from './ResumeRewriter'
import { ResumeBuilder } from './ResumeBuilder'
import { VersionHistory } from './VersionHistory'
import './tool.css'

const TABS: { id: WorkspaceTab; label: string; icon: typeof UploadCloud; needs?: 'resume' | 'analysis' }[] = [
  { id: 'upload', label: 'Upload & JD', icon: UploadCloud },
  { id: 'dashboard', label: 'ATS Dashboard', icon: LayoutDashboard, needs: 'analysis' },
  { id: 'xray', label: 'Resume X-Ray', icon: ScanSearch, needs: 'analysis' },
  { id: 'analysis', label: 'Analysis Report', icon: FileSearch, needs: 'analysis' },
  { id: 'skills', label: 'Career Gap', icon: Target, needs: 'analysis' },
  { id: 'rewriter', label: 'AI Rewriter', icon: Wand2, needs: 'resume' },
  { id: 'multijob', label: 'Multi-Job', icon: GitCompare, needs: 'resume' },
  { id: 'builder', label: 'Resume Builder', icon: FileEdit, needs: 'resume' },
  { id: 'history', label: 'Versions', icon: History },
]

export interface FileInfo { filename: string; size?: number; pageCount?: number; wordCount?: number }

export default function Tool() {
  const [tab, setTab] = useState<WorkspaceTab>('upload')

  // What the user gives us
  const [resume, setResume] = useState<StructuredResume | null>(null)
  const [resumeKey, setResumeKey] = useState('') // changes with every new resume, so old AI suggestions disappear
  const [file, setFile] = useState<FileInfo | null>(null)
  const [checks, setChecks] = useState<FormattingCheck[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [jdText, setJdText] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [github, setGithub] = useState('')
  const [extraSkills, setExtraSkills] = useState('')
  const [consent, setConsent] = useState(false)

  // What we work out
  const [jdAnalysis, setJdAnalysis] = useState<JDAnalysisResponse | null>(null)
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null)
  const [evidence, setEvidence] = useState<Evidence | null>(null)
  const [confirmed, setConfirmed] = useState<string[]>([])
  const [outdated, setOutdated] = useState(false) // the resume or job changed after the last analysis
  const [versions, setVersions] = useState<ResumeVersionRecord[]>(loadVersions)

  const [busy, setBusy] = useState<'' | 'upload' | 'sample' | 'job' | 'analysis' | 'export'>('')
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const toastTimer = useRef(0)

  // A new tab starts at the top, with its button in view on small screens.
  useEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector('.tool nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [tab])

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 5000)
  }

  // Run one slow job at a time and show its error, if any.
  const run = async (name: typeof busy, job: () => Promise<void>, onError: (text: string) => void = setError) => {
    setBusy(name)
    setError(null)
    try {
      await job()
    } catch (problem) {
      onError((problem as Error).message)
    } finally {
      setBusy('')
    }
  }
  const toastError = (text: string) => showToast(text, 'error')

  const openResume = (next: StructuredResume, info: FileInfo, nextChecks: FormattingCheck[] = []) => {
    setResume(next)
    setResumeKey(newId('resume'))
    setFile(info)
    setChecks(nextChecks)
    setWarnings([])
    setAnalysis(null)
    setEvidence(null)
    setConfirmed([])
  }
  const editResume = (next: StructuredResume) => { setResume(next); setOutdated(true) }
  const editJob = (text: string) => { setJdText(text); setJdAnalysis(null); setOutdated(true) }

  const analyze = async (nextResume: StructuredResume, jd: string, role: string, nextChecks: FormattingCheck[], username: string) => {
    const details = { resume: nextResume, jdText: jd, github: username, extraSkills }
    const [result, found] = await Promise.all([
      runFullAnalysis({ resume: nextResume, jd_text: jd, target_role: role, formatting_checks: nextChecks }),
      findEvidence(details),
    ])
    // Keep the user's own choices: only skills that were not shown before start ticked.
    const seen = new Set(evidence?.hidden.map((item) => item.skill))
    setConfirmed(found.hidden.map((item) => item.skill).filter((skill) => !seen.has(skill) || confirmed.includes(skill)))
    setJdAnalysis(result.jd_analysis)
    setAnalysis(result)
    setEvidence(found)
    setOutdated(false)
    if (found.warning) toastError(found.warning)
    else showToast(`Analysis complete: ${result.scores.overall_compatibility} out of 100.`)
  }

  const handleUpload = (picked: File) => run('upload', async () => {
    const parsed = await uploadResumeFile(picked)
    openResume(parsed.structured_resume, {
      filename: parsed.filename, size: parsed.file_size_bytes, pageCount: parsed.page_count, wordCount: parsed.word_count,
    }, parsed.formatting_checks)
    setWarnings(parsed.warnings)
  })

  const handleSample = () => run('sample', async () => {
    const sample = await fetchSampleData()
    openResume(sample.structured_resume, { filename: sample.filename, pageCount: sample.page_count, wordCount: sample.word_count }, sample.formatting_checks)
    setJdText(sample.jd_text)
    setTargetRole(sample.target_role)
    setGithub('')
    await analyze(sample.structured_resume, sample.jd_text, sample.target_role, sample.formatting_checks, '')
    setTab('dashboard')
  })

  const handleScratch = () => {
    openResume({ ...EMPTY_RESUME }, { filename: 'New resume' })
    setTab('builder')
  }

  const handleReadJob = () => run('job', async () => setJdAnalysis(await analyzeJobDescription(jdText, targetRole)))

  const handleAnalyze = (stay = false) => run('analysis', async () => {
    if (!resume) return
    await analyze(resume, jdText, targetRole, checks, github)
    if (!stay) setTab('dashboard')
  }, stay ? toastError : setError)

  const handleApplyBullet = (section: 'experience' | 'projects', parentId: string, index: number, text: string) => {
    if (!resume) return
    const change = <T extends { id: string; bullets: string[] }>(items: T[]) =>
      items.map((item) => (item.id === parentId ? { ...item, bullets: item.bullets.map((old, i) => (i === index ? text : old)) } : item))
    editResume({ ...resume, [section]: section === 'experience' ? change(resume.experience) : change(resume.projects) })
  }

  const handleUseResume = (next: StructuredResume) => {
    editResume(next)
    setTab('builder')
    showToast('The new version is in the Resume Builder. Read every line before you send it.')
  }

  const handleAddSkills = (skills: string[]) => {
    if (!resume) return
    const fresh = skills.filter((skill) => !resume.skills.includes(skill))
    if (fresh.length) editResume({ ...resume, skills: [...resume.skills, ...fresh] })
    showToast(fresh.length ? `Added to your skills: ${fresh.join(', ')}.` : 'These skills are already in your list.')
  }

  const changeVersions = (next: ResumeVersionRecord[], message: string) => {
    try {
      storeVersions(next)
      setVersions(next)
      showToast(message)
    } catch (problem) {
      toastError((problem as Error).message)
    }
  }

  const handleSaveVersion = (label: string) => {
    if (!resume) return toastError('Upload or write a resume first.')
    changeVersions([{
      id: newId('version'), label, target_role: analysis?.jd_analysis.target_role || targetRole,
      overall_score: outdated ? 0 : analysis?.scores.overall_compatibility || 0,
      resume_data: resume, jd_text: jdText, created_at: new Date().toISOString(),
    }, ...versions], `Saved "${label}" in this browser.`)
  }

  const handleRestore = (record: ResumeVersionRecord) => {
    openResume(record.resume_data, { filename: `${record.label} (saved version)` })
    if (record.jd_text) editJob(record.jd_text)
    setTargetRole(record.target_role)
    setTab('builder')
    showToast(`Opened "${record.label}".`)
  }

  const isAnalysisTab = TABS.find((item) => item.id === tab)?.needs === 'analysis'
  const details = resume && { resume, jdText, github, extraSkills }

  return (
    <div className="tool min-h-screen bg-paper text-ink">
      <Navbar />

      <div role="status" className="fixed bottom-5 left-5 right-5 z-50 flex justify-end pointer-events-none">
        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-line bg-sheet px-4 py-3 text-xs font-medium text-ink shadow-md">
            {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4 text-good" /> : <AlertCircle className="h-4 w-4 text-bad" />}
            <span>{toast.text}</span>
          </div>
        )}
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Tool sections" className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-2">
          {TABS.map(({ id, label, icon: Icon, needs }) => {
            const disabled = needs === 'analysis' ? !analysis : needs === 'resume' ? !resume : false
            const look = tab === id
              ? 'border-gold bg-gold text-sheet'
              : disabled ? 'cursor-not-allowed border-line text-muted/70' : 'border-line bg-sheet text-soft hover:border-gold hover:text-ink'
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                disabled={disabled}
                aria-current={tab === id ? 'page' : undefined}
                title={disabled ? (needs === 'analysis' ? 'Run the analysis first' : 'Add a resume first') : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${look}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            )
          })}
        </nav>

        {analysis && outdated && isAnalysisTab && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-xs text-ink">
            <span>Something changed since this analysis, so these results are for the older version.</span>
            <button onClick={() => handleAnalyze(true)} disabled={busy === 'analysis'} className="btn-secondary text-xs">
              <RefreshCw className={`h-4 w-4 ${busy === 'analysis' ? 'animate-spin' : ''}`} />
              Re-score
            </button>
          </div>
        )}

        {tab === 'upload' && (
          <UploadAndJD
            resume={resume}
            resumeMeta={file}
            formattingChecks={checks}
            jdText={jdText}
            targetRole={targetRole}
            github={github}
            extraSkills={extraSkills}
            jdAnalysis={jdAnalysis}
            uploading={busy === 'upload'}
            analyzing={busy === 'analysis'}
            jdLoading={busy === 'job'}
            loadingSample={busy === 'sample'}
            warnings={warnings}
            error={error}
            onUploadFile={handleUpload}
            onLoadSample={handleSample}
            onStartFromScratch={handleScratch}
            onJdChange={editJob}
            onTargetRoleChange={setTargetRole}
            onGithubChange={(value) => { setGithub(value); setOutdated(true) }}
            onExtraSkillsChange={(value) => { setExtraSkills(value); setOutdated(true) }}
            onAnalyzeJD={handleReadJob}
            onRunFullAnalysis={() => handleAnalyze()}
          />
        )}
        {tab === 'dashboard' && analysis && (
          <AtsDashboard
            analysis={analysis}
            exportingReport={busy === 'export'}
            onDownloadReport={() => run('export', () => exportAnalysisPdf(resume!, analysis), toastError)}
            onGoToRewriter={() => setTab('rewriter')}
            onReanalyze={() => handleAnalyze(true)}
          />
        )}
        {tab === 'xray' && analysis && resume && <ResumeXRay resume={resume} analysis={analysis} onGoToRewriter={() => setTab('rewriter')} />}
        {tab === 'analysis' && analysis && <AnalysisReport analysis={analysis} onGoToRewriter={() => setTab('rewriter')} />}
        {tab === 'skills' && analysis && evidence && (
          <SkillGapAnalyser analysis={analysis} evidence={evidence} confirmed={confirmed} onConfirm={setConfirmed} onAddToSkills={handleAddSkills} />
        )}

        {/* These two stay loaded while hidden, so AI suggestions and pasted jobs are not lost. */}
        {details && (
          <div key={resumeKey}>
            <div hidden={tab !== 'rewriter'}>
              <ResumeRewriter
                details={details}
                analysis={outdated ? null : analysis}
                targetRole={targetRole}
                confirmed={confirmed}
                consent={consent}
                onConsent={setConsent}
                onApplyBullet={handleApplyBullet}
                onUseResume={handleUseResume}
                onGoToBuilder={() => setTab('builder')}
              />
            </div>
            <div hidden={tab !== 'multijob'}>
              <MultiJobCompatibility
                resume={details.resume}
                formattingChecks={checks}
                onSelectJobForOptimisation={(jd, role) => {
                  editJob(jd)
                  setTargetRole(role)
                  setTab('upload')
                  showToast(`"${role}" is ready. Click Run Full Analysis.`)
                }}
              />
            </div>
          </div>
        )}

        {tab === 'builder' && resume && (
          <ResumeBuilder
            resume={resume}
            exporting={busy === 'export'}
            onChange={editResume}
            onExportPdf={(template, color) => run('export', () => exportResumePdf(resume, template, color), toastError)}
            onExportWord={() => run('export', async () => exportWord(resume), toastError)}
            onSaveVersion={handleSaveVersion}
          />
        )}
        {tab === 'history' && (
          <VersionHistory
            versions={versions}
            currentScore={outdated ? 0 : analysis?.scores.overall_compatibility || 0}
            onSaveSnapshot={() => handleSaveVersion(`${targetRole || 'Resume'}, ${new Date().toLocaleDateString()}`)}
            onRestore={handleRestore}
            onDelete={(id) => changeVersions(versions.filter((version) => version.id !== id), 'Version deleted.')}
          />
        )}
      </main>
    </div>
  )
}
