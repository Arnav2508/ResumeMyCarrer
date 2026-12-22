"""The shape of the data that the tool page and the backend send each other."""
from typing import Annotated, Literal

from pydantic import BaseModel, Field

Short = Annotated[str, Field(max_length=500)]
Long = Annotated[str, Field(max_length=5000)]
JobText = Annotated[str, Field(min_length=30, max_length=20_000)]
Percent = Annotated[int, Field(ge=0, le=100)]


# The resume, split into parts that can be edited one by one.
class Experience(BaseModel):
    id: Short
    role: Short = ""
    company: Short = ""
    location: Short = ""
    dates: Short = ""
    bullets: list[Long] = Field([], max_length=50)


class Project(BaseModel):
    id: Short
    name: Short = ""
    tech_stack: Short = ""
    dates: Short = ""
    url: Short = ""
    bullets: list[Long] = Field([], max_length=50)


class Education(BaseModel):
    id: Short
    degree: Short = ""
    institution: Short = ""
    dates: Short = ""
    details: Long = ""


class StructuredResume(BaseModel):
    full_name: Short = ""
    headline: Short = ""
    email: Short = ""
    phone: Short = ""
    location: Short = ""
    linkedin: Short = ""
    github: Short = ""
    summary: Long = ""
    skills: list[Short] = Field([], max_length=300)
    experience: list[Experience] = Field([], max_length=50)
    projects: list[Project] = Field([], max_length=50)
    education: list[Education] = Field([], max_length=20)
    certifications: list[Long] = Field([], max_length=100)  # and achievements, languages, interests


class FormattingCheck(BaseModel):
    id: Short
    label: Short
    status: Literal["pass", "warn", "fail"]
    detail: Long
    impact: Literal["high", "medium"] = "medium"


class ParsedFile(BaseModel):
    filename: str
    file_size_bytes: int
    page_count: int
    word_count: int
    structured_resume: StructuredResume
    formatting_checks: list[FormattingCheck]
    warnings: list[str]


# Scores and advice
class JobRequest(BaseModel):
    jd_text: JobText
    target_role: Short = ""


class JobAnalysis(BaseModel):
    target_role: Short
    required_skills: list[Short]
    preferred_skills: list[Short]
    experience_level: Short


class Scores(BaseModel):
    overall_compatibility: Percent
    keyword_match: Percent
    formatting_score: Percent
    skills_relevance: Percent
    section_completeness: Percent
    text_similarity: Percent


class LearningTip(BaseModel):
    skill: Short
    priority: Short
    suggestion: Long


class SkillGap(BaseModel):
    matching: list[Short]
    partially_matching: list[Short]
    missing: list[Short]
    learning_recommendations: list[LearningTip]


class SectionReview(BaseModel):
    section: Short
    score: Percent
    status: Literal["strong", "moderate", "needs_work"]
    feedback: Long
    recommendations: list[Long]


class WeakBullet(BaseModel):
    id: Short
    parent_title: Long
    original: Long
    issues: list[Long]
    severity: Literal["high", "medium", "low"]


class AnalyzeRequest(JobRequest):
    resume: StructuredResume
    formatting_checks: list[FormattingCheck] = Field([], max_length=20)


class Analysis(BaseModel):
    scores: Scores
    jd_analysis: JobAnalysis
    skill_gap: SkillGap
    matched_keywords: list[Short]
    missing_keywords: list[Short]
    formatting_checks: list[FormattingCheck]
    section_evaluations: list[SectionReview]
    weak_bullets: list[WeakBullet]
    actionable_suggestions: list[Long]
    executive_summary: Long


# Several jobs at once
class Job(BaseModel):
    id: Short
    label: Annotated[str, Field(min_length=1, max_length=120)]
    company: Short = ""
    jd_text: JobText


class MultiJobRequest(BaseModel):
    resume: StructuredResume
    formatting_checks: list[FormattingCheck] = Field([], max_length=20)
    jobs: list[Job] = Field(min_length=2, max_length=6)


# AI bullets
class BulletIn(BaseModel):
    id: Short
    context: Long = ""  # the job or project the bullet belongs to, with its tools
    original: Annotated[str, Field(min_length=8, max_length=1200)]


class BulletRequest(BaseModel):
    items: list[BulletIn] = Field(min_length=1, max_length=40)
    name: Short = ""
    jd_text: Annotated[str, Field(max_length=20_000)] = ""
    target_role: Short = ""
    tone: Literal["impact", "technical", "concise", "executive"] = "impact"
    consent: bool = False


# PDF files
class ResumePdfRequest(BaseModel):
    resume: StructuredResume
    template: Literal["modern", "executive", "minimal"] = "modern"
    accent_color: Annotated[str, Field(pattern=r"^#[0-9A-Fa-f]{6}$")] = "#8A6116"


class ReportPdfRequest(BaseModel):
    candidate_name: Short
    analysis: Analysis
