import { History, RotateCcw, Trash2, Save, HardDrive } from 'lucide-react'
import type { ResumeVersionRecord } from './types'
import { formatDate, getScoreBadgeClass } from './utils'

interface VersionHistoryProps {
  versions: ResumeVersionRecord[]
  currentScore: number
  onSaveSnapshot: () => void
  onRestore: (record: ResumeVersionRecord) => void
  onDelete: (id: string) => void
}

export function VersionHistory({
  versions,
  currentScore,
  onSaveSnapshot,
  onRestore,
  onDelete,
}: VersionHistoryProps) {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl text-ink">Resume Version History</h2>
          <p className="mt-1 text-sm text-muted">
            Keep a version for each job. They are saved in this browser only, never on our server.
          </p>
        </div>
        <button onClick={onSaveSnapshot} className="btn-primary self-start sm:self-auto">
          <Save className="h-4 w-4" />
          Save Current Version
        </button>
      </div>

      {versions.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-line text-muted">
            <History className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-base text-ink">
            No saved versions yet
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Save one after you tailor your resume for a job.
          </p>
          <button onClick={onSaveSnapshot} className="btn-secondary mt-5">
            Save First Version
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {versions.map((ver) => {
            const delta = currentScore > 0 && ver.overall_score > 0 ? currentScore - ver.overall_score : 0
            return (
              <div
                key={ver.id}
                className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base text-ink">
                      {ver.label}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-2xs font-semibold ${getScoreBadgeClass(
                        ver.overall_score,
                      )}`}
                    >
                      {ver.overall_score ? `${ver.overall_score}/100` : 'Not scored'}
                    </span>
                    {delta !== 0 && (
                      <span
                        className={`text-2xs font-medium ${
                          delta > 0 ? 'text-good' : 'text-warn'
                        }`}
                      >
                        Current is {delta > 0 ? `+${delta}` : delta} pts
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span>{ver.target_role || 'General Role'}</span>
                    <span>·</span>
                    <span>{formatDate(ver.created_at)}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="h-3 w-3 text-muted" />
                      This browser
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onRestore(ver)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-gold" />
                    Restore
                  </button>
                  <button
                    onClick={() => onDelete(ver.id)}
                    className="rounded-xl border border-line p-2 text-muted transition hover:border-bad/40 hover:text-bad"
                    aria-label="Delete version"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
