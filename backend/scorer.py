"""The dashboard scores and advice. Plain rules only, no AI, so the same resume always gets the same score."""
import math
import re
from collections import Counter

from matcher import find_skills, score
from resume_parser import check_formatting
from schemas import Analysis, JobAnalysis, LearningTip, Scores, SectionReview, SkillGap, WeakBullet

# How much each part counts in the overall score. They add up to 100.
WEIGHTS = {
    "keyword_match": 28,
    "skills_relevance": 26,
    "text_similarity": 16,
    "formatting_score": 16,
    "section_completeness": 14,
}

WEAK_START = re.compile(
    r"(?:worked on|responsible for|helped|assisted|participated in|tasked with|involved in|made|did|handled|dealt with|tried to|duties included|was part of)\b",
    re.IGNORECASE,
)
STRONG_VERBS = set(
    "achieved added analysed analyzed automated built coded completed conducted configured coordinated created debugged "
    "delivered deployed designed developed documented enhanced established evaluated fixed founded implemented improved "
    "integrated launched led maintained managed mentored migrated optimised optimized organised organized planned "
    "prepared presented programmed published reduced refactored released researched resolved scaled shipped solved "
    "streamlined taught tested trained translated updated validated won wrote".split()
)
VAGUE = re.compile(r"\b(?:some|various|etc|properly|easily|things|stuff)\b", re.IGNORECASE)
COMMON_WORDS = set(
    "a about all also an and any are as at be been by can do for from has have how if in into is it its more must not of "
    "on or our out so such than that the their them they this to up us was we were what when which who will with you your".split()
)

TIPS = {
    "Kubernetes": "Follow the official Kubernetes interactive tutorial, then run a small project of yours on it.",
    "AWS": "Put one of your projects online with AWS and learn what IAM and S3 do.",
    "Google Cloud": "Put one of your projects online with Cloud Run.",
    "Docker": "Write a Dockerfile for one of your projects and run it from the image.",
    "CI/CD": "Make one of your GitHub projects run its tests on every push.",
    "GitHub Actions": "Add a workflow file that runs your tests on every push.",
    "Pytest": "Write tests for one of your Python projects, including the error cases.",
    "Jest": "Write tests for the main parts of one of your JavaScript projects.",
    "Unit Testing": "Write tests for the most important functions in one of your projects.",
    "Generative AI": "Build a small feature that calls an AI model, and check what it returns.",
    "LLMs": "Build a small feature that calls a language model, and handle its errors and limits.",
    "RAG": "Build a program that answers questions from your own documents and shows its sources.",
    "PostgreSQL": "Move one of your projects to PostgreSQL and learn what an index does.",
    "Redis": "Add a Redis cache to one of your projects and measure the difference.",
}


def analyze_job(jd_text, target_role=""):
    """List what the job asks for. Skills after "Preferred" or "Nice to have" count as preferred."""
    parts = re.split(r"\bpreferred\b|\b(?:nice|good) to have\b|\bbonus\b", jd_text, maxsplit=1, flags=re.IGNORECASE)
    required = find_skills(parts[0])
    preferred = [skill for skill in find_skills(jd_text) if skill not in required]
    if not required:
        required, preferred = preferred, []
    return JobAnalysis(
        target_role=(target_role.strip() or find_role(jd_text))[:100],
        required_skills=required,
        preferred_skills=preferred,
        experience_level=find_level(jd_text),
    )


def find_role(jd_text):
    named = re.search(r"(?:job title|role|position)\s*:\s*([^\n]+)", jd_text, re.IGNORECASE)
    first_line = next((line.strip() for line in jd_text.splitlines() if line.strip()), "")
    return named.group(1).strip() if named else first_line if len(first_line) < 65 else "This role"


def find_level(jd_text):
    years = re.search(r"\b(\d{1,2})\s*(?:\+|(?:–|-|to)\s*(\d{1,2}))?\s*years?\b", jd_text, re.IGNORECASE)
    if years:
        return f"{years[1]} to {years[2]} years" if years[2] else f"{years[1]}+ years"
    if re.search(r"\b(?:intern|internship|fresher|entry[- ]level|graduate)\b", jd_text, re.IGNORECASE):
        return "Entry level"
    if re.search(r"\b(?:senior|lead|staff|principal)\b", jd_text, re.IGNORECASE):
        return "Senior"
    return "Experience not stated"


