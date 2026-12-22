# How to run the study

Two parts. The first needs nobody. The second needs students and recruiters.

## Part 1: how good is the checker?

`claims.json` holds 44 sentences with their sources, marked true or false by hand. This command compares the checker with those marks:

```powershell
backend\.venv\Scripts\python.exe study\measure_checker.py
```

We wrote the sentences ourselves, so the numbers are only a first look. For a stronger result, ask two people outside the team to write or mark new sentences.

## Part 2: students and recruiters

**1. Ask your college** whether this study needs ethics approval. Get written consent from every student. Tell them their resume text goes to Google Gemini, and that on the free plan Google may use it to improve its products.

**2. Make one folder per student** inside `study/private/students/`, for example `s01`, with three files:

- `resume.pdf` or `resume.docx`
- `job.txt`: the job description the student picked
- `details.json`:

```json
{
  "consent": true,
  "name": "Full Name As On Resume",
  "github_username": "their-username",
  "extra_skills": "",
  "confirmed": null
}
```

**3. Run this** from the project folder:

```powershell
backend\.venv\Scripts\python.exe study\make_versions.py
```

The first time, it stops and lists the hidden skills it found for that student. Ask the student which ones are true, write them in `confirmed`, for example `["Docker", "Git"]` or `[]`, and run it again. It uses 2 AI requests per student.

**4. Look in `study/private/output/`:**

| File | What to do with it |
|---|---|
| `Candidate 01A.pdf`, `01B`, `01C` | The three versions in random order: original, AI only, ours. Name, contact and links are removed. Open each one and check that nothing else identifies the student |
| `ratings.csv` | Give each recruiter a copy. Each recruiter should see only one version of each student |
| `claims.csv` | Ask two people to mark each sentence true or false together with the student. Compare their answers |
| `SECRET_key.csv` | Shows which version is which. Open it only after all ratings are in |

**5. Compare the three versions:** average score, average ratings, and false sentences per resume. Report what you find, even if our version does not win.

Never share or upload the `private` folder. Delete it when the paper is finished.
