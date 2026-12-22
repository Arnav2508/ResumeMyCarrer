"""Step 5: check every sentence the AI wrote against the facts it cites. No AI is used here."""
import re

from matcher import PATTERNS, find_skills
from rewriter import SECTIONS

WORD = re.compile(r"[^\W_]+[+#]*")
NUMBER = re.compile(r"(?<![\w.])[$₹€£]?\d[\w,.]*%?\+?")

# Big claims. If the AI uses a word from a group, the source must use a word from the same group.
CLAIMS = {
    "leadership": r"led|lead|leads|leading|leader|headed|manag\w*|supervis\w*|oversaw|mentor\w*|coordinat\w*|organi[sz]ed",
    "improvement": r"improv\w*|increas\w*|boost\w*|enhanc\w*|reduc\w*|decreas\w*|optimi[sz]\w*|faster|accelerat\w*|streamlin\w*",
    "award": r"award\w*|won|winner|winning|prize|ranked|topper",
    "expertise": r"expert\w*|advanced|senior|proficien\w*|extensive|seasoned|mastery|speciali[sz]\w*|specialist|strong|proven",
    "scale": r"dozens?|hundreds?|thousands?|millions?|doubl\w+|tripl\w+|large-scale|enterprise|high-traffic|scalable",
    "certificate": r"certif\w*|licen[sc]ed",
    "work": r"clients?|customers?|compan(?:y|ies)|intern|interns|internships?|employ\w*|professional\w*|freelanc\w*",
    "release": r"deploy\w*|launch\w*|shipped|released|publish\w*|patent\w*|production",
}
CLAIMS = {name: re.compile(rf"\b(?:{words})\b", re.IGNORECASE) for name, words in CLAIMS.items()}


def words_of(text):
    """Lower-case words without a plural s, so 'APIs' equals 'API'."""
    return {word.lower().rstrip("s") for word in WORD.findall(text)}


def numbers_of(text):
    return {match.replace(",", "").rstrip(".").lower() for match in NUMBER.findall(text)}


def tidy(text):
    """Fix two slips the AI often makes: "my" copied from a project page, and "Built a site built with"."""
    text = re.sub(r"\b(?:my|our)\b", "the", text.strip())
    return re.sub(r"^(Built|Created|Wrote)\b(.*?) (?:built|created|written) (with|using|in)\b", r"\1\2 \3", text)


def find_problem(text, sources):
    """Return why the text is not supported by its sources, or '' if it is fine."""
    if not sources:
        return "no source given"
    source_text = "\n".join(fact["text"] for fact in sources)
    known_skills = set().union(*(fact["skills"] for fact in sources))

    # 1. Skills
    extra = [skill for skill in find_skills(text) if skill not in known_skills]
    if extra:
        return f"no source for {', '.join(extra)}"

    # 2. Numbers
    extra = sorted(numbers_of(text) - numbers_of(source_text))
    if extra:
        return f"no source for the number {', '.join(extra)}"

    # 3. Names: a capital letter in the middle of a sentence, such as a company or college.
    plain = text
    for skill in known_skills:  # a proven skill may be written differently: JS and JavaScript
        plain = PATTERNS[skill].sub(lambda match: "x" * len(match.group()), plain)
    source_words = words_of(source_text)
    extra = []
    for match in WORD.finditer(plain):
        word = match.group()
        starts_sentence = not plain[:match.start()].strip() or re.search(r"[.!?]\s+$", plain[:match.start()])
        is_name = word[1:] != word[1:].lower() or (word[0].isupper() and not starts_sentence)
        if is_name and word.lower().rstrip("s") not in source_words:
            extra.append(word)
    if extra:
        return f"no source for {', '.join(extra)}"

    # 4. Big claims
    for name, pattern in CLAIMS.items():
        if pattern.search(text) and not pattern.search(source_text):
            return f"claims {name} ('{pattern.search(text).group()}') that the source does not mention"
    return ""


def mostly_in(line, text):
    """Is at least half of this line also in the text?"""
    words = words_of(line)
    return len(words & words_of(text)) >= len(words) / 2


def is_copied(text, sources):
    """Headings and dates must be copied, so every word has to be in the source."""
    return words_of(text) <= words_of("\n".join(fact["original"] for fact in sources))


def same_project(project_fact, resume_facts):
    """Is this GitHub project also described in these resume lines? Compare 'chat-app' with 'Chat App'."""
    def squeeze(text):
        return re.sub(r"[\W_]", "", text).lower()

    return squeeze(project_fact["project"]) in squeeze(" ".join(fact["original"] for fact in resume_facts))


