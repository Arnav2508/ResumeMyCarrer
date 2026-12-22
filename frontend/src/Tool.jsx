import { useState } from "react";
import { send } from "./api";
import Analysis from "./Analysis";

const DETAILS = [
  ["education", "Education", "B.Tech in Computer Engineering, Your College, 2023 to 2027"],
  ["experience", "Work experience", "Leave empty if you have none"],
  ["own_projects", "Projects", "Library Manager: a Python program that tracks borrowed books"],
  ["achievements", "Achievements and activities", "Coordinator of the coding club"],
];

export default function Tool() {
  const [hasResume, setHasResume] = useState(true);
  const [analysis, setAnalysis] = useState(null); // { id, form, result }
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    setLoading(true);
    setError("");
    setAnalysis(null);
    try {
      const response = await send("/api/analyze", { body: form });
      setAnalysis({ id: Date.now(), form, result: await response.json() });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header className="tool-header">
        <a href="#">← Back to the front page</a>
        <h1>ResumeYourCareer</h1>
        <p>Find the skills a job asks for that your GitHub shows but your resume forgot.</p>
      </header>

      <div className="columns">
        <form className="card" onSubmit={handleSubmit}>
          <fieldset className="choice">
            <legend>Start with</legend>
            <label>
              <input type="radio" name="start" checked={hasResume} onChange={() => setHasResume(true)} />
              My resume
            </label>
            <label>
              <input type="radio" name="start" checked={!hasResume} onChange={() => setHasResume(false)} />
              No resume yet
            </label>
          </fieldset>

          {hasResume ? (
            <label>
              Resume (PDF or DOCX)
              <input type="file" name="resume" accept=".pdf,.docx" required />
            </label>
          ) : (
            DETAILS.map(([name, title, example]) => (
              <label key={name}>
                {title}
                <textarea name={name} rows="3" placeholder={example} />
              </label>
            ))
          )}

          <label>
            GitHub username
            <input name="github_username" placeholder="octocat" autoComplete="off" />
          </label>
          <label>
            Extra skills and certificates
            <input name="extra_skills" placeholder="AWS Cloud Practitioner, Figma" />
          </label>
          <label>
            Job description
            <textarea name="job_description" rows="10" placeholder="Paste the full job description" required />
          </label>
          <button disabled={loading}>{loading ? "Analyzing..." : "Analyze"}</button>
          <p className="note">Nothing you enter is saved on our server.</p>
        </form>

        <section className="card" aria-live="polite">
          {error && <p className="message error">{error}</p>}
          {analysis && <Analysis key={analysis.id} form={analysis.form} result={analysis.result} />}
          {!analysis && !error && (
            <p className="empty">{loading ? "Reading your details and GitHub projects..." : "Your results will appear here."}</p>
          )}
        </section>
      </div>
    </main>
  );
}
