"""Tests for steps 4 and 5. The real AI is never called: we give the code made-up AI answers."""
import importlib.util
import json
from io import BytesIO
from pathlib import Path

import httpx
import pytest
from docx import Document
from fastapi.testclient import TestClient

import main
import rewriter
from checker import check_resume, find_left_out, find_problem, tidy
from exporter import Resume, to_docx, to_pdf
from facts import build_facts, describe, hide_personal, split_contact
from reader import read_resume

client = TestClient(main.app)

RESUME = """Asha Example
Pune | asha@example.com | +91 98765 43210 | github.com/asha
Education
B.Tech in Computer Engineering, Example College, 2023-2027
Projects
Library Manager
Built a Python program that tracks 200 books
Activities
Coordinator of the coding club"""

PROJECT = {
    "name": "chat-app",
    "url": "https://github.com/asha/chat-app",
    "texts": {"main language": "Python", "topics": "", "description": "Chat server", "README": "Runs in Docker. Uses Redis."},
}


def sourced(text, *sources):
    return {"text": text, "sources": list(sources)}


def entry(heading, sources, bullets=(), detail=""):
    return {"heading": heading, "detail": detail, "sources": list(sources), "bullets": list(bullets)}


def draft(*entries, summary=("", ()), skills=()):
    sections = [{"title": "Projects", "entries": list(entries)}]
    return {"summary": sourced(summary[0], *summary[1]), "skills": list(skills), "sections": sections}


@pytest.fixture
def facts():
    """R1 Education, R2 degree, R3 Projects, R4 Library Manager, R5 bullet, R6 Activities, R7 club, G1, E1."""
    _, lines = split_contact(RESUME, "Asha Example")
    return build_facts(lines, "AWS Cloud Practitioner", [PROJECT], ["Python", "Docker"], [], "Asha Example")


# ---------- hiding personal details ----------

def test_personal_details_are_hidden():
    text = "ASHA  Example, asha@example.com, +91 98765 43210, (020) 2543-1234, https://asha.dev, linkedin.com/in/asha"
    hidden = hide_personal(text, "Asha Example").lower()
    for secret in ["asha", "example", "98765", "2543", "http", "linkedin"]:
        assert secret not in hidden


@pytest.mark.parametrize("text", ["2023-2027", "2023 - 2027, CGPA 8.5", "Served 100000 users", "Jun 2024 to Aug 2024"])
def test_dates_and_numbers_are_kept(text):
    assert hide_personal(text, "Asha Example") == text


def test_contact_line_is_separated():
    contact, lines = split_contact(RESUME, "Asha Example")
    assert contact == "Pune | asha@example.com | +91 98765 43210 | github.com/asha"
    assert lines[0] == "Education"


def test_project_link_is_not_contact():
    contact, lines = split_contact("Projects\nChat App https://github.com/asha/chat-app", "Asha Example")
    assert contact == ""
    assert len(lines) == 2


def test_facts_are_numbered(facts):
    assert [fact["id"] for fact in facts] == ["R1", "R2", "R3", "R4", "R5", "R6", "R7", "G1", "E1"]


def test_mirror_note_is_not_a_description():
    texts = {"description": "Mirror of https://code.example.com/asha/chat", "README": "A chat server"}
    assert describe({"name": "chat", "texts": texts}) == "GitHub project: chat. README: A chat server."


# ---------- the checker ----------

@pytest.mark.parametrize("text, source, reason", [
    ("Built a Python program that tracks 200 books", "R5", ""),
    ("Developed a library tool in Python for 200 books", "R5", ""),      # new wording is fine
    ("Built a Java program that tracks 200 books", "R5", "Java"),
    ("Built a Python program that tracks 500 books", "R5", "500"),
    ("Built a Python program for Infosys", "R5", "Infosys"),
    ("Led a Python program that tracks 200 books", "R5", "leadership"),
    ("Improved a Python program that tracks 200 books", "R5", "improvement"),
    ("Student specializing in Python", "R5", "expertise"),
    ("Runs a chat server in Docker", "G1", ""),
    ("Runs a chat server in Kubernetes", "G1", "Kubernetes"),
])
def test_checker_rules(facts, text, source, reason):
    problem = find_problem(text, [fact for fact in facts if fact["id"] == source])
    assert reason in problem and bool(problem) == bool(reason)


