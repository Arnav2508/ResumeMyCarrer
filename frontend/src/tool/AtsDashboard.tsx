import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Cell,
} from 'recharts'
import { Download, Info, Sparkles, ArrowRight, RefreshCw } from 'lucide-react'
import type { AnalyzeResponse } from './types'
import { ScoreRing } from './ScoreRing'
import { getScoreBadgeClass, getScoreColor, getScoreLabel } from './utils'

interface AtsDashboardProps {
  analysis: AnalyzeResponse
  exportingReport: boolean
  onDownloadReport: () => void
  onGoToRewriter: () => void
  onReanalyze: () => void
}

export function AtsDashboard({
  analysis,
  exportingReport,
  onDownloadReport,
  onGoToRewriter,
  onReanalyze,
}: AtsDashboardProps) {
  const { scores } = analysis

  const metricCards = [
    { label: 'Keyword Match', value: scores.keyword_match, desc: 'Job skills you show' },
    { label: 'Skills Relevance', value: scores.skills_relevance, desc: 'Required skills only' },
    { label: 'Formatting Score', value: scores.formatting_score, desc: 'Easy for software to read' },
    { label: 'Section Completeness', value: scores.section_completeness, desc: 'Core sections present' },
    { label: 'Text Similarity', value: scores.text_similarity, desc: 'Same words as the job' },
  ]

  const unclear = analysis.weak_bullets.filter((bullet) => bullet.severity !== 'low').length

  const chartData = metricCards.map((m) => ({
    metric: m.label.replace(' ', '\n'),
    shortLabel: m.label.split(' ')[0],
    score: m.value,
  }))

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl text-ink">ATS Compatibility Dashboard</h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-2xs font-semibold ${getScoreBadgeClass(
                scores.overall_compatibility,
              )}`}
            >
              {getScoreLabel(scores.overall_compatibility)}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Target Role: <span className="text-ink">{analysis.jd_analysis.target_role}</span> ·
            Scored by fixed rules, without AI
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={onReanalyze} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Re-score
          </button>
          <button onClick={onDownloadReport} disabled={exportingReport} className="btn-secondary">
            <Download className="h-4 w-4 text-gold" />
            {exportingReport ? 'Generating...' : 'Report PDF'}
          </button>
          <button onClick={onGoToRewriter} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            Optimise Bullets
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Explicit Estimated Score Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-gold/25 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
        <span>
          <strong className="text-gold">Estimated Compatibility Indicator:</strong>{' '}
          these are our own scores from fixed rules. Companies do not publish how their screening software scores resumes.
        </span>
      </div>

      {/* Top Row: Overall Score + Executive Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel flex flex-col items-center justify-center rounded-2xl p-6 text-center lg:col-span-4">
          <ScoreRing
            score={scores.overall_compatibility}
            size={158}
            strokeWidth={12}
            sublabel="estimated"
          />
          <h3 className="mt-4 font-display text-lg text-ink">Overall Compatibility</h3>
          <p className="mt-1 max-w-xs text-xs text-muted">
            Keywords 28%, skills 26%, text similarity 16%, formatting 16% and completeness 14%.
          </p>
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-8">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-earth">
              Summary
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-ink">
              {analysis.executive_summary}
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {metricCards.map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-line bg-paper/60 p-3 text-center"
              >
                <div
                  className="font-display text-2xl"
                  style={{ color: getScoreColor(m.value) }}
                >
                  {m.value}%
                </div>
                <div className="mt-0.5 text-2xs font-medium text-ink">{m.label}</div>
                <div className="mt-0.5 text-2xs text-muted">{m.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <h3 className="font-display text-base text-ink">Score Dimension Breakdown</h3>
          <p className="text-xs text-muted">The five parts of the overall score</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 5 }}>
                <XAxis dataKey="shortLabel" stroke="#5f584d" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#5f584d" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(138, 97, 22, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#faf6ee',
                    border: '1px solid #cfc6b5',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#2b2721',
                  }}
                />
                <Bar dataKey="score" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={getScoreColor(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
          <h3 className="font-display text-base text-ink">Compatibility Radar</h3>
          <p className="text-xs text-muted">Visual balance of strengths and gaps</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData}>
                <PolarGrid stroke="#cfc6b5" />
                <PolarAngleAxis dataKey="shortLabel" tick={{ fill: '#4d473d', fontSize: 11 }} />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#8a6116"
                  fill="#8a6116"
                  fillOpacity={0.2}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#faf6ee',
                    border: '1px solid #cfc6b5',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#2b2721',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Actions Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-muted">Matched Keywords</div>
          <div className="mt-1 font-display text-2xl text-good">
            {analysis.matched_keywords.length}
          </div>
          <div className="mt-1 text-xs text-muted">
            Out of {analysis.matched_keywords.length + analysis.missing_keywords.length} role terms
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-muted">Missing Requirements</div>
          <div className="mt-1 font-display text-2xl text-warn">
            {analysis.skill_gap.missing.length}
          </div>
          <div className="mt-1 text-xs text-muted">Never added for you</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-muted">Weak Bullets Flagged</div>
          <div className="mt-1 font-display text-2xl text-bad">
            {unclear}
          </div>
          <div className="mt-1 text-xs text-muted">The AI Rewriter can suggest better wording</div>
        </div>
      </div>
    </div>
  )
}
