import { useState } from 'react'
import { ArrowRight, Check, Edit3, Loader2, ShieldCheck, Sparkles, Wand2, X } from 'lucide-react'
import type { AnalyzeResponse, BulletSuggestion, StructuredResume } from './types'
import type { Details } from './api'
import { rewriteBullets } from './api'
import { FullResume } from './FullResume'

const MAX_BULLETS = 40 // the backend's limit for one request

interface ResumeRewriterProps {
  details: Details
  analysis: AnalyzeResponse | null
  targetRole: string
  confirmed: string[]
  consent: boolean
  onConsent: (value: boolean) => void
  onApplyBullet: (section: 'experience' | 'projects', parentId: string, bulletIndex: number, newText: string) => void
  onUseResume: (resume: StructuredResume) => void
  onGoToBuilder: () => void
}

interface BulletEntry {
  id: string
  section: 'experience' | 'projects'
  parentId: string
  bulletIndex: number
  title: string
  context: string
  original: string
}

// A suggestion belongs to one wording. If the user edits the bullet, the old suggestion no longer fits.
type Suggestion = BulletSuggestion & { from: string; status: 'pending' | 'accepted' | 'rejected' }

function listBullets(resume: StructuredResume): BulletEntry[] {
  const jobs = resume.experience.flatMap((job) => job.bullets.map((original, bulletIndex) => ({
    id: `${job.id}-b${bulletIndex}`, section: 'experience' as const, parentId: job.id, bulletIndex, original,
    title: [job.role, job.company].filter(Boolean).join(' · '),
    context: [job.role, job.company].filter(Boolean).join(', '),
  })))
  const projects = resume.projects.flatMap((project) => project.bullets.map((original, bulletIndex) => ({
    id: `${project.id}-b${bulletIndex}`, section: 'projects' as const, parentId: project.id, bulletIndex, original,
    title: `Project · ${project.name}`,
    context: [project.name, project.tech_stack].filter(Boolean).join(', '),
  })))
  return [...jobs, ...projects].filter((bullet) => bullet.original.trim().length >= 8)
}