@pytest.mark.parametrize("text, fixed", [
    ('Built code from my "SQL" book', 'Built code from the "SQL" book'),
    ("Built a responsive site built with HTML", "Built a responsive site with HTML"),
    ("Created a site built using HTML", "Created a site using HTML"),
    ("Built an app with MySQL", "Built an app with MySQL"),
    ("Built a tool that checks apps built by students", "Built a tool that checks apps built by students"),
])
def test_wording_slips_are_fixed(text, fixed):
    assert tidy(text) == fixed


def test_fixed_wording_reaches_the_resume(facts):
    answer = draft(entry("chat-app", ["G1"], [sourced("Built my chat server", "G1")]), summary=("Student with our Python app", ["R2"]))
    resume, changes = check_resume(answer, facts, [])
    assert resume["sections"][0]["entries"][0]["bullets"][0]["text"] == "Built the chat server"
    assert resume["summary"] == "Student with the Python app"
    assert changes == []


def test_text_without_a_source_is_rejected():
    assert find_problem("Wrote code", []) == "no source given"


def test_bad_bullet_falls_back_to_the_resume(facts):
    answer = draft(entry("Library Manager", ["R4"], [sourced("Led 9 people using Java", "R5")]))
    resume, changes = check_resume(answer, facts, ["Python"])
    bullets = resume["sections"][0]["entries"][0]["bullets"]
    assert bullets == [{"text": "Built a Python program that tracks 200 books", "sources": ["R5"]}]
    assert changes[0]["kept"] == bullets[0]["text"]


def test_original_line_is_not_repeated(facts):
    good = "Built a Python program that tracks 200 books"
    answer = draft(entry("Library Manager", ["R4"], [sourced("Led 9 people", "R5"), sourced(good, "R5")]))
    resume, changes = check_resume(answer, facts, [])
    assert [bullet["text"] for bullet in resume["sections"][0]["entries"][0]["bullets"]] == [good]
    assert changes[0]["kept"] == ""


def test_bad_github_bullet_is_removed(facts):
    answer = draft(entry("chat-app", ["G1"], [sourced("Served 9000 users", "G1"), sourced("Runs in Docker", "G1")]))
    resume, changes = check_resume(answer, facts, [])
    checked = resume["sections"][0]["entries"][0]
    assert [bullet["text"] for bullet in checked["bullets"]] == ["Runs in Docker"]
    assert checked["url"] == PROJECT["url"]
    assert changes[0]["kept"] == ""


def test_github_project_is_not_mixed_into_another_project(facts):
    answer = draft(entry("Library Manager", ["R4", "G1"], [sourced("Runs in Docker", "G1")]))
    resume, changes = check_resume(answer, facts, [])
    checked = resume["sections"][0]["entries"][0]
    assert checked["bullets"] == [] and checked["url"] == ""
    assert len(changes) == 1


def test_changed_heading_and_date_are_fixed(facts):
    answer = draft(entry("Smart Library Platform", ["R4"], [], detail="2019"))
    resume, changes = check_resume(answer, facts, [])
    checked = resume["sections"][0]["entries"][0]
    assert (checked["heading"], checked["detail"]) == ("Library Manager", "")
    assert len(changes) == 2


def test_entry_with_made_up_source_is_removed(facts):
    resume, changes = check_resume(draft(entry("Google Intern", ["R99"])), facts, [])
    assert resume["sections"] == []
    assert changes[0]["text"] == "Google Intern"


def test_summary_and_skills_are_checked(facts):
    answer = draft(summary=("Expert in Java", ["R2"]), skills=[sourced("Java", "R5"), sourced("Blockchain", "R5")])
    resume, changes = check_resume(answer, facts, ["Python", "Docker"])
    assert resume["summary"] == ""
    assert resume["skills"] == ["Python", "Docker"]


def test_left_out_lines_are_reported(facts):
    resume, _ = check_resume(draft(entry("Library Manager", ["R4"], [sourced("Tracks 200 books", "R5")])), facts, [])
    left_out = find_left_out(facts, resume)
    assert "Coordinator of the coding club" in left_out
    assert "Library Manager" not in left_out


# ---------- talking to Gemini ----------

def gemini_says(monkeypatch, status, body):
    """Replace the internet call with a fixed answer, and remember what we sent."""
    sent = []

    def post(url, **options):
        sent.append({"url": url, **options})
        return httpx.Response(status, json=body)

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.setattr(rewriter.httpx, "post", post)
    monkeypatch.setattr(rewriter.time, "sleep", lambda seconds: None)
    return sent


def answer_with(text, finish="STOP"):
    return {"candidates": [{"finishReason": finish, "content": {"parts": [{"text": text}]}}]}