def check_resume(draft, facts, wanted_skills):
    """Return (checked resume, list of changes we made)."""
    by_id = {fact["id"]: fact for fact in facts}
    changes = []

    summary = tidy(draft["summary"]["text"])
    problem = find_problem(summary, facts) if summary else ""  # it describes the person, so any fact counts
    if problem:
        changes.append({"text": summary, "reason": problem, "kept": ""})
        summary = ""

    sections = {}
    for section in draft["sections"]:
        title = section["title"] if section["title"] in SECTIONS else SECTIONS[-1]
        for entry in section["entries"]:
            checked = check_entry(entry, by_id, changes)
            if checked:
                sections.setdefault(title, []).append(checked)

    return {
        "summary": summary,
        "skills": check_skills(draft["skills"], by_id, facts, wanted_skills),
        "sections": [{"title": title, "entries": sections[title]} for title in SECTIONS if title in sections],
    }, changes


def check_entry(entry, by_id, changes):
    ids = entry["sources"] + [source for bullet in entry["bullets"] for source in bullet["sources"]]
    sources = [by_id[source] for source in dict.fromkeys(ids) if source in by_id]
    # Do not let the AI mix a GitHub project into a different project from the resume.
    resume_facts = [fact for fact in sources if not fact["project"]]
    projects = [fact for fact in sources if fact["project"]]
    if resume_facts:
        projects = [fact for fact in projects if same_project(fact, resume_facts)]
    allowed = {fact["id"]: fact for fact in resume_facts + projects[:1]}
    if not allowed:
        changes.append({"text": entry["heading"], "reason": "no source given", "kept": ""})
        return None

    heading, detail = entry["heading"].strip(), entry["detail"].strip()
    if not heading or not is_copied(heading, allowed.values()):
        first = next(iter(allowed.values()))
        original = first["project"] or first["original"]
        changes.append({"text": heading, "reason": "the heading was not copied from a source", "kept": original})
        heading = original
    if detail and not is_copied(detail, allowed.values()):
        changes.append({"text": detail, "reason": "not copied from a source", "kept": ""})
        detail = ""

    checked = []
    for bullet in entry["bullets"]:
        cited = [allowed[source] for source in dict.fromkeys(bullet["sources"]) if source in allowed][:3]
        text = tidy(bullet["text"])
        checked.append((text, cited, find_problem(text, cited)))
    good_text = " ".join([heading, detail, *(text for text, _, problem in checked if not problem)])

    bullets = []
    for text, cited, problem in checked:
        if problem:
            # Nothing real is lost: go back to the person's own words, unless a good bullet already says them.
            own_lines = [fact["original"] for fact in cited if fact["id"].startswith("R")]
            original = " ".join(line for line in own_lines if not mostly_in(line, good_text))
            changes.append({"text": text, "reason": problem, "kept": original})
            text = original
        if text and text not in [old["text"] for old in bullets]:
            bullets.append({"text": text, "sources": [fact["id"] for fact in cited]})

    url = projects[0]["url"] if projects else ""
    return {"heading": heading, "detail": detail, "url": url, "bullets": bullets}


def check_skills(drafted, by_id, facts, wanted_skills):
    """Job skills first, then the other known skills in the resume, then tools that only the AI noticed."""
    in_resume = set().union(*(fact["skills"] for fact in facts if fact["id"].startswith("R")))
    skills = list(wanted_skills) + [skill for skill in PATTERNS if skill in in_resume and skill not in wanted_skills]
    for item in drafted:
        text = item["text"].strip()
        sources = [by_id[source] for source in item["sources"] if source in by_id]
        is_new = text and not find_skills(text) and text.lower() not in [skill.lower() for skill in skills]
        if is_new and sources and is_copied(text, sources):
            skills.append(text)
    return skills


def to_text(resume):
    """The resume as plain text, used to score it with the same matcher as step 3."""
    lines = [resume["summary"], ", ".join(resume["skills"])]
    for section in resume["sections"]:
        lines.append(section["title"])
        for entry in section["entries"]:
            lines += [entry["heading"], entry["detail"], *(bullet["text"] for bullet in entry["bullets"])]
    return "\n".join(line for line in lines if line)


def find_left_out(facts, resume):
    """Resume lines that mostly disappeared, so that the user can decide whether they matter."""
    text = to_text(resume)
    lines = [fact["original"] for fact in facts if fact["id"].startswith("R")]
    return [line for line in lines if len(words_of(line)) > 2 and not mostly_in(line, text)]
