"""Split the plain text of a resume into parts (name, jobs, projects...) and check its layout. No AI."""
import re
import uuid
from io import BytesIO

from docx import Document
from pypdf import PdfReader

from facts import EMAIL, PHONE, hide_phone
from reader import read_resume
from schemas import Education, Experience, FormattingCheck, ParsedFile, Project, StructuredResume

# Section titles, and the part of the resume each one belongs to.
SECTIONS = {
    "summary": r"(?:professional |career )?(?:summary|profile|objective)|about(?: me)?",
    "skills": r"(?:technical |key |core )?(?:skills|competencies)|technologies|tech stack|tools(?: ?(?:&|and) ?technologies)?|skills ?(?:&|and) ?\w+",
    "experience": r"(?:work |professional |relevant )?experience|employment(?: history)?|work history|internships?",
    "projects": r"(?:academic |personal |key |selected |major )?projects?",
    "education": r"education(?:al)?(?: (?:background|qualifications?))?|academic background|qualifications?",
    "certifications": r"(?:licen[sc]es ?(?:&|and) ?)?certificat(?:e|es|ion|ions)(?: ?(?:&|and) ?\w+)?|courses",
    "other": r"(?:key )?achievements?(?: ?(?:&|and) ?\w+)?|awards?(?: ?(?:&|and) ?\w+)?|(?:extra-?curricular |co-?curricular )?activities|positions? of responsibility|languages|interests|hobbies|volunteering|publications",
    "unused": r"declaration|references",
}
SECTIONS = {name: re.compile(rf"(?:{words})", re.IGNORECASE) for name, words in SECTIONS.items()}

MONTH = r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+"
DATES = re.compile(
    rf"\(?(?:{MONTH})?(?:19|20)\d\d\s*(?:–|—|-|to)\s*(?:present|current|now|(?:{MONTH})?(?:19|20)\d\d)\)?|\(?{MONTH}(?:19|20)\d\d\)?",
    re.IGNORECASE,
)
YEAR = re.compile(r"\(?\b(?:19|20)\d\d\)?$")
BULLET = re.compile(r"^(?:[•‣◦⁃∙●▪■▸·*]|[-–—](?=\s))\s*")
DEGREE = re.compile(r"\b(?:b\.?\s?tech|b\.?sc|b\.?e|b\.?c\.?a|b\.?com|m\.?tech|m\.?sc|m\.?c\.?a|mba|bachelor\S*|master\S*|ph\.?d|diploma|hsc|ssc|class (?:x|xii|10|12)|1[02]th)\b", re.IGNORECASE)
GRADE = re.compile(r"(?:cgpa|gpa|percentage|score|grade)\b|\d+(?:\.\d+)?\s*%", re.IGNORECASE)
NAMED = re.compile(r"[^:]{2,60}: \S+ \S+ \S+")  # "Library Manager: a program that..."
SEPARATOR = re.compile(r"\s*[|—]\s*|\s+–\s+|\s+-\s+|\s+at\s+")


def parse_file(filename, data):
    """Read an uploaded PDF or Word file. Raises ValueError with a message for the user."""
    text = read_resume(filename, data)
    resume = parse_text(text)
    pages, images, tables = look_at_layout(filename, data, text)
    warnings = []
    if not (resume.experience or resume.projects):
        warnings.append("No jobs or projects were recognised. Check the Resume Builder tab and add them there if needed.")
    return ParsedFile(
        filename=filename,
        file_size_bytes=len(data),
        page_count=pages,
        word_count=len(text.split()),
        structured_resume=resume,
        formatting_checks=check_formatting(resume, len(text.split()), pages, images, tables),
        warnings=warnings,
    )


