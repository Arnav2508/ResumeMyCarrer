import { useState } from "react";
import { send } from "./api";
import NewResume from "./NewResume";

// Shows steps 1 to 3, lets the user confirm the hidden skills, then starts steps 4 and 5.
export default function Analysis({ form, result }) {
  const [confirmed, setConfirmed] = useState(result.hidden.map((item) => item.skill));
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const total = result.jd_skills.length;
  const now = result.in_resume.length;
  const possible = now + confirmed.length;

  function toggle(skill) {
    setConfirmed(confirmed.includes(skill) ? confirmed.filter((name) => name !== skill) : [...confirmed, skill]);
  }

  async function handleWrite(event) {
    event.preventDefault();
    // The same details as before, plus the name, consent and confirmed skills.
    const body = new FormData(event.target);
    for (const [key, value] of form.entries()) body.append(key, value);
    for (const skill of confirmed) body.append("confirmed", skill);
    setLoading(true);
    setError("");
    setAnswer(null);
    try {
      const response = await send("/api/rewrite", { body });
      setAnswer(await response.json());
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {result.warning && <p className="message warning">{result.warning}</p>}

      <div className="scores">
        <Score title="Now" found={now} total={total} />
        <Score title="Possible with your hidden skills" found={possible} total={total} highlight />
      </div>
      <p className="note">
        Score = skills found ÷ skills the job asks for. GitHub projects checked: {result.projects_checked}.
      </p>

      <h2>Hidden skills ({result.hidden.length})</h2>
      <p className="note">Not in your resume, but we found evidence. Untick any you could not explain in an interview.</p>
      <ul className="hidden-skills">
        {result.hidden.map((item) => (
          <li key={item.skill}>
            <label>
              <input type="checkbox" checked={confirmed.includes(item.skill)} onChange={() => toggle(item.skill)} />
              {item.skill}
            </label>
            {item.proofs.map((proof) => (
              <span key={proof.repo}>
                Found in <a href={proof.url} target="_blank" rel="noreferrer">{proof.repo}</a> ({proof.place})
              </span>
            ))}
            {item.self_listed && <span>You listed this</span>}
          </li>
        ))}
      </ul>

      <h2>Already there ({now})</h2>
      <Tags names={result.in_resume.map((item) => item.skill)} style="have" />

      <h2>Missing ({result.missing.length})</h2>
      <p className="note">No evidence found, so we will not add these to your resume.</p>
      <Tags names={result.missing} style="missing" />

      <h2>Write the tailored resume</h2>
      <form className="write" onSubmit={handleWrite}>
        <label>
          Full name, as on your resume
          <input name="name" autoComplete="name" maxLength="100" required />
        </label>
        <label>
          Contact line (optional if your resume has one)
          <input name="contact" maxLength="1000" placeholder="you@example.com | +91 98765 43210 | Pune" />
        </label>
        <label className="tick">
          <input type="checkbox" name="consent" value="true" required />
          <span>
            I agree to send my details and the job description to Google Gemini. My name, email, phone and links are
            removed first. On the free plan, Google may use the rest to improve its products.
          </span>
        </label>
        <button disabled={loading}>{loading ? "Writing and checking..." : "Write my resume"}</button>
      </form>
      {loading && <p className="note">This can take a minute or two when the AI is busy.</p>}
      {error && <p className="message error">{error}</p>}
      {answer && <NewResume answer={answer} />}
    </>
  );
}

function Score({ title, found, total, highlight }) {
  return (
    <div className={highlight ? "score highlight" : "score"}>
      <span>{title}</span>
      <b>{Math.round((100 * found) / total)}%</b>
      <span>{found} of {total} skills</span>
    </div>
  );
}

function Tags({ names, style }) {
  return (
    <ul className="tags">
      {names.map((name) => <li key={name} className={style}>{name}</li>)}
    </ul>
  );
}
