import { useState } from 'react'
import { Check, FileEdit, Loader2, Sparkles, X } from 'lucide-react'
import type { Details } from './api'
import { writeFullResume } from './api'
import { applyWritten } from './resume'
import type { StructuredResume, WrittenResume } from './types'

interface FullResumeProps {
  details: Details
  confirmed: string[]
  consent: boolean
  onUse: (resume: StructuredResume) => void
}

// The AI writes the whole resume from numbered facts. Our own code then checks every sentence.
export function FullResume({ details, confirmed, consent, onUse }: FullResumeProps) {
  const [answer, setAnswer] = useState<{ written: WrittenResume; from: StructuredResume } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const missing = !details.resume.full_name.trim()
    ? 'Enter your full name in the Resume Builder first. We use it to hide your name from the AI.'
    : details.jdText.trim().length < 30 ? 'Paste a job description in the first tab first.'
    : !consent ? 'Tick the box above first.' : ''

  const write = async () => {
    setBusy(true)
    setError('')
    setAnswer(null)
    try {
      setAnswer({ written: await writeFullResume(details, confirmed, consent), from: details.resume })
    } catch (problem) {
      setError((problem as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="glass-panel rounded-2xl border-gold/50 p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <h3 className="flex items-center gap-2 font-display text-lg text-ink">
            <FileEdit className="h-5 w-5 text-gold" />
            Write the Whole Resume for This Job
          </h3>
          <p className="mt-1 text-xs text-muted">
            Uses your resume, your GitHub projects and {confirmed.length} confirmed hidden skill{confirmed.length === 1 ? '' : 's'}.
            Every sentence must name its source. It can take a minute or two.
          </p>
          {missing && <p className="mt-1 text-xs text-warn">{missing}</p>}
        </div>
        <button onClick={write} disabled={busy || !!missing} className="btn-primary shrink-0">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? 'Writing and checking...' : 'Write My Resume'}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad">{error}</p>}
      {answer && (
        <Result
          written={answer.written}
          onUse={() => { onUse(applyWritten(answer.from, answer.written)); setAnswer(null) }}
          onDiscard={() => setAnswer(null)}
        />
      )}
    </div>
  )
}

function Result({ written, onUse, onDiscard }: { written: WrittenResume; onUse: () => void; onDiscard: () => void }) {
  const { resume, changes, left_out, sources } = written
  return (
    <div className="mt-5 space-y-5 border-t border-line pt-5 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-soft">
          Job skills shown: {written.score_before}% before, <strong className="text-ink">{written.score_after}% now</strong>.
          Written by {written.model}. Read every line before you use it: our checks catch many false claims, not all.
        </p>
        <div className="flex gap-2">
          <button onClick={onUse} className="btn-primary text-xs"><Check className="h-4 w-4" />Use This Version</button>
          <button onClick={onDiscard} className="btn-secondary text-xs"><X className="h-4 w-4" />Discard</button>
        </div>
      </div>
      {written.warning && <p className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">{written.warning}</p>}

      <article className="space-y-3 rounded-xl border border-line bg-white p-5 text-xs text-ink">
        {resume.summary && <p>{resume.summary}</p>}
        <p><strong>Skills:</strong> {resume.skills.join(', ')}</p>
        {resume.sections.map((section) => (
          <section key={section.title} className="space-y-2">
            <h4 className="font-display text-base">{section.title}</h4>
            {section.entries.map((entry, number) => (
              <div key={number}>
                <h5 className="font-semibold">{entry.heading}</h5>
                {(entry.detail || entry.url) && <p className="text-muted">{[entry.detail, entry.url].filter(Boolean).join(' | ')}</p>}
                <ul className="list-disc space-y-1 pl-5">
                  {entry.bullets.map((bullet) => (
                    <li key={bullet.text}>
                      {bullet.text}
                      <details className="text-2xs text-muted">
                        <summary className="w-fit text-gold">Source</summary>
                        {bullet.sources.map((id) => sources[id].url
                          ? <p key={id}>GitHub project: <a href={sources[id].url} target="_blank" rel="noreferrer">{sources[id].url}</a></p>
                          : <p key={id}>Your resume: “{sources[id].text}”</p>)}
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </article>

      <div>
        <h4 className="font-display text-base text-ink">What Our Checker Changed ({changes.length})</h4>
        {changes.length === 0 && <p className="text-xs text-muted">Every line the AI wrote passed our checks.</p>}
        <ul className="mt-2 space-y-2 text-xs">
          {changes.map((change, number) => (
            <li key={number} className="rounded-lg border border-line bg-paper/60 px-3 py-2">
              <del className="text-bad">{change.text}</del>
              <div className="text-muted">Reason: {change.reason}. {change.kept ? `Used instead: ${change.kept}` : 'Removed.'}</div>
            </li>
          ))}
        </ul>
      </div>
      {left_out.length > 0 && (
        <div>
          <h4 className="font-display text-base text-ink">Left Out by the AI ({left_out.length})</h4>
          <p className="text-xs text-muted">Add these again in the Resume Builder if they matter. Your jobs and education are always kept.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-soft">{left_out.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
    </div>
  )
}
