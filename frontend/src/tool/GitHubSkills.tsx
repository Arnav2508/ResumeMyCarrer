import { FolderGit2, Plus } from 'lucide-react'
import type { Evidence } from './types'

interface GitHubSkillsProps {
  evidence: Evidence
  confirmed: string[]
  onConfirm: (skills: string[]) => void
  onAddToSkills: (skills: string[]) => void
}

// Hidden skills: the job wants them, the resume does not show them, but there is evidence.
export function GitHubSkills({ evidence, confirmed, onConfirm, onAddToSkills }: GitHubSkillsProps) {
  const total = evidence.jd_skills.length
  const now = evidence.in_resume.length
  const percent = (found: number) => Math.round((100 * found) / total)
  const toggle = (skill: string) =>
    onConfirm(confirmed.includes(skill) ? confirmed.filter((name) => name !== skill) : [...confirmed, skill])

  return (
    <div className="glass-panel rounded-2xl border-gold/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h3 className="flex items-center gap-2 font-display text-lg text-ink">
            <FolderGit2 className="h-5 w-5 text-gold" />
            Hidden Skills ({evidence.hidden.length})
          </h3>
          <p className="mt-1 text-xs text-muted">
            This job wants them and your resume does not show them, but we found evidence. Untick any you could not
            explain in an interview. GitHub projects checked: {evidence.projects_checked}.
          </p>
        </div>
        <div className="flex gap-3 text-center">
          <Score title="Job skills now" value={percent(now)} />
          <Score title="With ticked skills" value={percent(now + confirmed.length)} highlight />
        </div>
      </div>

      {evidence.warning && <p className="mt-3 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">{evidence.warning}</p>}
      {evidence.hidden.length === 0 && !evidence.warning && (
        <p className="mt-4 text-xs text-soft">
          No hidden skills found. Add your GitHub username or extra skills in the first tab, then run the analysis again.
        </p>
      )}

      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {evidence.hidden.map((item) => (
          <li key={item.skill} className="min-w-0 rounded-xl border border-line bg-paper/60 p-3.5 text-xs">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
              <input type="checkbox" checked={confirmed.includes(item.skill)} onChange={() => toggle(item.skill)} />
              {item.skill}
            </label>
            {item.proofs.map((proof) => (
              <div key={proof.repo} className="mt-1 break-words pl-[26px] text-muted">
                Found in <a href={proof.url} target="_blank" rel="noreferrer">{proof.repo}</a> ({proof.place})
              </div>
            ))}
            {item.self_listed && <div className="mt-1 pl-[26px] text-muted">You listed this</div>}
          </li>
        ))}
      </ul>

      {evidence.hidden.length > 0 && (
        <button onClick={() => onAddToSkills(confirmed)} disabled={confirmed.length === 0} className="btn-secondary mt-4 text-xs">
          <Plus className="h-4 w-4" />
          Add ticked skills to my skills list
        </button>
      )}
    </div>
  )
}

function Score({ title, value, highlight }: { title: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-2 ${highlight ? 'border-gold/50 bg-gold/10' : 'border-line bg-paper/60'}`}>
      <div className="font-display text-2xl text-ink">{value}%</div>
      <div className="text-2xs text-muted">{title}</div>
    </div>
  )
}