@pytest.mark.parametrize("status, body, message, calls", [
    (400, {"error": {"details": [{"reason": "API_KEY_INVALID"}]}}, "rejected", 1),
    (404, {}, "not found", 1),
    (429, {}, "limit", 2),  # one try per model
    (503, {}, "busy", 4),   # two tries per model
    (400, {}, "error 400", 1),
    (200, {}, "did not finish", 1),
    (200, answer_with("{}", "MAX_TOKENS"), "did not finish", 1),
    (200, answer_with("not json"), "unusable", 1),
])
def test_ai_errors_are_explained(monkeypatch, facts, status, body, message, calls):
    sent = gemini_says(monkeypatch, status, body)
    with pytest.raises(rewriter.AIError, match=message):
        rewriter.write_draft(facts, "Python", [])
    assert len(sent) == calls


@pytest.mark.parametrize("trouble", [503, 429, "too slow"])
def test_backup_model_takes_over(monkeypatch, facts, trouble):
    def post(url, **options):
        if rewriter.BACKUP_MODEL in url:
            return httpx.Response(200, json=answer_with(json.dumps(draft())))
        if trouble == "too slow":
            raise httpx.ReadTimeout("too slow")
        return httpx.Response(trouble, json={})

    gemini_says(monkeypatch, 200, {})
    monkeypatch.setattr(rewriter.httpx, "post", post)
    assert rewriter.write_draft(facts, "Python", [])["model"] == rewriter.BACKUP_MODEL


def test_missing_key_is_explained(monkeypatch, facts):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    with pytest.raises(rewriter.AIError, match="GEMINI_API_KEY"):
        rewriter.write_draft(facts, "Python", [])


# ---------- the whole path through the API ----------

def docx_file(text):
    document = Document()
    for line in text.splitlines():
        document.add_paragraph(line)
    file = BytesIO()
    document.save(file)
    return file.getvalue()


def rewrite(monkeypatch, answer, confirmed=("Docker",), use_file=True, **changes):
    sent = gemini_says(monkeypatch, 200, answer_with(json.dumps(answer)))
    monkeypatch.setattr(main, "get_projects", lambda username: [PROJECT])
    data = {
        "job_description": "Python, Docker, Redis and AWS", "github_username": "asha",
        "name": "Asha Example", "consent": "true", "confirmed": list(confirmed), **changes,
    }
    files = {"resume": ("cv.docx", docx_file(RESUME))} if use_file else None
    return client.post("/api/rewrite", data=data, files=files), sent


def test_rewrite_end_to_end(monkeypatch):
    answer = draft(
        entry("Library Manager", ["R4"], [sourced("Developed a Python program that tracks 200 books", "R5")]),
        entry("chat-app", ["G1"], [sourced("Built a chat server that runs in Docker", "G1"), sourced("Used Redis", "G1")]),
        summary=("Computer Engineering student who builds Python projects", ["R2"]),
    )
    response, sent = rewrite(monkeypatch, answer)
    body = response.json()
    assert response.status_code == 200
    assert body["resume"]["contact"].startswith("Pune | asha@example.com")
    assert (body["score_before"], body["score_after"]) == (25, 50)
    # Redis was found on GitHub, but the user did not confirm it.
    assert "Redis" not in json.dumps(body["resume"])
    assert [change["text"] for change in body["changes"]] == ["Used Redis"]

    # Nothing personal was sent to the AI, and the key is in the header, not in the address.
    prompt = json.dumps(sent[0]["json"])
    for secret in ["Asha", "asha@example.com", "98765", "github.com/asha"]:
        assert secret not in prompt
    assert "AWS, Redis" in prompt or "Redis, AWS" in prompt
    assert "test-key" not in sent[0]["url"]


def test_no_ai_answer_can_add_an_unproven_skill(monkeypatch):
    """Even if the AI ignores every rule, no skill without evidence may reach the resume."""
    lie = "Expert in AWS, Redis, Kubernetes and Java who led 50 people at Google"
    answer = draft(
        entry(lie, ["R4", "G1"], [sourced(lie, "R5"), sourced(lie, "G1"), sourced(lie)], detail=lie),
        summary=(lie, ["R1"]), skills=[sourced(name, "R5") for name in ["AWS", "Redis", "Kubernetes", "Java"]],
    )
    body = rewrite(monkeypatch, answer)[0].json()
    text = json.dumps(body["resume"])
    for word in ["AWS", "Redis", "Kubernetes", "Java", "Google", "50", "Expert"]:
        assert word not in text


