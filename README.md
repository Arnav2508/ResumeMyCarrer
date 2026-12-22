# ResumeYourCareer

Tailors a resume to a job description using only real skills. It finds skills on GitHub that the resume forgot, scores the match, lets an AI write the new resume, checks every sentence against its source, and saves Word or PDF.

## Set up the AI key (once)

The skill analysis works without a key. Writing the resume needs a free Google Gemini key:

1. Sign in at https://aistudio.google.com/apikey and create a key
2. In the `backend` folder, copy `.env.example` and name the copy `.env`
3. Put the key after `GEMINI_API_KEY=` and save
4. Restart the backend

Never share `.env`. On the free plan, Google may use what you send to improve its products, so test with `samples/sample_resume.docx`.

## Run it

You need Node.js and Python 3.12. Open two PowerShell windows in this folder.

**Window 1, backend**

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

**Window 2, website**

```powershell
cd frontend
npm.cmd run dev
```

Open http://localhost:5173. Demo files are in `samples/`. If the website does not start after an update, run `npm.cmd install` in `frontend` once.

## First time on another computer

Do not copy `.venv`, `node_modules` or `.env`. Create them again:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\frontend
npm.cmd install
```

## Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

## GitHub limit

GitHub allows 60 requests an hour without a token. One new username uses up to 11, so about 5 people an hour. For more, create a GitHub token with no extra permissions, put it after `GITHUB_TOKEN=` in `backend/.env`, and restart the backend.

## Put it online (Vercel)

`vercel.json` tells Vercel to host both the website and the Python backend. Import the repository and keep the Root Directory at the top level. `.env` is not on GitHub, so add these under Settings > Environment Variables, then redeploy:

- `GEMINI_API_KEY`: needed to write the resume
- `GITHUB_TOKEN`: strongly advised, because Vercel's servers share GitHub's limit with other sites

Anyone with the link can use up your free AI limit. Vercel accepts uploads up to about 4.5 MB.

## Documents

- `docs/Literature_Review.docx`: literature review
- `docs/EXPLAIN.md`: how it works, demo script, likely questions
- `docs/Paper_Draft.docx`: IEEE-style paper. Red TO DO notes mark what is still missing
- `study/README.md`: how to test the checker and run the student study

## Tool page

The nine tabs come from our other project, Resume Optimiser (AegisCV), in this site's colours. Saved versions stay in the visitor's browser.

## Front page

The sketchbook page is based on the Meng To Sketchbook from [ThreeUI](https://threeui.com) 1.2.0, with our own name, text and story pages. The students in the stories are made up. Its license is in `frontend/public/landing-pages/LICENSE-ThreeUI.txt`; keep that file.
