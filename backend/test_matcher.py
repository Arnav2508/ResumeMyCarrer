"""Run with: python -m pytest"""
from io import BytesIO

import pytest
from docx import Document
from fastapi.testclient import TestClient
from pypdf import PdfWriter

import main
from github_api import GitHubError, clean_username, remove_links
from matcher import compare, find_skills, score

client = TestClient(main.app)

PROJECT = {
    "name": "chat-app",
    "url": "https://github.com/someone/chat-app",
    "texts": {"main language": "Python", "topics": "", "description": "", "README": "Runs in Docker with Python"},
}


@pytest.mark.parametrize("text, expected", [
    ("JavaScript developer", ["JavaScript"]),            # not Java
    ("Java, JavaScript", ["Java", "JavaScript"]),
    ("We use JS and K8s", ["JavaScript", "Kubernetes"]),  # short names
    ("C++ and C#", ["C++", "C#"]),                       # not C
    ("C/C++", ["C", "C++"]),
    ("Objective-C", []),
    ("Google and MongoDB", ["MongoDB"]),                 # not Go
    ("Go, Python", ["Python", "Go"]),
    ("Go above and beyond", []),
    ("R&D team", []),
    ("Python, R.", ["Python", "R"]),
    ("Spring 2025 internship", []),
    ("Spring Boot", ["Spring", "Spring Boot"]),
    ("excel in a fast team", []),
    ("Python-based tools", ["Python"]),
    ("-Docker\n-Linux", ["Docker", "Linux"]),            # bullets with no space
    ("machine-learning", ["Machine Learning"]),
    ("Machine\nLearning", ["Machine Learning"]),
    ("Node.js", ["Node.js"]),                            # not JavaScript
    ("each node in the graph", []),
    ("RESTful APIs, REST API", ["REST"]),
    ("the rest of the team", []),
    ("", []),
])
def test_find_skills(text, expected):
    assert find_skills(text) == expected


def test_score():
    assert score(3, 5) == 60
    assert score(0, 0) == 0


def test_groups_and_scores():
    result = compare("Python, Docker, Git, AWS", "I know Python", "Git certificate", [PROJECT])
    assert [item["skill"] for item in result["in_resume"]] == ["Python"]
    assert {item["skill"] for item in result["hidden"]} == {"Docker", "Git"}
    assert result["missing"] == ["AWS"]
    assert (result["score_now"], result["score_possible"]) == (25, 75)


def test_strongest_evidence_is_shown_once_per_project():
    result = compare("Python", "", "", [PROJECT])
    assert result["hidden"][0]["proofs"] == [
        {"repo": "chat-app", "url": PROJECT["url"], "place": "main language"}
    ]


@pytest.mark.parametrize("value", ["octocat", "@octocat", "https://github.com/octocat/", " github.com/octocat "])
def test_clean_username(value):
    assert clean_username(value) == "octocat"


def test_bad_username():
    with pytest.raises(GitHubError):
        clean_username("not a name!")


def test_links_in_readme_are_not_evidence():
    text = "See https://docker.com/python and [React](https://react.dev)"
    assert find_skills(remove_links(text)) == ["React"]


def docx_resume(text):
    document = Document()
    document.add_paragraph(text)
    file = BytesIO()
    document.save(file)
    return file.getvalue()


def send(name="cv.docx", data=None, jd="Python and Docker", github=""):
    data = data or docx_resume("Asha Example. Student who builds web applications using Python and Git.")
    return client.post(
        "/api/analyze",
        files={"resume": (name, data)},
        data={"job_description": jd, "github_username": github},
    )


def test_api_success():
    body = send().json()
    assert body["score_now"] == 50
    assert body["missing"] == ["Docker"]


def test_api_still_works_when_github_fails(monkeypatch):
    def fail(username):
        raise GitHubError("Limit reached.")

    monkeypatch.setattr(main, "get_projects", fail)
    body = send(github="someone").json()
    assert body["score_now"] == 50
    assert body["warning"].startswith("Limit reached.")


def test_api_errors():
    blank_pdf = BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer.write(blank_pdf)

    assert "PDF or DOCX" in send(name="cv.txt").json()["detail"]
    assert "could not be opened" in send(data=b"broken").json()["detail"]
    assert "scanned" in send(name="cv.pdf", data=blank_pdf.getvalue()).json()["detail"]
    assert "No known skills" in send(jd="We want a nice person").json()["detail"]