def test_build_from_scratch(monkeypatch):
    answer = draft(entry("Weather App", ["R4"], [sourced("Built with Python", "R4")]))
    details = {"education": "B.Tech, Example College", "own_projects": "Weather App built with Python"}
    response, _ = rewrite(monkeypatch, answer, use_file=False, contact="asha@example.com", **details)
    body = response.json()
    assert body["resume"]["contact"] == "asha@example.com"
    assert body["resume"]["sections"][0]["entries"][0]["heading"] == "Weather App"


def test_rewrite_needs_name_consent_and_details(monkeypatch):
    assert "full name" in rewrite(monkeypatch, draft(), name="  ")[0].json()["detail"]
    assert "agree" in rewrite(monkeypatch, draft(), consent="false")[0].json()["detail"]
    response, sent = rewrite(monkeypatch, draft(), use_file=False)
    assert "at least one box" in response.json()["detail"]
    assert sent == []  # nothing was sent to the AI


def test_ai_failure_reaches_the_user(monkeypatch):
    monkeypatch.setattr(main, "write_draft", lambda *_: (_ for _ in ()).throw(rewriter.AIError("Busy.")))
    response, _ = rewrite(monkeypatch, draft())
    assert (response.status_code, response.json()["detail"]) == (503, "Busy.")


# ---------- the study script ----------

def test_study_versions_are_blind(monkeypatch, tmp_path):
    path = Path(__file__).parent.parent / "study" / "make_versions.py"
    spec = importlib.util.spec_from_file_location("make_versions", path)
    study = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(study)

    gemini_says(monkeypatch, 200, answer_with(json.dumps(draft(
        entry("Library Manager", ["R4"], [sourced("Asha Example led 9 people", "R5")])))))
    monkeypatch.setattr(main, "get_projects", lambda username: [PROJECT])
    student = tmp_path / "students" / "s1"
    student.mkdir(parents=True)
    (student / "resume.docx").write_bytes(docx_file(RESUME))
    (student / "job.txt").write_text("Python and Docker")
    details = {"consent": True, "name": "Asha Example", "github_username": "asha", "extra_skills": "", "confirmed": None}
    (student / "details.json").write_text(json.dumps(details))

    output = tmp_path / "output"
    with pytest.raises(SystemExit, match="Docker"):  # it first asks which hidden skills are true
        study.run(tmp_path / "students", output)
    assert not output.exists()

    (student / "details.json").write_text(json.dumps({**details, "confirmed": ["Docker"]}))
    study.run(tmp_path / "students", output)
    texts = [read_resume(file.name, file.read_bytes()) for file in output.glob("*.pdf")]
    assert len(texts) == 3
    for text in texts:
        assert "Asha" not in text and "@" not in text and "github.com" not in text
    assert sum("led 9 people" in text for text in texts) == 1  # only the unchecked AI version keeps the lie
    key = (output / "SECRET_key.csv").read_text(encoding="utf-8-sig")
    assert all(kind in key for kind in ["original", "AI only", "ours"])


# ---------- Word and PDF files ----------

SAVED = {
    "name": "Zoë Example", "contact": "zoe@example.com", "summary": "Student & builder of <small> tools",
    "skills": ["Python", "C++"],
    "sections": [{"title": "Projects", "entries": [
        {"heading": "Library Manager", "detail": "2025", "url": "https://github.com/zoe/library",
         "bullets": [{"text": "Tracks 200 books – ₹0 cost"}]},
    ]}],
}


@pytest.mark.parametrize("save, name", [(to_docx, "cv.docx"), (to_pdf, "cv.pdf")])
def test_saved_file_can_be_read_back(save, name):
    text = " ".join(read_resume(name, save(Resume(**SAVED))).split())
    for part in ["Zoë Example", "zoe@example.com", "Student & builder of <small> tools", "Python, C++",
                 "Library Manager", "https://github.com/zoe/library", "Tracks 200 books – ₹0 cost"]:
        assert part in text


def test_pdf_refuses_letters_it_cannot_show():
    saved = {**SAVED, "summary": "学生"}
    response = client.post("/api/export/pdf", json=saved)
    assert response.status_code == 400 and "Word" in response.json()["detail"]
    assert client.post("/api/export/docx", json=saved).status_code == 200


def test_unknown_file_type():
    assert client.post("/api/export/txt", json=SAVED).status_code == 404
