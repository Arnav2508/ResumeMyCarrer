import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  BookOpen,
  ShieldCheck,
} from 'lucide-react'
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Legend,
  Tooltip,
} from 'recharts'
import type { AnalyzeResponse, Evidence } from './types'
import { GitHubSkills } from './GitHubSkills'

interface SkillGapAnalyserProps {
  analysis: AnalyzeResponse
  evidence: Evidence
  confirmed: string[]
  onConfirm: (skills: string[]) => void
  onAddToSkills: (skills: string[]) => void
}

// Skill areas for the radar chart. The names are the ones in backend/skills.json.
const DOMAIN_BUCKETS: { domain: string; skills: string[] }[] = [
  { domain: 'Languages', skills: ['Python', 'Java', 'JavaScript', 'TypeScript', 'C', 'C++', 'C#', 'Go', 'R', 'Rust', 'Kotlin', 'Swift', 'Dart', 'PHP', 'Ruby', 'Scala', 'MATLAB', 'Bash', 'SQL', 'HTML', 'CSS'] },
  { domain: 'Web & Apps', skills: ['Sass', 'React', 'React Native', 'Next.js', 'Angular', 'Vue', 'Svelte', 'Redux', 'jQuery', 'Tailwind CSS', 'Bootstrap', 'Vite', 'Webpack', 'Three.js', 'D3.js', 'Android', 'iOS', 'Flutter', 'Figma', 'UI/UX'] },
  { domain: 'Backend', skills: ['Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Spring', 'Spring Boot', 'Hibernate', 'ASP.NET', '.NET', 'Laravel', 'Ruby on Rails', 'REST', 'GraphQL', 'gRPC', 'WebSockets', 'Microservices'] },
  { domain: 'Data', skills: ['MySQL', 'PostgreSQL', 'SQLite', 'MongoDB', 'Redis', 'Firebase', 'Supabase', 'Cassandra', 'DynamoDB', 'Oracle Database', 'SQL Server', 'Elasticsearch', 'Neo4j', 'NoSQL', 'Prisma', 'Data Analysis', 'Data Science', 'Data Visualization', 'Data Engineering', 'Statistics', 'Excel', 'Power BI', 'Tableau', 'Spark', 'Hadoop', 'Kafka', 'Airflow', 'Snowflake', 'ETL', 'Pandas', 'NumPy'] },
  { domain: 'AI', skills: ['Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Generative AI', 'LLMs', 'RAG', 'Prompt Engineering', 'NLP', 'Computer Vision', 'Reinforcement Learning', 'Neural Networks', 'Transformers', 'TensorFlow', 'Keras', 'PyTorch', 'Scikit-learn', 'XGBoost', 'OpenCV', 'YOLO', 'Hugging Face', 'LangChain', 'spaCy', 'NLTK', 'MLflow', 'MLOps'] },
  { domain: 'Cloud & Testing', skills: ['AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Jenkins', 'GitHub Actions', 'CI/CD', 'Linux', 'Nginx', 'Vercel', 'Netlify', 'Heroku', 'Prometheus', 'Grafana', 'Git', 'GitLab', 'Postman', 'Selenium', 'Playwright', 'Cypress', 'Jest', 'JUnit', 'Pytest', 'Unit Testing'] },
]

