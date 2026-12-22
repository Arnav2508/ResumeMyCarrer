"""Step 3: find skills in text, then compare the job description with the evidence."""
import json
import re
from pathlib import Path

SKILLS = json.loads((Path(__file__).parent / "skills.json").read_text(encoding="utf-8"))

# These names are also ordinary letters or words, so they need exact capitals.
CASE_SENSITIVE = {
    "C", "R", "Go", "Rust", "Swift", "Dart", "Node.js", "Express", "Flask",
    "Spring", "REST", "Excel", "Spark", "Unity",
}

# Where a skill can be seen on GitHub, strongest evidence first.
PLACES = ["main language", "topics", "description", "README"]


def build_pattern(name, aliases):
    # A space in a skill name also matches a hyphen or line break: "machine-learning".
    words = "|".join(re.escape(word).replace(r"\ ", r"[\s-]+") for word in [name, *aliases])
    # The skill must stand alone: no "Java" in "JavaScript", no "C" in "C++" or "Objective-C".
    before = r"(?<![\w&+#.])(?<!\w-)"
    after = r"(?![\w+#&])"
    if name not in CASE_SENSITIVE:
        return re.compile(f"{before}(?:{words}){after}", re.IGNORECASE)
    # Skip ordinary English: "Go above", "Excel in", "Spring 2025", "C-level".
    not_english = r"(?!-\w|\s+(?:the|above|beyond|in|at|your|yourself|20\d\d)\b)"
    return re.compile(f"{before}(?:{words}){after}{not_english}")


PATTERNS = {name: build_pattern(name, aliases) for name, aliases in SKILLS.items()}


def find_skills(text):
    """Return the known skills mentioned in the text."""
    return [name for name, pattern in PATTERNS.items() if pattern.search(text)]


def find_github_evidence(projects):
    """Return {skill: [where we saw it]}, with at most one entry per project."""
    evidence = {}
    for place in PLACES:
        for project in projects:
            for skill in find_skills(project["texts"].get(place, "")):
                proofs = evidence.setdefault(skill, [])
                if project["name"] not in [proof["repo"] for proof in proofs]:
                    proofs.append({"repo": project["name"], "url": project["url"], "place": place})
    return evidence


def score(found, total):
    """Percentage of the job's skills that were found."""
    return round(100 * found / total) if total else 0


def compare(jd_text, resume_text, extra_text="", projects=()):
    """Put every skill the job asks for into one group: in resume, hidden or missing."""
    jd_skills = find_skills(jd_text)
    resume_skills = find_skills(resume_text)
    extra_skills = find_skills(extra_text)
    evidence = find_github_evidence(projects)

    in_resume, hidden, missing = [], [], []
    for skill in jd_skills:
        proofs = evidence.get(skill, [])[:3]
        if skill in resume_skills:
            in_resume.append({"skill": skill, "proofs": proofs})
        elif proofs or skill in extra_skills:
            hidden.append({"skill": skill, "proofs": proofs, "self_listed": skill in extra_skills})
        else:
            missing.append(skill)

    return {
        "jd_skills": jd_skills,
        "in_resume": in_resume,
        "hidden": hidden,
        "missing": missing,
        "score_now": score(len(in_resume), len(jd_skills)),
        "score_possible": score(len(in_resume) + len(hidden), len(jd_skills)),
    }
