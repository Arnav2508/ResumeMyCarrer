// The same shapes as backend/schemas.py.
export interface ExperienceItem {
  id: string
  role: string
  company: string
  location: string
  dates: string
  bullets: string[]
}

export interface ProjectItem {
  id: string
  name: string
  tech_stack: string
  dates: string
  url: string
  bullets: string[]
}

export interface EducationItem {
  id: string
  degree: string
  institution: string
  dates: string
  details: string
}

export interface StructuredResume {
  full_name: string
  headline: string
  email: string
  phone: string
  location: string
  linkedin: string
  github: string
  summary: string
  skills: string[]
  experience: ExperienceItem[]
  projects: ProjectItem[]
  education: EducationItem[]
  certifications: string[]
}

export interface FormattingCheck {
  id: string
  label: string
  status: 'pass' | 'warn' | 'fail'
  detail: string
  impact: string
}

export interface ParseResumeResponse {
  filename: string
  file_size_bytes: number
  page_count: number
  word_count: number
  structured_resume: StructuredResume
  formatting_checks: FormattingCheck[]
  warnings: string[]
}

export interface SampleResponse extends Omit<ParseResumeResponse, 'file_size_bytes' | 'warnings'> {
  target_role: string
  jd_text: string
}

export interface JDAnalysisResponse {
  target_role: string
  required_skills: string[]
  preferred_skills: string[]
  experience_level: string
}

export interface ScoreBreakdown {
  overall_compatibility: number
  keyword_match: number
  formatting_score: number
  skills_relevance: number
  section_completeness: number
  text_similarity: number
}

export interface SkillGapCategory {
  matching: string[]
  partially_matching: string[]
  missing: string[]
  learning_recommendations: { skill: string; priority: string; suggestion: string }[]
}

export interface WeakBulletItem {
  id: string
  parent_title: string
  original: string
  issues: string[]
  severity: 'high' | 'medium' | 'low'
}

export interface AnalyzeResponse {
  scores: ScoreBreakdown
  jd_analysis: JDAnalysisResponse
  skill_gap: SkillGapCategory
  matched_keywords: string[]
  missing_keywords: string[]
  formatting_checks: FormattingCheck[]
  section_evaluations: {
    section: string
    score: number
    status: 'strong' | 'moderate' | 'needs_work'
    feedback: string
    recommendations: string[]
  }[]
  weak_bullets: WeakBulletItem[]
  actionable_suggestions: string[]
  executive_summary: string
}

// Skills the job wants, compared with the resume, GitHub and the extra skills.
export interface HiddenSkill {
  skill: string
  proofs: { repo: string; url: string; place: string }[]
  self_listed: boolean
}

export interface Evidence {
  jd_skills: string[]
  in_resume: { skill: string }[]
  hidden: HiddenSkill[]
  missing: string[]
  projects_checked: number
  warning: string
}

export interface BulletSuggestion {
  id: string
  rewritten: string
  reason: string
  problem: string // why our checker refused it, or empty
}

export interface WrittenEntry {
  heading: string
  detail: string
  url: string
  bullets: { text: string; sources: string[] }[]
}

export interface WrittenResume {
  resume: {
    name: string
    contact: string
    summary: string
    skills: string[]
    sections: { title: string; entries: WrittenEntry[] }[]
  }
  changes: { text: string; reason: string; kept: string }[]
  left_out: string[]
  sources: Record<string, { text: string; url: string }>
  score_before: number
  score_after: number
  warning: string
  model: string
}

export interface ResumeVersionRecord {
  id: string
  label: string
  target_role: string
  overall_score: number
  resume_data: StructuredResume
  jd_text: string
  created_at: string
}

export type WorkspaceTab =
  | 'upload' | 'dashboard' | 'xray' | 'analysis' | 'rewriter' | 'skills' | 'multijob' | 'builder' | 'history'

export interface MultiJobItem {
  id: string
  label: string
  company: string
  jd_text: string
}

export interface MultiJobResponse {
  results: {
    id: string
    label: string
    company: string
    experience_level: string
    scores: ScoreBreakdown
    matched_skills: string[]
    missing_skills: string[]
  }[]
  best_fit_id: string
}