export function SkillGapAnalyser({ analysis, evidence, confirmed, onConfirm, onAddToSkills }: SkillGapAnalyserProps) {
  const { skill_gap, jd_analysis } = analysis
  // A skill we found on GitHub needs to be added to the resume, not learned.
  const toLearn = skill_gap.learning_recommendations
    .filter((tip) => !evidence.hidden.some((item) => item.skill === tip.skill))
    .slice(0, 6)
  const total =
    skill_gap.matching.length + skill_gap.partially_matching.length + skill_gap.missing.length

  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)

  // Career Gap Predictor: Candidate vs Target Role Competency Radar
  const radarData = DOMAIN_BUCKETS.map((bucket) => {
    const targetCount = bucket.skills.filter(
      (s) => jd_analysis.required_skills.includes(s) || jd_analysis.preferred_skills.includes(s),
    ).length
    if (targetCount === 0) return { domain: bucket.domain, Target: 0, Candidate: 0 }
    const matched = bucket.skills.filter((s) => skill_gap.matching.includes(s)).length
    const partial = bucket.skills.filter((s) => skill_gap.partially_matching.includes(s)).length
    const candidatePct = Math.min(100, Math.round(((matched + partial * 0.65) / targetCount) * 100))
    return {
      domain: bucket.domain,
      Target: 100,
      Candidate: candidatePct,
    }
  })

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl text-ink">
            Career Gap & Hidden Skills
          </h2>
          <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-2xs font-semibold text-gold">
            With GitHub proof
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">
          Maps the gap between your current profile and <span className="text-ink">{jd_analysis.target_role}</span> ({jd_analysis.experience_level}).
        </p>
      </div>

      <GitHubSkills evidence={evidence} confirmed={confirmed} onConfirm={onConfirm} onAddToSkills={onAddToSkills} />

      <div className="flex items-start gap-2.5 rounded-xl border border-earth/25 bg-earth/10 px-4 py-3 text-xs text-ink">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-earth" />
        <span>
          <strong>We never add a missing skill for you.</strong> Use the list below to decide what to learn or what to be
          ready to talk about.
        </span>
      </div>

      {/* Career Gap Predictor Radar + Projection */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <h3 className="font-display text-base text-ink">
            Candidate vs. Target Role Competency Gap
          </h3>
          <p className="text-xs text-muted">
            How much of each skill area this job asks for is in your resume. Areas the job does not mention show 0.
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#cfc6b5" />
                <PolarAngleAxis dataKey="domain" tick={{ fill: '#4d473d', fontSize: 11 }} />
                <Radar
                  name="This job"
                  dataKey="Target"
                  stroke="#5f584d"
                  fill="#5f584d"
                  fillOpacity={0.12}
                />
                <Radar
                  name="Your resume"
                  dataKey="Candidate"
                  stroke="#8a6116"
                  fill="#8a6116"
                  fillOpacity={0.24}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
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

        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">Distribution ({total} role skills)</span>
              <span className="text-muted">{jd_analysis.experience_level}</span>
            </div>
            <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-line">
              <div className="bg-good transition-all" style={{ width: `${pct(skill_gap.matching.length)}%` }} />
              <div className="bg-warn transition-all" style={{ width: `${pct(skill_gap.partially_matching.length)}%` }} />
              <div className="bg-bad transition-all" style={{ width: `${pct(skill_gap.missing.length)}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-2xs">
              <div className="text-good">{skill_gap.matching.length} Matching</div>
              <div className="text-warn">{skill_gap.partially_matching.length} Partial</div>
              <div className="text-bad">{skill_gap.missing.length} Missing</div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Columns */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-good">
            <CheckCircle2 className="h-5 w-5" />
            <h3 className="font-display text-base">
              Matching ({skill_gap.matching.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted">
            In your skills list and shown in your work.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {skill_gap.matching.map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-good/30 bg-good/10 px-2.5 py-1 text-xs font-medium text-good"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-warn">
            <AlertCircle className="h-5 w-5" />
            <h3 className="font-display text-base">
              Partially Matching ({skill_gap.partially_matching.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted">
            Only listed, or only shown. Put it in both places if it is true.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {skill_gap.partially_matching.map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-1 text-xs font-medium text-warn"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-bad">
            <XCircle className="h-5 w-5" />
            <h3 className="font-display text-base">
              Missing ({skill_gap.missing.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted">
            The job asks for these, but your resume does not show them.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {skill_gap.missing.map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-bad/30 bg-bad/10 px-2.5 py-1 text-xs font-medium text-bad"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Learning Recommendations */}
      {toLearn.length > 0 && (
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="flex items-center gap-2 font-display text-base text-ink">
            <BookOpen className="h-4 w-4 text-gold" />
            What to Learn Next
          </h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {toLearn.map((rec) => (
              <div
                key={rec.skill}
                className="rounded-xl border border-line bg-paper/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{rec.skill}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-2xs font-semibold uppercase ${
                      rec.priority === 'High'
                        ? 'bg-bad/15 text-bad'
                        : 'bg-earth/15 text-earth'
                    }`}
                  >
                    {rec.priority} Priority
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{rec.suggestion}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
