import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lightbulb,
  Wand2,
  FileCheck2,
} from 'lucide-react'
import type { AnalyzeResponse } from './types'
import { getScoreColor } from './utils'

interface AnalysisReportProps {
  analysis: AnalyzeResponse
  onGoToRewriter: () => void
}

export function AnalysisReport({ analysis, onGoToRewriter }: AnalysisReportProps) {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl text-ink">Detailed Analysis Report</h2>
          <p className="mt-1 text-sm text-muted">
            Section-by-section evaluation, ATS formatting checks, keyword coverage, and weak bullets.
          </p>
        </div>
        <button onClick={onGoToRewriter} className="btn-primary self-start sm:self-auto">
          <Wand2 className="h-4 w-4" />
          Fix Weak Bullets
        </button>
      </div>

      {/* Actionable Suggestions */}
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="flex items-center gap-2 font-display text-base text-ink">
          <Lightbulb className="h-4 w-4 text-warn" />
          Top Actionable Recommendations
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {analysis.actionable_suggestions.map((tip, i) => (
            <div
              key={i}
              className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 p-3.5 text-sm text-ink"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-xs font-bold text-gold">
                {i + 1}
              </span>
              <span className="leading-relaxed">{tip}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Section-wise Evaluation + Formatting Checks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <h3 className="font-display text-base text-ink">Section-Wise Evaluation</h3>
          <div className="mt-4 space-y-4">
            {analysis.section_evaluations.map((sec) => (
              <div
                key={sec.section}
                className="rounded-xl border border-line bg-paper/60 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-ink">{sec.section}</div>
                  <div className="flex items-center gap-2">
                    <span
                      className="font-display text-sm"
                      style={{ color: getScoreColor(sec.score) }}
                    >
                      {sec.score}/100
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-2xs font-semibold uppercase tracking-wide ${
                        sec.status === 'strong'
                          ? 'bg-good/15 text-good'
                          : sec.status === 'moderate'
                          ? 'bg-gold/15 text-gold'
                          : 'bg-bad/15 text-bad'
                      }`}
                    >
                      {sec.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${sec.score}%`, backgroundColor: getScoreColor(sec.score) }}
                  />
                </div>
                <p className="mt-2.5 text-xs text-soft">{sec.feedback}</p>
                <ul className="mt-2 space-y-1">
                  {sec.recommendations.map((r, i) => (
                    <li key={i} className="text-xs text-muted">
                      • {r}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* ATS Formatting Checks */}
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="flex items-center gap-2 font-display text-base text-ink">
              <FileCheck2 className="h-4 w-4 text-good" />
              ATS Readability & Formatting
            </h3>
            <div className="mt-4 space-y-2.5">
              {analysis.formatting_checks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start gap-2.5 rounded-xl border border-line bg-paper/60 p-3"
                >
                  {chk.status === 'pass' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" />
                  ) : chk.status === 'warn' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-ink">{chk.label}</div>
                    <div className="mt-0.5 text-2xs leading-relaxed text-muted">
                      {chk.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="font-display text-base text-ink">Keyword Alignment</h3>
            <div className="mt-3 space-y-3">
              <div>
                <div className="text-2xs font-medium text-good">
                  Matched Keywords ({analysis.matched_keywords.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {analysis.matched_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-good/25 bg-good/10 px-2 py-0.5 text-2xs text-good"
                    >
                      {kw}
                    </span>
                  ))}
                  {analysis.matched_keywords.length === 0 && (
                    <span className="text-xs text-muted">None detected</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-2xs font-medium text-bad">
                  Missing Keywords ({analysis.missing_keywords.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {analysis.missing_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-bad/25 bg-bad/10 px-2 py-0.5 text-2xs text-bad"
                    >
                      {kw}
                    </span>
                  ))}
                  {analysis.missing_keywords.length === 0 && (
                    <span className="text-xs text-muted">Full keyword coverage!</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Weak Bullets List */}
      {analysis.weak_bullets.length > 0 && (
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base text-ink">
                Flagged Weak Bullet Points ({analysis.weak_bullets.length})
              </h3>
              <p className="text-xs text-muted">
                Weak openings, missing numbers, very short lines or vague words.
              </p>
            </div>
            <button onClick={onGoToRewriter} className="btn-secondary text-xs">
              Open in AI Rewriter
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {analysis.weak_bullets.map((wb) => (
              <div
                key={wb.id}
                className="rounded-xl border border-line bg-paper/60 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xs font-medium text-gold">
                    {wb.parent_title}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-2xs font-semibold uppercase ${
                      wb.severity === 'high'
                        ? 'bg-bad/15 text-bad'
                        : wb.severity === 'medium'
                        ? 'bg-warn/15 text-warn'
                        : 'bg-line text-soft'
                    }`}
                  >
                    {wb.severity}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink">"{wb.original}"</p>
                <ul className="mt-2 space-y-1">
                  {wb.issues.map((iss, i) => (
                    <li key={i} className="text-2xs text-bad">
                      • {iss}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
