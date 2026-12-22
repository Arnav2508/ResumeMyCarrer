"""Tests for the tool page: splitting a resume into parts, scores, AI bullets and PDF designs. No real AI is called."""
import json
from io import BytesIO
from pathlib import Path

import pytest
from docx import Document
from fastapi.testclient import TestClient
from pypdf import PdfReader

import main
import rewriter
from bullets import NewBullet, check_bullet
from resume_parser import parse_entries, parse_text
from schemas import BulletIn, StructuredResume
from scorer import WEIGHTS, analyze, analyze_job, find_weak_bullets, similarity
from test_rewrite import answer_with, gemini_says

client = TestClient(main.app)
SAMPLES = Path(__file__).parent.parent / "samples"
JOB = "Job title: Backend Intern\nWe need Python, SQL and Docker.\nNice to have: AWS"


def sample():
    return client.get("/api/resume/sample").json()


# ---------- splitting a resume into parts ----------

TEXT = """Asha Example
Computer Engineering Student
Pune | asha@example.com | +91 98765 43210 | github.com/asha
SUMMARY
Student who likes backend work.
TECHNICAL SKILLS
Languages: Python, SQL, C++
Tools: Git, CI/CD
EXPERIENCE
Backend Intern
Nova Labs, Pune | Jun 2025 - Aug 2025
• Wrote tests for a payments page and fixed eleven bugs that the
testing team had reported
• Built a small API.
PROJECTS
Chat App | Python, Redis | 2024
- Built a chat server for a college club
Library Manager: a Python program that tracks borrowed books
EDUCATION
B.Tech in Computer Engineering
Example Institute, 2023 - 2027
CGPA: 8.1
ACHIEVEMENTS
Won the college quiz
LANGUAGES
English, Hindi"""


def test_resume_is_split_into_parts():
    resume = parse_text(TEXT)
    assert (resume.full_name, resume.headline) == ("Asha Example", "Computer Engineering Student")
    assert (resume.email, resume.phone, resume.github) == ("asha@example.com", "+91 98765 43210", "github.com/asha")
    assert resume.skills == ["Python", "SQL", "C++", "Git", "CI/CD"]

    job, = resume.experience
    assert (job.role, job.company, job.dates) == ("Backend Intern", "Nova Labs, Pune", "Jun 2025 - Aug 2025")
    assert job.bullets == [
        "Wrote tests for a payments page and fixed eleven bugs that the testing team had reported", "Built a small API.",
    ]
    chat, library = resume.projects
    assert (chat.name, chat.tech_stack, chat.dates) == ("Chat App", "Python, Redis", "2024")
    assert (library.name, library.bullets) == ("Library Manager", ["a Python program that tracks borrowed books"])

    school, = resume.education
    assert (school.degree, school.institution, school.details) == ("B.Tech in Computer Engineering", "Example Institute", "CGPA: 8.1")
    assert resume.certifications == ["Won the college quiz", "Languages: English, Hindi"]


def test_years_are_not_a_phone_number():
    assert parse_text("Asha\nEDUCATION\nB.Tech, Example College, 2020 - 2024").phone == ""


def test_bullet_mark_on_its_own_line():
    entry, = parse_entries(["Chat App 2024", "•", "Built a chat server", "•", "Wrote the tests"])
    assert entry["bullets"] == ["Built a chat server", "Wrote the tests"]


def test_education_on_one_line_with_a_grade():
    resume = parse_text("Asha\nEDUCATION\nB.E. in Information Technology | 2022 - 2026 | CGPA 8.4\nExample College, Pune")
    school, = resume.education
    assert (school.degree, school.institution) == ("B.E. in Information Technology", "Example College, Pune")
    assert (school.dates, school.details) == ("2022 - 2026", "CGPA 8.4")


def test_empty_and_strange_text_do_not_crash():
    for text in ("", "Asha", "•\n•\n•", "PROJECTS\n|\n2024\n- ", "EDUCATION\n2024", "EDUCATION\nCGPA 8.4 B.Tech"):
        parse_text(text)


def test_sample_file_upload():
    data = (SAMPLES / "sample_resume.docx").read_bytes()
    body = client.post("/api/resume/upload", files={"file": ("cv.docx", data)}).json()
    resume = body["structured_resume"]
    assert resume["full_name"] == "Asha Example"
    assert [project["name"] for project in resume["projects"]] == ["Library Manager", "Personal Website"]


