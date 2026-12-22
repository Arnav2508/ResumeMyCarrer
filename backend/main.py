"""The web API.

/api/analyze  steps 1 to 3: read, collect, match
/api/rewrite  steps 4 and 5: the AI writes, then our code checks every line
/api/export   saves the checked resume as Word or PDF

tool_api.py adds the other addresses that the tool page uses.
"""
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Response, UploadFile

from checker import check_resume, find_left_out, to_text
from exporter import Resume, to_docx, to_pdf
from facts import build_facts, split_contact
from github_api import GitHubError, get_projects
from matcher import compare, find_skills
from reader import clean, read_resume
from rewriter import AIError, write_draft
from tool_api import MAX_FILE_BYTES, router

MAX_CHARS = 20_000  # about 7 full pages

load_dotenv(Path(__file__).parent / ".env")  # keys stay in this private file
app = FastAPI(title="ResumeYourCareer")
app.include_router(router)  # the scores, bullets and PDF designs of the tool page


def read_inputs(
    resume: UploadFile | None = File(None),
    resume_text: str = Form(""),
    education: str = Form(""),
    experience: str = Form(""),
    own_projects: str = Form(""),
    achievements: str = Form(""),
    job_description: str = Form(...),
    github_username: str = Form(""),
    extra_skills: str = Form(""),
):
    """Steps 1 to 3. Both /analyze and /rewrite start with this. Nothing is stored."""
    if resume and resume.filename:
        data = resume.file.read(MAX_FILE_BYTES + 1)
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(400, "The resume must be smaller than 5 MB.")
        try:
            resume_text = read_resume(resume.filename, data)
        except ValueError as error:
            raise HTTPException(400, str(error))
    elif resume_text.strip():  # the tool page sends the text, with the user's own edits
        resume_text = clean(resume_text)
    else:
        # No resume yet: the typed details take its place.
        parts = {"Education": education, "Experience": experience, "Projects": own_projects, "Achievements": achievements}
        resume_text = clean("\n".join(f"{title}\n{text}" for title, text in parts.items() if text.strip()))
        if not resume_text:
            raise HTTPException(400, "Upload a resume, or fill in at least one box about yourself.")

    if len(resume_text) > MAX_CHARS or len(job_description) > MAX_CHARS or len(extra_skills) > MAX_CHARS:
        raise HTTPException(400, f"The text is too long. Keep each part under {MAX_CHARS:,} characters.")
    if not find_skills(job_description):
        raise HTTPException(400, "No known skills were found in this job description. Paste the full text.")

    # If GitHub fails we still show the resume result.
    projects, warning = [], ""
    if github_username.strip():
        try:
            projects = get_projects(github_username)
        except GitHubError as error:
            warning = f"{error} Showing results without GitHub."

    return {
        "resume_text": resume_text,
        "job_description": job_description,
        "extra_skills": extra_skills,
        "projects": projects,
        "warning": warning,
        "result": compare(job_description, resume_text, extra_skills, projects),
    }


@app.post("/api/analyze")
def analyze(inputs: dict = Depends(read_inputs)):
    return {**inputs["result"], "projects_checked": len(inputs["projects"]), "warning": inputs["warning"]}


@app.post("/api/rewrite")
def rewrite(
    inputs: dict = Depends(read_inputs),
    name: str = Form(..., max_length=100),
    contact: str = Form("", max_length=1000),
    confirmed: list[str] = Form([]),
    consent: bool = Form(False),
):
    name = " ".join(name.split())
    if not name:
        raise HTTPException(400, "Enter your full name.")
    if not consent:
        raise HTTPException(400, "Please agree to send your details to the AI first.")

    # Only hidden skills that the user confirmed may be used.
    result = inputs["result"]
    hidden = [item["skill"] for item in result["hidden"]]
    rejected = [skill for skill in hidden if skill not in confirmed]
    in_resume = [item["skill"] for item in result["in_resume"]]
    wanted = [skill for skill in result["jd_skills"] if skill in in_resume or skill in hidden and skill not in rejected]

    found_contact, lines = split_contact(inputs["resume_text"], name)
    facts = build_facts(lines, inputs["extra_skills"], inputs["projects"], result["jd_skills"], rejected, name)
    try:
        draft = write_draft(facts, inputs["job_description"], result["missing"] + rejected)
    except AIError as error:
        raise HTTPException(503, str(error))

    resume, changes = check_resume(draft, facts, wanted)
    after = compare(inputs["job_description"], to_text(resume))
    return {
        "resume": {"name": name, "contact": contact.strip() or found_contact, **resume},
        "changes": changes,
        "left_out": find_left_out(facts, resume),
        "sources": {fact["id"]: {"text": fact["original"], "url": fact["url"]} for fact in facts},
        "score_before": result["score_now"],
        "score_after": after["score_now"],
        "warning": inputs["warning"],
        "model": draft["model"],
    }


@app.post("/api/export/{file_type}")
def export(file_type: str, resume: Resume):
    if file_type == "docx":
        media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return Response(to_docx(resume), media_type=media_type)
    if file_type == "pdf":
        try:
            return Response(to_pdf(resume), media_type="application/pdf")
        except ValueError as error:
            raise HTTPException(400, str(error))
    raise HTTPException(404, "Choose docx or pdf.")
