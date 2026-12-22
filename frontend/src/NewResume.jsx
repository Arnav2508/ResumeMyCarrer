import { useState } from "react";
import { send } from "./api";

// Shows the checked resume, where each line came from, and what our checker changed.
export default function NewResume({ answer }) {
  const { resume, changes, left_out, sources } = answer;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function download(type) {
    setSaving(true);
    setError("");
    try {
      const response = await send(`/api/export/${type}`, {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resume),
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = `${resume.name} Resume.${type}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="new-resume">
      <h2>Your new resume</h2>
      <p>
        Score: {answer.score_before}% before, <strong>{answer.score_after}% now</strong>. Read every line before you send it:
        our checks catch many false claims, not all.
      </p>
      <p className="note">Written by {answer.model}, then checked by our own rules.</p>
      {answer.warning && <p className="message warning">{answer.warning}</p>}
      <div className="downloads">
        <button disabled={saving} onClick={() => download("docx")}>Download Word</button>
        <button disabled={saving} onClick={() => download("pdf")}>Download PDF</button>
      </div>
      {error && <p className="message error">{error}</p>}

      <article className="paper">
        <h3>{resume.name}</h3>
        <p>{resume.contact}</p>
        {resume.summary && <><h4>Summary</h4><p>{resume.summary}</p></>}
        {resume.skills.length > 0 && <><h4>Skills</h4><p>{resume.skills.join(", ")}</p></>}
        {resume.sections.map((section) => (
          <section key={section.title}>
            <h4>{section.title}</h4>
            {section.entries.map((entry, number) => (
              <div key={number}>
                <h5>{entry.heading}</h5>
                {(entry.detail || entry.url) && <p>{[entry.detail, entry.url].filter(Boolean).join(" | ")}</p>}
                <ul>
                  {entry.bullets.map((bullet) => (
                    <li key={bullet.text}>
                      {bullet.text}
                      <details>
                        <summary>Source</summary>
                        {bullet.sources.map((id) => <Source key={id} source={sources[id]} />)}
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </article>

      <h2>What our checker changed ({changes.length})</h2>
      {changes.length === 0 && <p className="note">Every line the AI wrote passed our checks.</p>}
      <ul className="changes">
        {changes.map((change, number) => (
          <li key={number}>
            <del>{change.text}</del>
            <span>Reason: {change.reason}.</span>
            <span>{change.kept ? `Used instead: ${change.kept}` : "Removed."}</span>
          </li>
        ))}
      </ul>

      {left_out.length > 0 && (
        <>
          <h2>Left out of the new resume ({left_out.length})</h2>
          <p className="note">Add these back in the Word file if they matter.</p>
          <ul className="changes">{left_out.map((line, number) => <li key={number}>{line}</li>)}</ul>
        </>
      )}
    </div>
  );
}

function Source({ source }) {
  if (source.url) return <p>GitHub project: <a href={source.url} target="_blank" rel="noreferrer">{source.url}</a></p>;
  return <p>“{source.text}”</p>;
}
