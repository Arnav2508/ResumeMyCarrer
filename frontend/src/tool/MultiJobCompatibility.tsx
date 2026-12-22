import { useState } from 'react'
import {
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  Trophy,
  ArrowRight,
  GitCompare,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts'
import type {
  FormattingCheck,
  MultiJobItem,
  MultiJobResponse,
  StructuredResume,
} from './types'
import { fetchSampleMultiJobs, runMultiJobComparison } from './api'
import { getScoreBadgeClass, getScoreColor } from './utils'

interface MultiJobCompatibilityProps {
  resume: StructuredResume
  formattingChecks: FormattingCheck[]
  onSelectJobForOptimisation: (jdText: string, roleLabel: string) => void
}

export function MultiJobCompatibility({
  resume,
  formattingChecks,
  onSelectJobForOptimisation,
}: MultiJobCompatibilityProps) {
  const [jobs, setJobs] = useState<MultiJobItem[]>([
    { id: 'job-1', label: 'Role 1', company: '', jd_text: '' },
    { id: 'job-2', label: 'Role 2', company: '', jd_text: '' },
  ])
  const [loading, setLoading] = useState(false)
  const [loadingSamples, setLoadingSamples] = useState(false)
  const [response, setResponse] = useState<MultiJobResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleLoadSamples = async () => {
    setLoadingSamples(true)
    setError(null)
    try {
      const data = await fetchSampleMultiJobs()
      setJobs(data.jobs)
      const res = await runMultiJobComparison({
        resume,
        formatting_checks: formattingChecks,
        jobs: data.jobs,
      })
      setResponse(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample roles.')
    } finally {
      setLoadingSamples(false)
    }
  }

  const handleCompare = async () => {
    const valid = jobs.filter((j) => j.label.trim() && j.jd_text.trim().length >= 30)
    if (valid.length < 2) {
      setError('Please provide at least 2 job descriptions (minimum 30 characters each).')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await runMultiJobComparison({
        resume,
        formatting_checks: formattingChecks,
        jobs: valid,
      })
      setResponse(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Multi-job comparison failed.')
    } finally {
      setLoading(false)
    }
  }

  const addJob = () => {
    if (jobs.length >= 6) return
    setJobs((prev) => [
      ...prev,
      { id: `job-${Date.now()}`, label: `Role ${prev.length + 1}`, company: '', jd_text: '' },
    ])
  }

  const updateJob = (id: string, field: keyof MultiJobItem, value: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, [field]: value } : j)))
  }

  const removeJob = (id: string) => {
    if (jobs.length <= 2) return
    setJobs((prev) => prev.filter((j) => j.id !== id))
  }

  const chartData = (response?.results || []).map((r) => ({
    name: r.label.length > 20 ? r.label.slice(0, 18) + '…' : r.label,
    Overall: r.scores.overall_compatibility,
    Keywords: r.scores.keyword_match,
    Skills: r.scores.skills_relevance,
  }))

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl text-ink">Multi-Job Compatibility</h2>
            <span className="rounded-full border border-good/30 bg-good/10 px-2.5 py-0.5 text-2xs font-semibold text-good">
              1 Resume → N Jobs
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Compare <span className="text-ink">{resume.full_name || 'your resume'}</span> against multiple job descriptions simultaneously to prioritize the best-fit roles.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleLoadSamples}
            disabled={loadingSamples}
            className="btn-secondary text-xs"
          >
            {loadingSamples ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-earth" />}
            Compare 3 Sample Roles
          </button>
          <button onClick={addJob} disabled={jobs.length >= 6} className="btn-secondary text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Role
          </button>
          <button onClick={handleCompare} disabled={loading} className="btn-primary text-xs">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitCompare className="h-3.5 w-3.5" />}
            {loading ? 'Comparing...' : 'Run Comparison'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-xs text-bad">
          {error}
        </div>
      )}

      {/* Results Matrix & Chart */}
      {response && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="font-display text-base text-ink">
              Side-by-Side Compatibility Chart
            </h3>
            <p className="text-xs text-muted">
              Estimated scores ranked from highest to lowest fit across your target roles
            </p>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#5f584d" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke="#5f584d" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#faf6ee',
                      border: '1px solid #cfc6b5',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#2b2721',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Overall" fill="#8a6116" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Keywords" fill="#c79a3b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Skills" fill="#4b6b2f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {response.results.map((res, idx) => {
              const isBest = res.id === response.best_fit_id
              const sourceJob = jobs.find((j) => j.id === res.id)
              return (
                <div
                  key={res.id}
                  className={`glass-panel flex flex-col justify-between rounded-2xl p-5 ${
                    isBest ? 'border-good/50 shadow-md' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted">#{idx + 1}</span>
                          <span className="font-display text-base text-ink">
                            {res.label}
                          </span>
                        </div>
                        <div className="text-xs text-muted">
                          {res.company || res.experience_level}
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${getScoreBadgeClass(
                          res.scores.overall_compatibility,
                        )}`}
                      >
                        {res.scores.overall_compatibility}%
                      </span>
                    </div>

                    {isBest && (
                      <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-good/15 px-2.5 py-0.5 text-2xs font-semibold text-good">
                        <Trophy className="h-3 w-3" />
                        Best Match Role
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-2xs">
                      <div className="rounded-lg bg-paper/60 py-2">
                        <div className="font-bold" style={{ color: getScoreColor(res.scores.keyword_match) }}>
                          {res.scores.keyword_match}%
                        </div>
                        <div className="text-muted">Keywords</div>
                      </div>
                      <div className="rounded-lg bg-paper/60 py-2">
                        <div className="font-bold" style={{ color: getScoreColor(res.scores.skills_relevance) }}>
                          {res.scores.skills_relevance}%
                        </div>
                        <div className="text-muted">Skills</div>
                      </div>
                      <div className="rounded-lg bg-paper/60 py-2">
                        <div className="font-bold" style={{ color: getScoreColor(res.scores.text_similarity) }}>
                          {res.scores.text_similarity}%
                        </div>
                        <div className="text-muted">Text</div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 text-xs">
                      <div>
                        <span className="text-good font-medium">
                          Matched ({res.matched_skills.length}):{' '}
                        </span>
                        <span className="text-soft">
                          {res.matched_skills.slice(0, 5).join(', ') || 'None'}
                        </span>
                      </div>
                      <div>
                        <span className="text-bad font-medium">
                          Missing ({res.missing_skills.length}):{' '}
                        </span>
                        <span className="text-muted">
                          {res.missing_skills.slice(0, 4).join(', ') || 'None'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {sourceJob && (
                    <button
                      onClick={() => onSelectJobForOptimisation(sourceJob.jd_text, res.label)}
                      className="btn-secondary mt-5 w-full text-xs"
                    >
                      Optimise for This Role
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Job Input Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {jobs.map((job) => (
          <div key={job.id} className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="grid flex-1 grid-cols-2 gap-2">
                <input
                  value={job.label}
                  onChange={(e) => updateJob(job.id, 'label', e.target.value)}
                  placeholder="Role Title"
                  className="input-dark py-1.5 text-xs"
                />
                <input
                  value={job.company}
                  onChange={(e) => updateJob(job.id, 'company', e.target.value)}
                  placeholder="Company (optional)"
                  className="input-dark py-1.5 text-xs"
                />
              </div>
              {jobs.length > 2 && (
                <button
                  onClick={() => removeJob(job.id)}
                  className="p-1.5 text-muted hover:text-bad"
                  aria-label="Remove job"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <textarea
              rows={5}
              value={job.jd_text}
              onChange={(e) => updateJob(job.id, 'jd_text', e.target.value)}
              placeholder="Paste job description here..."
              className="input-dark resize-none text-xs leading-relaxed"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
