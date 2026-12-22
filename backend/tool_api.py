"""The web addresses behind the tool page's tabs. main.py adds GitHub, the full AI resume and the Word file."""
import json
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, Response, UploadFile

from bullets import rewrite_bullets
from pdf_templates import report_pdf, resume_pdf
from resume_parser import check_formatting, parse_file
from rewriter import AIError
from schemas import (
    Analysis, AnalyzeRequest, BulletRequest, JobAnalysis, JobRequest, MultiJobRequest, ParsedFile, ReportPdfRequest,
    ResumePdfRequest, StructuredResume,
)
from scorer import analyze, analyze_job

MAX_FILE_BYTES = 5 * 1024 * 1024
SAMPLE = json.loads((Path(__file__).parent / "sample_data.json").read_text(encoding="utf-8"))  # a made-up person
router = APIRouter(prefix="/api")


@router.post("/resume/upload")
def upload(file: UploadFile = File(...)) -> ParsedFile:
    data = file.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(400, "The resume must be smaller than 5 MB.")
    try:
        return parse_file(file.filename or "", data)
    except ValueError as error:
        raise HTTPException(400, str(error))


@router.get("/resume/sample")
def sample():
    resume = StructuredResume(**SAMPLE["resume"])
    words = len(json.dumps(SAMPLE["resume"]).split())
    return {
        "filename": "Sample resume (made up)",
        "structured_resume": resume,
        "formatting_checks": check_formatting(resume, words),
        "page_count": 1,
        "word_count": words,
        "target_role": SAMPLE["jobs"][0]["label"],
        "jd_text": SAMPLE["jobs"][0]["jd_text"],
    }


@router.get("/analysis/sample-jobs")
def sample_jobs():
    return {"jobs": SAMPLE["jobs"]}


@router.post("/analysis/jd")
def read_job(request: JobRequest) -> JobAnalysis:
    job = analyze_job(request.jd_text, request.target_role)
    if not job.required_skills:
        raise HTTPException(400, "No known skills were found in this job description. Paste the full text.")
    return job


@router.post("/analysis/full")
def full_analysis(request: AnalyzeRequest) -> Analysis:
    try:
        return analyze(request.resume, request.jd_text, request.target_role, request.formatting_checks)
    except ValueError as error:
        raise HTTPException(400, str(error))


@router.post("/analysis/multi-job")
def compare_jobs(request: MultiJobRequest):
    results = []
    for job in request.jobs:
        try:
            result = analyze(request.resume, job.jd_text, job.label, request.formatting_checks)
        except ValueError as error:
            raise HTTPException(400, f"{job.label}: {error}")
        results.append({
            "id": job.id,
            "label": job.label,
            "company": job.company,
            "experience_level": result.jd_analysis.experience_level,
            "scores": result.scores,
            "matched_skills": result.matched_keywords,
            "missing_skills": result.missing_keywords,
        })
    results.sort(key=lambda result: result["scores"].overall_compatibility, reverse=True)
    return {"results": results, "best_fit_id": results[0]["id"]}


@router.post("/rewrite/bullets")
def bullets(request: BulletRequest):
    if not request.consent:
        raise HTTPException(400, "Please agree to send your details to the AI first.")
    try:
        results, model = rewrite_bullets(request.items, request.name, request.jd_text, request.target_role, request.tone)
    except AIError as error:
        raise HTTPException(503, str(error))
    return {"results": results, "model": model}


@router.post("/export/resume-pdf")
def export_resume(request: ResumePdfRequest):
    return pdf(resume_pdf, request.resume, request.template, request.accent_color)


@router.post("/export/analysis-pdf")
def export_report(request: ReportPdfRequest):
    return pdf(report_pdf, request.candidate_name, request.analysis)


def pdf(make, *details):
    try:
        return Response(make(*details), media_type="application/pdf")
    except ValueError as error:
        raise HTTPException(400, str(error))