export function ResumeRewriter({
  details, analysis, targetRole, confirmed, consent, onConsent, onApplyBullet, onUseResume, onGoToBuilder,
}: ResumeRewriterProps) {
  const [tone, setTone] = useState('impact')
  const [suggestions, setSuggestions] = useState<Record<string, Suggestion>>({})
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null) // a bullet id, or 'all'
  const [model, setModel] = useState('')
  const [error, setError] = useState<string | null>(null)

  const bullets = listBullets(details.resume)
  const weak = new Set((analysis?.weak_bullets || []).filter((bullet) => bullet.severity !== 'low').map((bullet) => bullet.id))
  const applied = Object.values(suggestions).filter((item) => item.status === 'accepted').length

  const rewrite = async (entries: BulletEntry[], label: string) => {
    setBusy(label)
    setError(null)
    try {
      const answer = await rewriteBullets({
        items: entries.map(({ id, context, original }) => ({ id, context, original })),
        name: details.resume.full_name, jd_text: details.jdText, target_role: targetRole, tone, consent,
      })
      const from = Object.fromEntries(entries.map((entry) => [entry.id, entry.original]))
      const fresh = answer.results.map((item) => [item.id, { ...item, from: from[item.id], status: 'pending' as const }])
      setSuggestions((old) => ({ ...old, ...Object.fromEntries(fresh) }))
      setModel(answer.model)
    } catch (problem) {
      setError((problem as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const accept = (entry: BulletEntry, text: string) => {
    if (!text.trim()) return
    onApplyBullet(entry.section, entry.parentId, entry.bulletIndex, text.trim())
    setSuggestions((old) => ({ ...old, [entry.id]: { ...old[entry.id], rewritten: text.trim(), status: 'accepted' } }))
    setEditing(null)
  }
  const reject = (id: string) => setSuggestions((old) => ({ ...old, [id]: { ...old[id], status: 'rejected' } }))

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-2xl text-ink">AI Resume Rewriter</h2>
          <p className="mt-1 text-sm text-muted">Accept, edit or reject every suggestion yourself.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select value={tone} onChange={(e) => setTone(e.target.value)} className="input-dark !w-auto py-2 text-xs" aria-label="Rewrite tone">
            <option value="impact">Tone: High Impact</option>
            <option value="technical">Tone: Technical</option>
            <option value="concise">Tone: Concise</option>
            <option value="executive">Tone: Formal</option>
          </select>
          <button onClick={() => rewrite(bullets.slice(0, MAX_BULLETS), 'all')} disabled={!!busy || !consent || bullets.length === 0} className="btn-primary">
            {busy === 'all' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy === 'all' ? 'Rewriting All...' : 'Rewrite All Bullets'}
          </button>
          <button onClick={onGoToBuilder} className="btn-secondary">
            Preview & Export
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-good/30 bg-good/10 px-4 py-3 text-xs text-ink">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <ShieldCheck className="h-5 w-5 text-good" />
            <span>
              <strong>Checked by our own code:</strong> a suggestion with a skill, number, name or big claim that is not in
              your own words is refused. The check misses some false claims, so read each line before you accept it.
            </span>
          </div>
          <span className="text-muted">{model && `Written by ${model} · `}<strong className="text-good">{applied} applied</strong></span>
        </div>
        <label className="flex cursor-pointer items-start gap-2 border-t border-good/30 pt-3">
          <input type="checkbox" checked={consent} onChange={(e) => onConsent(e.target.checked)} className="mt-0.5" />
          <span>
            I agree to send my details and the job description to Google Gemini. My name, email, phone and links are removed
            first. On the free plan, Google may use the rest to improve its products.
          </span>
        </label>
      </div>

      {error && <div role="alert" className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-xs text-bad">{error}</div>}

      <FullResume details={details} confirmed={confirmed} consent={consent} onUse={onUseResume} />

      <h3 className="font-display text-xl text-ink">Or Improve One Bullet at a Time</h3>
      {bullets.length > MAX_BULLETS && (
        <p className="text-xs text-warn">"Rewrite All" covers the first {MAX_BULLETS} bullets. Use the button on each of the others.</p>
      )}
      <div className="space-y-4">
        {bullets.map((entry) => {
          const saved = suggestions[entry.id]
          const current = saved && (saved.from === entry.original || saved.status === 'accepted' && saved.rewritten === entry.original)
          return (
            <BulletCard
              key={entry.id}
              entry={entry}
              suggestion={current ? saved : undefined}
              isWeak={weak.has(entry.id)}
              busy={busy === entry.id}
              disabled={!!busy || !consent}
              draft={editing?.id === entry.id ? editing.text : null}
              onDraft={(text) => setEditing(text === null ? null : { id: entry.id, text })}
              onRewrite={() => rewrite([entry], entry.id)}
              onAccept={(text) => accept(entry, text)}
              onReject={() => reject(entry.id)}
            />
          )
        })}
        {bullets.length === 0 && (
          <div className="glass-panel rounded-2xl p-10 text-center text-sm text-muted">
            No bullet points found. Add some in the Resume Builder first.
          </div>
        )}
      </div>
    </div>
  )
}

interface BulletCardProps {
  entry: BulletEntry
  suggestion?: Suggestion
  isWeak: boolean
  busy: boolean
  disabled: boolean
  draft: string | null
  onDraft: (text: string | null) => void
  onRewrite: () => void
  onAccept: (text: string) => void
  onReject: () => void
}

function BulletCard({ entry, suggestion, isWeak, busy, disabled, draft, onDraft, onRewrite, onAccept, onReject }: BulletCardProps) {
  const accepted = suggestion?.status === 'accepted'
  const badge = 'rounded-full px-2 py-0.5 text-2xs font-semibold uppercase'
  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gold">{entry.title}</span>
          {isWeak && !accepted && <span className={`${badge} bg-warn/10 text-warn`}>Weak Bullet</span>}
          {accepted && <span className={`${badge} bg-good/10 text-good`}>Applied</span>}
          {suggestion?.status === 'rejected' && <span className={`${badge} bg-line text-soft`}>Kept Original</span>}
        </div>
        <button onClick={onRewrite} disabled={disabled} className="btn-secondary px-3 py-1.5 text-xs">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 text-gold" />}
          {suggestion ? 'Regenerate' : 'Rewrite with AI'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-paper/60 p-4">
          <div className="text-2xs font-semibold uppercase tracking-wider text-muted">{accepted ? 'Before' : 'Your Bullet'}</div>
          <p className="mt-2 text-sm text-ink">{accepted ? suggestion.from : entry.original}</p>
        </div>

        <div className={`rounded-xl border p-4 ${!suggestion ? 'border-dashed border-line' : suggestion.problem ? 'border-bad/30 bg-bad/10' : accepted ? 'border-good/40 bg-good/10' : 'border-gold/40 bg-gold/10'}`}>
          <div className="text-2xs font-semibold uppercase tracking-wider text-earth">
            {!suggestion ? 'No Suggestion Yet' : suggestion.problem ? 'Refused by Our Checker' : 'AI Suggestion'}
          </div>
          {!suggestion ? (
            <p className="mt-2 text-xs text-muted">
              {disabled && !busy ? 'Tick the box at the top, then choose "Rewrite with AI".' : 'Choose "Rewrite with AI" to get a suggestion.'}
            </p>
          ) : draft !== null ? (
            <div className="mt-2 space-y-2.5">
              <textarea rows={3} value={draft} onChange={(e) => onDraft(e.target.value)} className="input-dark text-sm" aria-label="Edit the suggestion" />
              <div className="flex flex-wrap gap-2">
                <button onClick={() => onAccept(draft)} disabled={!draft.trim()} className="btn-primary px-3 py-1.5 text-xs"><Check className="h-3.5 w-3.5" />Save & Apply</button>
                <button onClick={() => onDraft(null)} className="btn-secondary px-3 py-1.5 text-xs">Cancel</button>
              </div>
            </div>
          ) : suggestion.problem ? (
            <>
              {suggestion.rewritten && <p className="mt-2 text-sm text-soft"><del>{suggestion.rewritten}</del></p>}
              <p className="mt-2 text-xs text-bad">Reason: {suggestion.problem}. Your own bullet stays.</p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink">{suggestion.rewritten}</p>
              <p className="mt-2 text-2xs text-muted">{suggestion.reason}</p>
              {!accepted && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                  <button onClick={() => onAccept(suggestion.rewritten)} className="btn-primary px-3 py-1.5 text-xs"><Check className="h-3.5 w-3.5" />Accept</button>
                  <button onClick={() => onDraft(suggestion.rewritten)} className="btn-secondary px-3 py-1.5 text-xs"><Edit3 className="h-3.5 w-3.5" />Edit</button>
                  <button onClick={onReject} className="btn-secondary px-3 py-1.5 text-xs"><X className="h-3.5 w-3.5" />Reject</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
