"""Creates sample_resume.docx, a made-up student resume for the demo."""
from pathlib import Path

from docx import Document

SECTIONS = {
    "Education": ["B.Tech in Computer Engineering, Example Institute of Technology, 2023 to 2027"],
    "Skills": ["Python, SQL, HTML, CSS, Git"],
    "Projects": [
        "Library Manager: a Python and SQL program that tracks borrowed books for a college library.",
        "Personal Website: a responsive site built with HTML and CSS.",
    ],
    "Activities": ["Coordinator of the college coding club. Good communication and teamwork."],
}

document = Document()
document.add_heading("Asha Example", 0)
document.add_paragraph("asha@example.com | Pune, India")
for title, lines in SECTIONS.items():
    document.add_heading(title, 1)
    for line in lines:
        document.add_paragraph(line)
document.save(Path(__file__).parent / "sample_resume.docx")
