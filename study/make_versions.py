"""Make the three blind versions of each student's resume for the study. See study/README.md.

Run from the project folder: backend\\.venv\\Scripts\\python.exe study\\make_versions.py
"""
import csv
import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "backend"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from checker import find_problem, to_text  # noqa: E402
from exporter import Resume, to_pdf  # noqa: E402
from facts import SECTION_TITLE, build_facts, hide_personal, split_contact  # noqa: E402
from matcher import compare  # noqa: E402
from reader import read_resume  # noqa: E402
from rewriter import write_draft  # noqa: E402

# What an ordinary user might ask an AI: no evidence rules, no GitHub, no check.
PLAIN_RULES = """Rewrite this resume so that it matches the job description as well as possible.
In "sources", give the ids of the facts you used, or an empty list."""


def original_version(lines):
    """The student's own words in the same layout as the other versions, so that nobody can tell them apart."""
    sections = [{"title": "Profile", "entries": []}]
    for line in lines:
        if SECTION_TITLE.fullmatch(line):
            sections.append({"title": line, "entries": []})
        else:
            sections[-1]["entries"].append({"heading": "", "detail": line, "bullets": []})
    return {"summary": "", "skills": [], "sections": [section for section in sections if section["entries"]]}


def ai_only_version(facts, job):
    draft = write_draft(facts, job, [], PLAIN_RULES)
    return {**draft, "summary": draft["summary"]["text"], "skills": [skill["text"] for skill in draft["skills"]]}


def our_version(details, resume_file, job):
    """Use the same web API as the real tool."""
    client = TestClient(main.app)
    files = {"resume": (resume_file.name, resume_file.read_bytes())}
    data = {"job_description": job, "github_username": details["github_username"], "extra_skills": details["extra_skills"]}
    analysis = client.post("/api/analyze", files=files, data=data).json()
    if "hidden" not in analysis or analysis["warning"]:
        raise SystemExit(f"{resume_file.parent.name}: {analysis.get('detail') or analysis['warning']}")
    if details["confirmed"] is None:
        names = json.dumps([item["skill"] for item in analysis["hidden"]])
        raise SystemExit(f"{resume_file.parent.name}: ask the student which of these are true, then put them in "
                         f'"confirmed" in details.json: {names}')
    data |= {"name": details["name"], "consent": "true", "confirmed": details["confirmed"]}
    answer = client.post("/api/rewrite", files=files, data=data).json()
    if "resume" not in answer:
        raise SystemExit(f"{resume_file.parent.name}: {answer['detail']}")
    return answer["resume"], len(answer["changes"]), answer["model"]


def make_blind(resume, label, name):
    """Remove the name, contact details and links. Links would also show which version used GitHub."""
    def hide(text):
        return " ".join(hide_personal(text, name).split())

    return Resume(
        name=label, summary=hide(resume["summary"]), skills=resume["skills"],
        sections=[{
            "title": section["title"],
            "entries": [{
                "heading": hide(entry["heading"]), "detail": hide(entry["detail"]),
                "bullets": [{"text": hide(bullet["text"])} for bullet in entry["bullets"]],
            } for entry in section["entries"]],
        } for section in resume["sections"]],
    )


def save_csv(path, header, rows):
    with path.open("w", newline="", encoding="utf-8-sig") as file:
        csv.writer(file).writerows([header, *rows])


def run(people_folder, output):
    if output.exists():
        raise SystemExit(f"{output} already exists. Move it away first, so that no ratings are overwritten.")
    people = sorted(folder for folder in people_folder.iterdir() if (folder / "details.json").exists())
    if not people:
        raise SystemExit(f"No students found in {people_folder}. See study/README.md.")

    files, key, ratings, claims = {}, [], [], []
    for number, folder in enumerate(people, 1):
        details = json.loads((folder / "details.json").read_text(encoding="utf-8-sig"))
        if details["consent"] is not True:
            raise SystemExit(f"{folder.name}: this student has not agreed to take part.")
        job = (folder / "job.txt").read_text(encoding="utf-8-sig")
        resume_file = next(file for file in sorted(folder.iterdir()) if file.suffix.lower() in (".pdf", ".docx"))
        name = details["name"]
        _, lines = split_contact(read_resume(resume_file.name, resume_file.read_bytes()), name)
        facts = build_facts(lines, "", [], [], [], name)

        ours, changes, model = our_version(details, resume_file, job)
        ai_only = ai_only_version(facts, job)
        if ai_only["model"] != model:
            raise SystemExit(f"{folder.name}: two different AI models answered because one was busy. Run this again later.")
        versions = [("original", original_version(lines)), ("AI only", ai_only), ("ours", ours)]
        random.shuffle(versions)
        for letter, (kind, resume) in zip("ABC", versions):
            label = f"Candidate {number:02}{letter}"
            files[f"{label}.pdf"] = to_pdf(make_blind(resume, label, name))
            score = compare(job, to_text(resume))["score_now"]
            key.append([label, folder.name, kind, score, changes if kind == "ours" else "", model])
            ratings.append(["", label, "", "", "", ""])
            if kind != "original":
                for section in resume["sections"]:
                    for entry in section["entries"]:
                        claims += [[label, hide_personal(bullet["text"], name), ""] for bullet in entry["bullets"]]
        print(f"{folder.name}: done")

    # Save only when everyone worked, so that a half-finished study is never used by mistake.
    output.mkdir(parents=True)
    for file_name, data in files.items():
        (output / file_name).write_bytes(data)
    save_csv(output / "ratings.csv", ["rater", "resume", "fits the job 1-5", "clear 1-5", "believable 1-5", "would interview yes/no"], ratings)
    save_csv(output / "claims.csv", ["resume", "sentence", "true yes/no"], claims)
    save_csv(output / "SECRET_key.csv", ["resume", "student", "version", "score", "lines changed by checker", "AI model"], key)
    print(f"Saved in {output}. Do not show SECRET_key.csv to the raters.")


if __name__ == "__main__":
    run(HERE / "private" / "students", HERE / "private" / "output")