@pytest.mark.parametrize("name, data", [("cv.txt", b"text"), ("cv.pdf", b"not a pdf"), ("cv.docx", b"")])
def test_bad_upload_is_explained(name, data):
    response = client.post("/api/resume/upload", files={"file": (name, data)})
    assert response.status_code == 400 and isinstance(response.json()["detail"], str)


def test_word_file_with_a_table_is_flagged():
    document = Document()
    document.add_paragraph("Asha Example, a student with a resume that is long enough to read")
    document.add_table(1, 2).cell(0, 0).text = "Python"
    file = BytesIO()
    document.save(file)
    body = client.post("/api/resume/upload", files={"file": ("cv.docx", file.getvalue())}).json()
    assert {check["id"]: check["status"] for check in body["formatting_checks"]}["tables"] == "warn"


# ---------- scores ----------

def test_weights_add_up_to_100():
    assert sum(WEIGHTS.values()) == 100


def test_required_and_preferred_skills():
    job = analyze_job(JOB)
    assert (job.target_role, job.required_skills, job.preferred_skills) == ("Backend Intern", ["Python", "SQL", "Docker"], ["AWS"])


@pytest.mark.parametrize("text, level", [
    ("2-4 years of Python", "2 to 4 years"), ("2+ years of Python", "2+ years"),
    ("Internal tools in Python", "Experience not stated"), ("Python internship", "Entry level"),
])
def test_experience_level(text, level):
    assert analyze_job(text).experience_level == level


def test_scores_by_hand():
    resume = StructuredResume(
        skills=["Python", "SQL"], projects=[{"id": "p", "name": "Shop", "bullets": ["Built a shop in Python"]}],
    )
    result = analyze(resume, JOB)
    # Python is listed and shown, SQL is only listed, Docker and AWS are missing.
    assert (result.skill_gap.matching, result.skill_gap.partially_matching) == (["Python"], ["SQL"])
    assert result.skill_gap.missing == ["Docker", "AWS"]
    assert result.scores.keyword_match == 50          # 2 of 4 skills
    assert result.scores.skills_relevance == 55       # (1 + 0.65) of 3 required skills
    parts = result.scores.model_dump()
    assert result.scores.overall_compatibility == round(sum(parts[name] * weight for name, weight in WEIGHTS.items()) / 100)


def test_similarity():
    assert similarity("python chat server", "python chat server") == pytest.approx(1)
    assert similarity("python chat server", "sales manager") == 0
    assert similarity("", "") == 0
    assert 0 < similarity("python chat server", "python developer") < 1


def test_similarity_matches_a_hand_calculation():
    # "python" is in both texts (weight 1), the other word and the pair are in one text (weight ln(1.5) + 1).
    rare = 1.4054651
    assert similarity("python chat", "python sales") == pytest.approx(1 / (1 + 2 * rare ** 2))


def test_weak_bullets():
    resume = StructuredResume(projects=[{"id": "p", "name": "Shop", "bullets": [
        "Worked on some pages", "Built a shop in Python that lists 40 products for a local store", "",
    ]}])
    bullet, = find_weak_bullets(resume)
    assert (bullet.id, bullet.severity) == ("p-b0", "high")


def test_job_without_known_skills_is_explained():
    body = {"resume": {}, "jd_text": "We need a friendly person who bakes good bread every day."}
    response = client.post("/api/analysis/full", json=body)
    assert response.status_code == 400 and "No known skills" in response.json()["detail"]
    assert client.post("/api/analysis/jd", json={"jd_text": " " * 40}).status_code == 400


def test_sample_analysis_and_job_comparison():
    data = sample()
    body = {"resume": data["structured_resume"], "formatting_checks": data["formatting_checks"]}
    full = client.post("/api/analysis/full", json={**body, "jd_text": data["jd_text"]})
    assert full.status_code == 200
    jobs = client.get("/api/analysis/sample-jobs").json()["jobs"]
    result = client.post("/api/analysis/multi-job", json={**body, "jobs": jobs}).json()
    scores = [job["scores"]["overall_compatibility"] for job in result["results"]]
    assert scores == sorted(scores, reverse=True) and result["best_fit_id"] == result["results"][0]["id"]


def test_edited_text_can_be_compared_with_github(monkeypatch):
    project = {"name": "chat-app", "url": "https://github.com/asha/chat-app", "texts": {"README": "Runs in Docker"}}
    monkeypatch.setattr(main, "get_projects", lambda username: [project])
    data = {"resume_text": "Python student", "job_description": JOB, "github_username": "asha"}
    body = client.post("/api/analyze", data=data).json()
    assert [item["skill"] for item in body["hidden"]] == ["Docker"]


