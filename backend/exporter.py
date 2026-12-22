"""Step 5, last part: save the checked resume as a one-column Word or PDF file.

One column, plain headings and real text, because screening software reads that most reliably.
"""
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from docx import Document
from docx.shared import Pt, RGBColor
from docx.oxml.ns import qn
from pydantic import BaseModel, Field
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate

from reader import clean

# Normal and bold font files on Windows, Linux and Mac. The first pair that exists is used.
FONTS = [
    ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
]


class Bullet(BaseModel):
    text: str = Field(max_length=5000)


class Entry(BaseModel):
    heading: str = Field(max_length=5000)
    detail: str = Field("", max_length=5000)
    url: str = Field("", max_length=500)
    bullets: list[Bullet] = Field([], max_length=100)


class Section(BaseModel):
    title: str = Field(max_length=100)
    entries: list[Entry] = Field([], max_length=100)


class Resume(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    contact: str = Field("", max_length=1000)
    summary: str = Field("", max_length=5000)
    skills: list[str] = Field([], max_length=300)
    sections: list[Section] = Field([], max_length=20)


def layout(resume):
    """List the resume as (style, text) pairs. Word and PDF both use this one list."""
    lines = [("name", resume.name), ("contact", resume.contact)]
    if resume.summary:
        lines += [("section", "Summary"), ("text", resume.summary)]
    if resume.skills:
        lines += [("section", "Skills"), ("text", ", ".join(resume.skills))]
    for section in resume.sections:
        lines.append(("section", section.title))
        for entry in section.entries:
            lines.append(("heading", entry.heading))
            lines.append(("text", " | ".join(part for part in [entry.detail, entry.url] if part)))
            lines += [("bullet", bullet.text) for bullet in entry.bullets]
    return [(style, clean(text).strip()) for style, text in lines if text.strip()]


def to_docx(resume):
    document = Document()
    for section in document.sections:
        section.page_width, section.page_height = Pt(595), Pt(842)  # A4
        section.left_margin = section.right_margin = section.top_margin = section.bottom_margin = Pt(54)
    for name, size, before, after in [
        ("Normal", 11, 0, 3), ("Title", 20, 0, 2), ("Heading 1", 13, 10, 3), ("Heading 2", 11, 5, 1), ("List Bullet", 11, 0, 2),
    ]:
        style = document.styles[name]
        style.font.name, style.font.size, style.font.color.rgb = "Arial", Pt(size), RGBColor(0, 0, 0)
        fonts = style.element.get_or_add_rPr().find(qn("w:rFonts"))
        for key in [key for key in fonts.attrib if "heme" in key]:  # theme fonts would replace Arial
            del fonts.attrib[key]
        style.paragraph_format.space_before, style.paragraph_format.space_after = Pt(before), Pt(after)
        style.paragraph_format.line_spacing = 1.0
    word_style = {"name": "Title", "contact": "Normal", "section": "Heading 1", "heading": "Heading 2",
                  "text": "Normal", "bullet": "List Bullet"}
    for style, text in layout(resume):
        document.add_paragraph(text, style=word_style[style])
    document.core_properties.title = f"{clean(resume.name)} - Resume"
    document.core_properties.author = clean(resume.name)
    file = BytesIO()
    document.save(file)
    return file.getvalue()


def to_pdf(resume):
    lines = layout(resume)
    normal, bold = load_fonts("".join(text for _, text in lines))
    base = ParagraphStyle("text", fontName=normal, fontSize=10.5, leading=14, spaceAfter=3)
    styles = {
        "text": base,
        "contact": base,
        "name": ParagraphStyle("name", base, fontName=bold, fontSize=20, leading=25),
        "section": ParagraphStyle("section", base, fontName=bold, fontSize=13, leading=17, spaceBefore=9, keepWithNext=1),
        "heading": ParagraphStyle("heading", base, fontName=bold, spaceBefore=4, spaceAfter=1, keepWithNext=1),
        "bullet": ParagraphStyle("bullet", base, leftIndent=14, bulletIndent=3, bulletFontName=normal),
    }
    story = [
        Paragraph(escape(text), styles[style], bulletText="•" if style == "bullet" else None) for style, text in lines
    ]
    file = BytesIO()
    title = f"{resume.name} - Resume"
    SimpleDocTemplate(file, pagesize=A4, title=title, author=resume.name,
                      leftMargin=54, rightMargin=54, topMargin=50, bottomMargin=50).build(story)
    return file.getvalue()


def load_fonts(text):
    """Return the names of a normal and a bold font that can show every character of the text."""
    for normal, bold in FONTS:
        if Path(normal).exists() and Path(bold).exists():
            fonts = [TTFont("Resume", normal), TTFont("ResumeBold", bold)]
            missing = {letter for letter in text if any(ord(letter) not in font.face.charToGlyph for font in fonts)}
            if missing - set("\n\t"):
                raise ValueError("The PDF font cannot show some letters in this resume. Please download the Word file.")
            for font in fonts:
                pdfmetrics.registerFont(font)
            return "Resume", "ResumeBold"
    try:
        text.encode("cp1252")
    except UnicodeEncodeError:
        raise ValueError("The PDF font cannot show some letters in this resume. Please download the Word file.")
    return "Helvetica", "Helvetica-Bold"
