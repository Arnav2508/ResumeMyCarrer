"""Before step 4: turn everything we know into numbered facts, with personal details hidden.

R1, R2... are lines of the resume, G1, G2... are GitHub projects, E1, E2... are extra skills.
The AI may only use these facts and must say which one each sentence came from.
"""
import re

from matcher import find_skills

MAX_PROJECTS = 4
MAX_PROJECT_CHARS = 1500

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
LINK = re.compile(r"(?:https?://|www\.)\S+|\b(?:linkedin|github)\.com/\S+", re.IGNORECASE)
PHONE = re.compile(r"(?<![\w.])\+?\(?\d[\d ().-]{7,}\d(?!\w)")
MIRROR = re.compile(r"\bmirror of\s+https?://\S+", re.IGNORECASE)  # says where a copy lives, not what it does
YEARS = re.compile(r"(?:19|20)\d\d\s*-\s*(?:19|20)\d\d")
SECTION_TITLE = re.compile(
    r"(?:[\w&]+ )?(?:education|experience|projects?|skills|summary|objective|profile|about me|achievements|activities|awards|internships?|languages|interests|certificat\w+):?",
    re.IGNORECASE,
)


def hide_phone(match):
    """Hide 10 to 13 digit numbers, but keep year ranges such as 2023-2027."""
    text = match.group()
    digits = len(re.sub(r"\D", "", text))
    return "" if 10 <= digits <= 13 and not YEARS.search(text) else text


def hide_personal(text, name):
    """Remove the name, email, phone and links, so they are never sent to the AI."""
    text = LINK.sub("", EMAIL.sub("", text))
    text = PHONE.sub(hide_phone, text)
    if name.split():
        full_name = r"\s+".join(re.escape(word) for word in name.split())
        text = re.sub(rf"(?<!\w){full_name}(?!\w)", "the candidate", text, flags=re.IGNORECASE)
    return text


def split_contact(resume_text, name):
    """Return (contact line, other lines). The top of a resume holds the name and contact details."""
    lines = [re.sub(r"\s+", " ", line).strip(" \t•●▪◦*–-|") for line in resume_text.splitlines()]
    lines = [line for line in lines if line]
    name_words = set(name.lower().split())
    contact, others = [], []
    is_top = True
    for number, line in enumerate(lines):
        # A link below the first section title belongs to a project, not to the contact details.
        is_top = is_top and number < 8 and not SECTION_TITLE.fullmatch(line)
        if is_top and number < 2 and len(line.split()) <= 5 and name_words & set(line.lower().split()):
            continue  # the name itself
        if is_top and len(line) <= 200 and hide_personal(line, "") != line:
            without_name = re.sub(re.escape(name), "", line, flags=re.IGNORECASE) if name else line
            contact.append(without_name.strip(" ,|•-"))
        elif not others or others[-1] != line:  # merged table cells repeat the same text
            others.append(line)
    return " | ".join(contact), others


def build_facts(resume_lines, extra_text, projects, jd_skills, rejected, name):
    """Return the list of facts. `rejected` holds skills that the user said are not true."""
    facts = []

    def add(letter, original, skills, project=None):
        number = sum(fact["id"].startswith(letter) for fact in facts) + 1
        text = hide_personal(original, name).strip()
        if text:
            facts.append({
                "id": f"{letter}{number}",
                "text": text,          # what the AI sees
                "original": original,  # what we fall back to
                "skills": set(skills),
                "project": project["name"] if project else "",
                "url": project["url"] if project else "",
            })

    for line in resume_lines:
        add("R", line, find_skills(line))

    for project in best_projects(projects, set(jd_skills) - set(rejected)):
        skills = set(find_skills(" \n ".join(project["texts"].values()))) - set(rejected)
        add("G", describe(project), skills, project)

    for item in re.split(r"[,;\n]", extra_text):
        skills = find_skills(item)
        if item.strip() and not set(skills) & set(rejected):
            add("E", item.strip(), skills)
    return facts


def best_projects(projects, wanted):
    """The few projects that show the most skills this job asks for."""
    def count(project):
        return len(wanted & set(find_skills(" \n ".join(project["texts"].values()))))

    useful = [project for project in projects if count(project)]
    return sorted(useful, key=count, reverse=True)[:MAX_PROJECTS]


def describe(project):
    parts = [f"GitHub project: {project['name']}."]
    texts = {place: MIRROR.sub("", text).strip() for place, text in project["texts"].items()}
    parts += [f"{place}: {text}." for place, text in texts.items() if text]
    return re.sub(r"\s+", " ", " ".join(parts))[:MAX_PROJECT_CHARS]
