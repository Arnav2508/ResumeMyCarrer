"""PDF files for the tool page: the resume in three designs, and the analysis report."""
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Table, TableStyle

from exporter import load_fonts
from reader import clean

INK, GREY, GOLD = "#2B2721", "#5F584D", "#8A6116"


def choose_fonts(template, text):
    """Raises ValueError if the font cannot show every letter, instead of printing black boxes."""
    if template != "executive":
        return load_fonts(text)
    try:
        text.encode("cp1252")
    except UnicodeEncodeError:
        raise ValueError("The Executive font cannot show some letters in this resume. Choose another design or the Word file.")
    return "Times-Roman", "Times-Bold"


def make_styles(normal, bold, color):
    base = ParagraphStyle("text", fontName=normal, fontSize=9.8, leading=13.2, textColor=HexColor(INK))
    return {
        "text": base,
        "name": ParagraphStyle("name", base, fontName=bold, fontSize=20, leading=25, textColor=HexColor(color)),
        "grey": ParagraphStyle("grey", base, fontSize=9.2, leading=12.5, textColor=HexColor(GREY)),
        "date": ParagraphStyle("date", base, fontSize=9.2, leading=12.5, textColor=HexColor(GREY), alignment=2),
        "section": ParagraphStyle("section", base, fontName=bold, fontSize=10.6, leading=14, textColor=HexColor(color),
                                  spaceBefore=9, spaceAfter=3, keepWithNext=1),
        "heading": ParagraphStyle("heading", base, fontName=bold),
        "bullet": ParagraphStyle("bullet", base, leftIndent=12, bulletIndent=2, bulletFontName=normal, spaceAfter=1.5),
    }


def make_pdf(story, title, margin=44):
    file = BytesIO()
    SimpleDocTemplate(file, pagesize=A4, title=title, leftMargin=margin, rightMargin=margin, topMargin=40, bottomMargin=40).build(story)
    return file.getvalue()


def text_of(value):
    """All text inside nested lists and dictionaries, to check the font."""
    if isinstance(value, dict):
        value = list(value.values())
    return " ".join(map(text_of, value)) if isinstance(value, list) else str(value)


def resume_pdf(resume, template="modern", accent=GOLD):
    data = resume.model_dump(exclude={"id"})
    normal, bold = choose_fonts(template, clean(text_of(data)))
    color = accent if template == "modern" else INK
    styles = make_styles(normal, bold, color)
    story = []

    def add(style, text, **options):
        if text.strip():
            story.append(Paragraph(escape(clean(text).strip()), styles[style], **options))

    def add_entry(title, dates, below, bullets):
        """A title with the dates on the right, then the bullet points."""
        row = [Paragraph(escape(clean(title)), styles["heading"]), Paragraph(escape(clean(dates)), styles["date"])]
        table = Table([row], colWidths=["74%", "26%"])
        table.setStyle(TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 1), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        table.keepWithNext = 1
        story.append(table)
        add("grey", below)
        for bullet in bullets:
            add("bullet", bullet, bulletText="•")

    add("name", resume.full_name or "Your Name")
    add("grey", resume.headline)
    add("grey", " | ".join(filter(None, [resume.email, resume.phone, resume.location, resume.linkedin, resume.github])))
    story.append(HRFlowable(width="100%", thickness=1.2 if template == "modern" else 0.7, color=HexColor(color), spaceBefore=5, spaceAfter=3))

    if resume.summary.strip():
        add("section", "SUMMARY")
        add("text", resume.summary)
    if resume.skills:
        add("section", "SKILLS")
        add("text", ", ".join(resume.skills))
    if resume.experience:
        add("section", "EXPERIENCE")
        for job in resume.experience:
            add_entry(" | ".join(filter(None, [job.role, job.company])), job.dates, job.location, job.bullets)
    if resume.projects:
        add("section", "PROJECTS")
        for project in resume.projects:
            add_entry(project.name, project.dates, " | ".join(filter(None, [project.tech_stack, project.url])), project.bullets)
    if resume.education:
        add("section", "EDUCATION")
        for item in resume.education:
            add_entry(", ".join(filter(None, [item.degree, item.institution])), item.dates, item.details, [])
    if any(line.strip() for line in resume.certifications):
        add("section", "CERTIFICATES AND ADDITIONAL INFORMATION")
        for line in resume.certifications:
            add("bullet", line, bulletText="•")
    return make_pdf(story, f"{resume.full_name} - Resume")


def report_pdf(candidate_name, analysis):
    text = clean(text_of([candidate_name, analysis.model_dump()]))
    normal, bold = load_fonts(text)
    styles = make_styles(normal, bold, GOLD)
    scores, gap = analysis.scores, analysis.skill_gap
    story = []

    def add(style, text, **options):
        story.append(Paragraph(escape(clean(text)), styles[style], **options))

    add("name", "Resume Report")
    add("grey", f"{candidate_name or 'Candidate'} | {analysis.jd_analysis.target_role} | ResumeYourCareer")
    story.append(HRFlowable(width="100%", thickness=1.2, color=HexColor(GOLD), spaceBefore=5, spaceAfter=3))
    add("section", "SUMMARY")
    add("text", analysis.executive_summary)

    add("section", "SCORES OUT OF 100")
    rows = [
        ["Overall", scores.overall_compatibility, "Keyword match", scores.keyword_match],
        ["Required skills", scores.skills_relevance, "Text similarity", scores.text_similarity],
        ["Layout", scores.formatting_score, "Sections complete", scores.section_completeness],
    ]
    table = Table([[str(cell) for cell in row] for row in rows], colWidths=["32%", "18%", "32%", "18%"])
    table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), normal), ("FONTSIZE", (0, 0), (-1, -1), 9.5), ("TEXTCOLOR", (0, 0), (-1, -1), HexColor(INK)),
        ("FONTNAME", (1, 0), (1, -1), bold), ("FONTNAME", (3, 0), (3, -1), bold),
        ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#CFC6B5")), ("BACKGROUND", (0, 0), (-1, -1), HexColor("#FAF6EE")),
    ]))
    story.append(table)

    add("section", "SKILLS")
    for label, skills in [("Shown and listed", gap.matching), ("Shown or listed once", gap.partially_matching), ("Missing", gap.missing)]:
        add("text", f"{label}: {', '.join(skills) or 'none'}")
    add("section", "WHAT TO DO NEXT")
    for tip in analysis.actionable_suggestions:
        add("bullet", tip, bulletText="•")
    unclear = [bullet for bullet in analysis.weak_bullets if bullet.severity != "low"]
    if unclear:
        add("section", "BULLET POINTS THAT COULD BE CLEARER")
        for bullet in unclear:
            add("bullet", f"{bullet.parent_title}: {bullet.original}", bulletText="•")
    add("section", "ABOUT THESE SCORES")
    add("grey", "These are our own estimates from fixed rules. Companies do not publish how their screening software scores resumes.")
    return make_pdf(story, "Resume Report")