def parse_text(text):
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
    lines = [line for line in lines if line and not re.fullmatch(r"resume|curriculum vitae|cv", line, re.IGNORECASE)]
    # Merged table cells in Word files repeat the same text.
    lines = [line for number, line in enumerate(lines) if number == 0 or line != lines[number - 1]]

    parts = {name: [] for name in ["top", *SECTIONS]}
    current, title = "top", ""
    for line in lines:
        heading = line.rstrip(" :-_")
        found = next((name for name, pattern in SECTIONS.items() if pattern.fullmatch(heading)), None)
        if found:
            current, title = found, heading.title()
        elif current == "other" and re.match("language|interest|hobb", title, re.IGNORECASE):
            parts["other"].append(f"{title}: {strip_bullet(line)}")  # "Hindi" alone would not make sense
        else:
            parts[current].append(line)

    top = parts["top"]
    phones = [match.group() for match in PHONE.finditer(text) if not hide_phone(match)]
    second = top[1] if len(top) > 1 else ""
    has_contact = EMAIL.search(second) or PHONE.search(second) or re.search(r"\.com|\.in\b|https?:", second)
    return StructuredResume(
        full_name=re.split(r"\s*[|•,]\s*", top[0])[0][:100] if top else "",
        headline="" if has_contact else second[:200],
        email=first(EMAIL, text),
        phone=phones[0].strip() if phones else "",
        linkedin=first(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[\w%/-]+", text),
        github=first(r"(?:https?://)?(?:www\.)?github\.com/[\w-]+(?![\w/-])", text),
        summary=" ".join(parts["summary"])[:5000],
        skills=parse_skills(parts["skills"]),
        experience=[
            Experience(id=new_id("exp"), role=entry["title"], company=entry["second"], location=entry["third"],
                       dates=entry["dates"], bullets=entry["bullets"])
            for entry in parse_entries(parts["experience"])
        ],
        projects=[
            Project(id=new_id("proj"), name=entry["title"], tech_stack=", ".join(filter(None, [entry["second"], entry["third"]])),
                    dates=entry["dates"], bullets=entry["bullets"])
            for entry in parse_entries(parts["projects"])
        ],
        education=parse_education(parts["education"]),
        certifications=[strip_bullet(line)[:5000] for line in parts["certifications"] + parts["other"]][:100],
    )


def first(pattern, text):
    match = re.search(pattern, text)
    return match.group() if match else ""


def new_id(kind):
    return f"{kind}-{uuid.uuid4().hex[:6]}"


def strip_bullet(line):
    return BULLET.sub("", line).strip()


def parse_skills(lines):
    skills = []
    for line in lines:
        line = re.sub(r"^[A-Za-z &/]+:\s*", "", strip_bullet(line))  # drop labels such as "Languages:"
        for item in re.split(r"[,;|•●▪]+", line):
            item = item.strip(" .")
            if item and len(item) <= 60 and item.lower() not in [skill.lower() for skill in skills]:
                skills.append(item)
    return skills[:300]


def join_wrapped(lines):
    """A long bullet is several lines in a PDF. Put it back together."""
    joined = []
    full_width = 0.85 * max(map(len, lines), default=0)
    for number, line in enumerate(lines):
        before, last = (joined[-1], lines[number - 1]) if joined else ("", "")
        is_new = BULLET.match(line) or DATES.search(line) or "|" in line
        goes_on = line[0].islower() and (BULLET.match(before) or len(last) > 60)
        # The line above was full and its sentence had not ended.
        goes_on = goes_on or BULLET.match(before) and len(last) > max(60, full_width) and last[-1] not in ".!?" and not SEPARATOR.search(line)
        if before and not strip_bullet(before) or goes_on and not is_new:
            joined[-1] = f"{before} {line}"
        else:
            joined.append(line)
    return joined


def parse_entries(lines):
    """Turn the lines of a section into entries: a title line, then its bullets."""
    entries = []
    for line in join_wrapped(lines):
        entry = entries[-1] if entries else None
        text = strip_bullet(line)
        found = DATES.search(line) or YEAR.search(line)
        is_title = not BULLET.match(line) and len(line) < 140 and (
            found or not entry or NAMED.match(line) or line[-1] not in ".;" and (entry["bullets"] or SEPARATOR.search(line)) and len(line) < 100
        )
        if not is_title:
            if entry and not entry["bullets"] and not BULLET.match(line) and len(line) < 60 and line[-1] != ".":
                entry["third" if entry["second"] else "second"] = text  # the place or the tools, below the title
            elif entry:
                entry["bullets"].append(text)
            elif text:
                entries.append({"title": "", "second": "", "third": "", "dates": "", "bullets": [text]})
            continue

        dates = found.group().strip("() ") if found else ""
        rest = line.replace(found.group(), "") if found else line
        names = [part.strip(" ,|–—-") for part in SEPARATOR.split(rest)]
        if NAMED.match(names[0]) and not any(names[1:]):
            title, description = names[0].split(": ", 1)
            entries.append({"title": title, "second": "", "third": "", "dates": dates, "bullets": [description]})
            continue
        names = [name for name in names if name] + ["", "", ""]
        # The company and dates often stand on a second line, below the role.
        if entry and not entry["bullets"] and not entry["dates"] and not entry["second"] and entry["title"]:
            entry.update(second=names[0], third=names[1], dates=dates)
        else:
            entries.append({"title": names[0], "second": names[1], "third": ", ".join(filter(None, names[2:])), "dates": dates, "bullets": []})
    return [
        {key: value[:50] if key == "bullets" else value[:500] for key, value in entry.items()} for entry in entries
    ][:50]


def parse_education(lines):
    items = []
    for line in lines:
        line = strip_bullet(line)
        found = DATES.search(line) or YEAR.search(line)
        dates = found.group().strip("() ") if found else ""
        rest = line.replace(found.group(), " ") if found else line
        names = [name.strip(" ,") for name in re.split(r"[|—]|\s–\s|\s-\s", rest) if name.strip(" ,–-()")]
        grades = [name for name in names if GRADE.match(name)]
        names = [name for name in names if name not in grades]
        last = items[-1] if items else None
        if names and DEGREE.search(line):
            degree, school = ([*names, ""] if len(names) > 1 else [*names[0].split(", ", 1), ""])[:2]
            if last and not DEGREE.search(last.degree) and not last.institution:  # the college stood above the degree
                last.institution, last.degree, last.dates = last.degree, ", ".join(filter(None, [degree, school])), last.dates or dates
            else:
                items.append(Education(id=new_id("edu"), degree=degree[:500], institution=school[:500], dates=dates))
        elif not last:
            items.append(Education(id=new_id("edu"), degree=", ".join(names)[:500], dates=dates))
        else:
            last.dates = last.dates or dates
            if names and not last.institution:
                last.institution = ", ".join(names)[:500]
            else:
                grades = names + grades
        if grades:
            items[-1].details = " | ".join(filter(None, [items[-1].details, *grades]))[:5000]
    return items[:20]


def look_at_layout(filename, data, text):
    """Return (pages, has images, has tables). A PDF does not say whether it has tables: None."""
    if filename.lower().endswith(".pdf"):
        pages = PdfReader(BytesIO(data)).pages
        try:
            images = any(len(page.images) for page in pages)
        except Exception:  # an unusual image format; the text was already read
            images = True
        return len(pages), images, None
    document = Document(BytesIO(data))
    # A Word file does not store its page count, so estimate it.
    return max(1, round(len(text.split()) / 450)), bool(document.inline_shapes), bool(document.tables)


def check_formatting(resume, words, pages=1, images=False, tables=False):
    """Simple layout checks. Screening software reads plain, one-column text most reliably."""
    checks = []

    def add(name, label, status, detail, impact="medium"):
        checks.append(FormattingCheck(id=name, label=label, status=status, detail=detail, impact=impact))

    if words >= 180:
        add("text", "Readable text", "pass", f"The text can be read ({words} words).", "high")
    elif words >= 80:
        add("text", "Readable text", "warn", f"The resume is short ({words} words). Add detail about your projects or work.", "high")
    else:
        add("text", "Readable text", "fail", f"Very little text was found ({words} words).", "high")

    contact = [name for name, value in [("an email address", resume.email), ("a phone number", resume.phone)] if not value]
    add("contact", "Contact details", ["pass", "warn", "fail"][len(contact)],
        f"Not found: {' and '.join(contact)}." if contact else "Email and phone number found.", "high")

    add("length", "Page length", "pass" if pages <= 2 else "warn",
        f"About {pages} page{'s' if pages > 1 else ''}." + (" Aim for 1 or 2." if pages > 2 else ""))
    add("images", "Images", "warn" if images else "pass",
        "Images found. Screening software cannot read text inside an image." if images else "No images that could hide text.")
    if tables is not None:
        add("tables", "Tables", "warn" if tables else "pass",
            "Tables found. Some screening software mixes up the order of table cells." if tables else "No tables found.")

    names = {"Summary": resume.summary, "Skills": resume.skills, "Experience or Projects": resume.experience or resume.projects,
             "Education": resume.education}
    absent = [name for name, value in names.items() if not value]
    add("sections", "Standard sections", "pass" if len(absent) <= 1 else "warn",
        f"Not found: {', '.join(absent)}." if absent else "Summary, Skills, Experience or Projects, and Education found.", "high")
    return checks
