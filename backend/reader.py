"""Step 1: turn an uploaded PDF or DOCX resume into plain text."""
import re
from io import BytesIO

from docx import Document
from pypdf import PdfReader


def read_resume(filename, data):
    """Return the text of the resume. Raises ValueError with a message for the user."""
    name = filename.lower()
    if not name.endswith((".pdf", ".docx")):
        raise ValueError("Please upload a PDF or DOCX file.")

    try:
        text = read_pdf(data) if name.endswith(".pdf") else read_docx(data)
    except Exception:
        raise ValueError("This file could not be opened. It may be damaged or password protected.")

    text = clean(text)
    if len(text.strip()) < 50:
        raise ValueError("No text found in this file. It is probably a scanned image, so please upload a text version.")
    return text


def read_pdf(data):
    pages = PdfReader(BytesIO(data)).pages
    # Some PDFs store the bullet sign as character 127, which clean() would remove.
    text = "\n".join(page.extract_text() or "" for page in pages).replace("\x7f", "•")
    # A name in large letters gets glued to the line below it. The slower "layout" mode shows where it ends.
    try:
        first_line = pages[0].extract_text(extraction_mode="layout").strip().splitlines()[0].strip()
    except Exception:
        return text
    return f"{first_line}\n{text[len(first_line):]}" if text.startswith(first_line) else text


def read_docx(data):
    document = Document(BytesIO(data))
    lines = [paragraph.text for paragraph in document.paragraphs]
    # Many resume templates put their content inside tables.
    for table in document.tables:
        for row in table.rows:
            lines += [cell.text for cell in row.cells]
    return "\n".join(lines)


def clean(text):
    """Remove invisible characters that some PDFs contain and that Word files cannot store."""
    text = text.encode("utf-8", "ignore").decode("utf-8")
    text = re.sub(r"\r\n?|[\x0b\x0c]", "\n", text)
    return re.sub(r"[\x00-\x08\x0e-\x1f\x7f\ufffe\uffff]", "", text)