def story_text(resume):
    """Everything except the skills list: what the person did."""
    lines = [resume.headline, resume.summary]
    for job in resume.experience:
        lines += [job.role, job.company, *job.bullets]
    for project in resume.projects:
        lines += [project.name, project.tech_stack, *project.bullets]
    for item in resume.education:
        lines += [item.degree, item.institution, item.details]
    return "\n".join(line for line in lines + resume.certifications if line)


def similarity(first, second):
    """How alike two texts are, from 0 to 1 (TF-IDF and cosine similarity).

    Count the words and word pairs in each text. Words found in only one text get more weight.
    Then compare the two lists of counts. 1 means the same mix of words.
    """
    counts = []
    for text in (first, second):
        words = [word for word in re.findall(r"[a-z][a-z+#]+", text.lower()) if word not in COMMON_WORDS]
        counts.append(Counter(words + [" ".join(pair) for pair in zip(words, words[1:])]))
    weight = {term: math.log(3 / (1 + sum(term in count for count in counts))) + 1 for term in counts[0] | counts[1]}
    one, two = ({term: number * weight[term] for term, number in count.items()} for count in counts)
    length = math.hypot(*one.values()) * math.hypot(*two.values())
    return sum(one[term] * two[term] for term in one.keys() & two.keys()) / length if length else 0


def compare_skills(resume, job):
    listed, shown = set(find_skills(", ".join(resume.skills))), set(find_skills(story_text(resume)))
    wanted = job.required_skills + job.preferred_skills
    missing = [skill for skill in wanted if skill not in listed | shown]
    return SkillGap(
        matching=[skill for skill in wanted if skill in listed & shown],
        partially_matching=[skill for skill in wanted if skill in listed ^ shown],
        missing=missing,
        learning_recommendations=[
            LearningTip(
                skill=skill,
                priority="High" if skill in job.required_skills else "Low",
                suggestion=TIPS.get(skill, f"Use {skill} in a small project of your own before you add it to your resume."),
            )
            for skill in missing
        ],
    )


def find_weak_bullets(resume):
    """Return bullets that could be clearer, with the reasons."""
    bullets = [(f"{job.id}-b{number}", " · ".join(filter(None, [job.role, job.company])), text)
               for job in resume.experience for number, text in enumerate(job.bullets)]
    bullets += [(f"{project.id}-b{number}", project.name, text)
                for project in resume.projects for number, text in enumerate(project.bullets)]
    weak = []
    for bullet_id, title, text in bullets:
        words = text.split()
        if not words:
            continue
        issues = []
        if WEAK_START.match(text):
            issues.append("Starts with a weak phrase. Say what you did yourself, for example Built, Wrote or Tested.")
        elif re.sub(r"\W", "", words[0]).lower() not in STRONG_VERBS:
            issues.append(f"Does not start with a clear action word (it starts with '{words[0]}').")
        if not re.search(r"\d", text):
            issues.append("No number. Add one only if you know the real figure.")
        if len(words) < 8:
            issues.append("Very short. Say what it does and which tools you used.")
        elif len(words) > 35:
            issues.append("Long. Shorten it so that a recruiter can read it quickly.")
        if VAGUE.search(text):
            issues.append(f"Uses a vague word ('{VAGUE.search(text).group()}'). Name the real thing instead.")
        if issues:
            severity = "high" if len(issues) >= 3 else "medium" if len(issues) == 2 else "low"
            weak.append(WeakBullet(id=bullet_id, parent_title=title, original=text, issues=issues, severity=severity))
    return weak


def review_sections(resume, gap, weak):
    reviews = []

    def add(section, points, feedback, advice):
        status = "strong" if points >= 78 else "moderate" if points >= 55 else "needs_work"
        reviews.append(SectionReview(section=section, score=points, status=status, feedback=feedback, recommendations=[advice]))

    words = len(resume.summary.split())
    if not words:
        add("Summary", 30, "No summary found.", "Add 1 or 2 sentences about you that suit this job.")
    elif 12 <= words <= 65:
        add("Summary", 88, f"{words} words, a good length.", "Mention the job title if it truly fits you.")
    else:
        add("Summary", 64, f"{words} words.", "Aim for 1 to 3 sentences.")

    total = len(gap.matching) + len(gap.partially_matching) + len(gap.missing)
    points = round(100 * (len(gap.matching) + 0.65 * len(gap.partially_matching)) / total)
    advice = "Your skills cover this job well."
    if gap.partially_matching:
        advice = f"Show {', '.join(gap.partially_matching[:4])} both in your skills list and in a job or project."
    elif gap.missing:
        advice = f"Missing: {', '.join(gap.missing[:4])}. Add only what you can really do."
    add("Skills", points, f"{len(gap.matching)} full and {len(gap.partially_matching)} partial matches out of {total}.", advice)

    weak_ids = {bullet.id for bullet in weak if bullet.severity != "low"}
    for title, entries in (("Experience", resume.experience), ("Projects", resume.projects)):
        ids = [f"{entry.id}-b{number}" for entry in entries for number, text in enumerate(entry.bullets) if text.strip()]
        if ids:
            unclear = len(weak_ids & set(ids))
            add(title, round(92 - 50 * unclear / len(ids)), f"{len(ids)} bullet points, {unclear} could be clearer.",
                "Start each bullet with what you did, then name the tools you used.")
        elif title == "Projects" or not resume.projects:  # a student with projects does not need a job yet
            add(title, 35, f"No {title.lower()} with bullet points found.", f"Add your {title.lower()} with 2 or 3 bullet points each.")

    if resume.education:
        add("Education", 88, "Education found.", "Keep the degree, college and years short.")
    else:
        add("Education", 40, "No education found.", "Add your degree or your current course.")
    return reviews


