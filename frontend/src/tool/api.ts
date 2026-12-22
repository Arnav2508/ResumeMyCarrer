import type {
  AnalyzeResponse, BulletSuggestion, Evidence, FormattingCheck, JDAnalysisResponse, MultiJobItem, MultiJobResponse,
  ParseResumeResponse, ResumeVersionRecord, SampleResponse, StructuredResume, WrittenResume,
} from './types'
import { resumeToText, toWordFile } from './resume'

const MAX_UPLOAD = 4 * 1024 * 1024 // Vercel refuses files a little above this

// Send a request to the Python backend. Throws an Error with a message for the user.
async function send(path: string, body?: FormData | object): Promise<Response> {
  let response: Response
  try {
    response = await fetch(path, body === undefined ? undefined : {
      method: 'POST',
      ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    })
  } catch {
    throw new Error('Could not reach the server. Check your internet connection and that the backend is running.')
  }
  if (response.ok) return response
  const data = await response.json().catch(() => ({}))
  if (typeof data.detail === 'string') throw new Error(data.detail)
  if (response.status === 422) throw new Error('Some text is missing or too long. Shorten it and try again.')
  throw new Error('The server did not respond properly. Please try again.')
}

const get = async <T>(path: string, body?: FormData | object): Promise<T> => (await send(path, body)).json()

export function uploadResumeFile(file: File) {
  if (file.size > MAX_UPLOAD) throw new Error('The resume must be smaller than 4 MB.')
  const form = new FormData()
  form.append('file', file)
  return get<ParseResumeResponse>('/api/resume/upload', form)
}

export const fetchSampleData = () => get<SampleResponse>('/api/resume/sample')
export const fetchSampleMultiJobs = () => get<{ jobs: MultiJobItem[] }>('/api/analysis/sample-jobs')

export const analyzeJobDescription = (jd_text: string, target_role: string) =>
  get<JDAnalysisResponse>('/api/analysis/jd', { jd_text, target_role })

export const runFullAnalysis = (body: {
  resume: StructuredResume; jd_text: string; target_role: string; formatting_checks: FormattingCheck[]
}) => get<AnalyzeResponse>('/api/analysis/full', body)

export const runMultiJobComparison = (body: {
  resume: StructuredResume; formatting_checks: FormattingCheck[]; jobs: MultiJobItem[]
}) => get<MultiJobResponse>('/api/analysis/multi-job', body)

export interface Details { resume: StructuredResume; jdText: string; github: string; extraSkills: string }

function detailsForm({ resume, jdText, github, extraSkills }: Details) {
  const form = new FormData()
  form.append('resume_text', resumeToText(resume))
  form.append('job_description', jdText)
  form.append('github_username', github)
  form.append('extra_skills', extraSkills)
  return form
}

export const findEvidence = (details: Details) => get<Evidence>('/api/analyze', detailsForm(details))

export function writeFullResume(details: Details, confirmed: string[], consent: boolean) {
  const form = detailsForm(details)
  form.append('name', details.resume.full_name)
  form.append('consent', String(consent))
  confirmed.forEach((skill) => form.append('confirmed', skill))
  return get<WrittenResume>('/api/rewrite', form)
}

export const rewriteBullets = (body: {
  items: { id: string; context: string; original: string }[]
  name: string; jd_text: string; target_role: string; tone: string; consent: boolean
}) => get<{ results: BulletSuggestion[]; model: string }>('/api/rewrite/bullets', body)

// Files
async function download(path: string, body: object, filename: string) {
  const blob = await (await send(path, body)).blob()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

const nameOf = (resume: StructuredResume) => resume.full_name.trim() || 'My'

export const exportResumePdf = (resume: StructuredResume, template: string, accent_color: string) =>
  download('/api/export/resume-pdf', { resume, template, accent_color }, `${nameOf(resume)} Resume.pdf`)

export function exportWord(resume: StructuredResume) {
  if (!resume.full_name.trim()) throw new Error('Enter your full name first.')
  return download('/api/export/docx', toWordFile(resume), `${nameOf(resume)} Resume.docx`)
}

export const exportAnalysisPdf = (resume: StructuredResume, analysis: AnalyzeResponse) =>
  download('/api/export/analysis-pdf', { candidate_name: resume.full_name, analysis }, `${nameOf(resume)} Resume Report.pdf`)

// Saved versions stay in this browser. They are never sent to our server.
const STORE = 'resumeyourcareer.versions'

export function loadVersions(): ResumeVersionRecord[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '[]')
  } catch {
    return []
  }
}

export function storeVersions(versions: ResumeVersionRecord[]) {
  try {
    localStorage.setItem(STORE, JSON.stringify(versions))
  } catch {
    throw new Error('This browser could not save the version. Its storage may be full or turned off.')
  }
}