# ---------- AI bullets ----------

ITEM = {"id": "b0", "context": "Chat App, Python", "original": "Worked on a chat server for asha@example.com"}


def rewrite(monkeypatch, *texts, **changes):
    results = [{"id": f"b{number}", "rewritten": text, "reason": "Clearer."} for number, text in enumerate(texts)]
    sent = gemini_says(monkeypatch, 200, answer_with(json.dumps({"results": results})))
    return client.post("/api/rewrite/bullets", json={"items": [ITEM], "consent": True, **changes}), sent


def test_good_bullet_is_accepted_and_email_is_hidden(monkeypatch):
    response, sent = rewrite(monkeypatch, "Built a chat server in Python")
    assert response.json()["results"] == [{"id": "b0", "rewritten": "Built a chat server in Python", "reason": "Clearer.", "problem": ""}]
    assert "asha@example.com" not in json.dumps(sent[0]["json"])


@pytest.mark.parametrize("text, problem", [
    ("Built a chat server in Python and Docker", "Docker"),
    ("Built a chat server for 500 users", "500"),
    ("Built a chat server for Google", "Google"),
    ("Led work on a chat server", "leadership"),
])
def test_invented_claims_are_reported(monkeypatch, text, problem):
    response, _ = rewrite(monkeypatch, text)
    assert problem in response.json()["results"][0]["problem"]


def test_missing_answer_is_reported(monkeypatch):
    response, _ = rewrite(monkeypatch)
    assert "no answer" in response.json()["results"][0]["problem"]


def test_bullets_need_consent(monkeypatch):
    response, sent = rewrite(monkeypatch, "Built a chat server", consent=False)
    assert response.status_code == 400 and not sent


def test_ai_failure_is_explained(monkeypatch):
    gemini_says(monkeypatch, 503, {})
    response = client.post("/api/rewrite/bullets", json={"items": [ITEM], "consent": True})
    assert response.status_code == 503 and "busy" in response.json()["detail"]


def test_unusable_answer_is_explained(monkeypatch):
    gemini_says(monkeypatch, 200, answer_with("[]"))
    assert client.post("/api/rewrite/bullets", json={"items": [ITEM], "consent": True}).status_code == 503


# ---------- PDF designs ----------

@pytest.mark.parametrize("template", ["modern", "executive", "minimal"])
def test_resume_pdf_can_be_read_back(template):
    resume = sample()["structured_resume"]
    response = client.post("/api/export/resume-pdf", json={"resume": resume, "template": template})
    assert response.content[:4] == b"%PDF"
    parsed = client.post("/api/resume/upload", files={"file": ("cv.pdf", response.content)}).json()["structured_resume"]
    assert parsed["full_name"] == resume["full_name"] and parsed["skills"] == resume["skills"]
    for part in ("experience", "projects"):
        assert [entry["bullets"] for entry in parsed[part]] == [entry["bullets"] for entry in resume[part]]


@pytest.mark.parametrize("template", ["modern", "executive"])
def test_pdf_refuses_letters_it_cannot_show(template):
    response = client.post("/api/export/resume-pdf", json={"resume": {"full_name": "आशा"}, "template": template})
    assert response.status_code == 400


def test_empty_resume_still_makes_a_pdf():
    assert client.post("/api/export/resume-pdf", json={"resume": {}}).status_code == 200


def test_report_pdf():
    data = sample()
    analysis = client.post("/api/analysis/full", json={"resume": data["structured_resume"], "jd_text": data["jd_text"]}).json()
    response = client.post("/api/export/analysis-pdf", json={"candidate_name": "Asha <b>", "analysis": analysis})
    text = "".join(page.extract_text() for page in PdfReader(BytesIO(response.content)).pages)
    assert "Asha <b>" in text and "MISSING" in text.upper()


@pytest.mark.parametrize("new, refused", [("Improved page speed with Redis", True), ("Helped improve page speed with Redis", False)])
def test_helping_is_not_turned_into_doing(new, refused):
    item = BulletIn(id="a", context="Intern, Nova Labs", original="Helped improve page speed by adding Redis")
    assert bool(check_bullet(item, NewBullet(id="a", rewritten=new, reason=""))["problem"]) == refused