def analyze(resume, jd_text, target_role="", formatting_checks=()):
    """Score one resume against one job. Raises ValueError if the job text names no known skill."""
    job = analyze_job(jd_text, target_role)
    wanted = job.required_skills + job.preferred_skills
    if not wanted:
        raise ValueError("No known skills were found in this job description. Paste the full text.")
    everything = f"{', '.join(resume.skills)}\n{story_text(resume)}"
    checks = list(formatting_checks) or check_formatting(resume, len(everything.split()))
    gap = compare_skills(resume, job)
    weak = find_weak_bullets(resume)

    found = gap.matching + gap.partially_matching
    points = {"pass": 1, "warn": 0.6, "fail": 0}
    impact = {"high": 2, "medium": 1}
    parts = [
        resume.full_name and resume.email,
        resume.summary,
        len(resume.skills) >= 5,
        any(entry.bullets for entry in resume.experience + resume.projects),
        resume.education,
        len(resume.experience) + len(resume.projects) >= 2 or resume.certifications,
    ]
    required = job.required_skills
    scores = {
        # The same score as in the paper: job skills found / job skills asked for.
        "keyword_match": score(len(found), len(wanted)),
        # Only the required skills. A skill that is listed but never shown counts 0.65.
        "skills_relevance": round(100 * sum(1 if s in gap.matching else 0.65 if s in found else 0 for s in required) / len(required)),
        # Two good texts share only part of their words, so the result is stretched to use the whole scale.
        "text_similarity": round(100 * min(1, 1.65 * similarity(everything, jd_text))),
        "formatting_score": round(100 * sum(points[c.status] * impact[c.impact] for c in checks) / sum(impact[c.impact] for c in checks)),
        "section_completeness": round(100 * sum(bool(part) for part in parts) / len(parts)),
    }
    overall = round(sum(scores[name] * weight for name, weight in WEIGHTS.items()) / 100)

    advice = []
    if gap.missing:
        advice.append(f"Missing for this job: {', '.join(gap.missing[:5])}. Add only the ones you can really do.")
    if gap.partially_matching:
        advice.append(f"Show {', '.join(gap.partially_matching[:4])} both in your skills list and in a job or project.")
    unclear = [bullet for bullet in weak if bullet.severity != "low"]
    if unclear:
        advice.append(f"{len(unclear)} bullet points could be clearer. The AI Rewriter can suggest new wording.")
    if not resume.summary:
        advice.append("Add a summary of 1 or 2 sentences.")
    problems = [check.label for check in checks if check.status != "pass"]
    if problems:
        advice.append(f"Check the layout: {', '.join(problems)}.")

    level = "a strong match" if overall >= 80 else "a fair match" if overall >= 60 else "a weak match so far"
    return Analysis(
        scores=Scores(overall_compatibility=overall, **scores),
        jd_analysis=job,
        skill_gap=gap,
        matched_keywords=found,
        missing_keywords=gap.missing,
        formatting_checks=checks,
        section_evaluations=review_sections(resume, gap, weak),
        weak_bullets=weak,
        actionable_suggestions=advice or ["Nothing stands out. Read the job once more and compare the wording."],
        executive_summary=(
            f"By our formula this resume is {level} for {job.target_role}: {overall} out of 100. "
            f"It shows {len(found)} of the {len(wanted)} skills the job names. {len(gap.missing)} are missing, "
            f"and {len(unclear)} bullet points could be clearer."
        ),
    )
