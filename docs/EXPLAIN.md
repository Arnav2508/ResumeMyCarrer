# How to explain ResumeYourCareer

## The 1-minute pitch

> Students use AI to improve resumes, but AI often invents things. One 2026 study found false claims in 96.7% of AI-improved resumes when no protection was used.
>
> Our tool, ResumeYourCareer, works differently. It reads your resume, your GitHub and the job description. It finds skills the job wants that you really have but forgot to mention, and shows the project where it found each one.
>
> Then an AI writes the resume, but it must name its source for every sentence. Our own code checks each sentence against that source. If a sentence has no support, we put your original line back or remove it.

## The 5 steps

| Step | In one sentence | File in `backend/` |
|---|---|---|
| 1. Read | Turns the PDF or Word resume into plain text | `reader.py` |
| 2. Collect | Gets the user's public projects from GitHub | `github_api.py` |
| 3. Match | Finds skills in each text, compares them with the job and works out the scores | `matcher.py`, `skills.json`, `scorer.py` |
| 4. Write | Hides personal details and asks the AI for a whole resume or for single bullets | `facts.py`, `rewriter.py`, `bullets.py` |
| 5. Check and save | Checks every sentence with fixed rules, then saves Word or PDF | `checker.py`, `exporter.py`, `pdf_templates.py` |

`main.py` and `tool_api.py` connect the steps. `resume_parser.py` splits the resume into parts such as skills and projects, and `schemas.py` lists the shape of the data. The tool page is in `frontend/src/tool/`: `Tool.tsx` holds the nine tabs and each tab has its own file.

**Only step 4 uses AI.** If you remember one thing, remember that.

## The nine tabs

| Tab | What it shows | AI? |
|---|---|---|
| Upload & JD | Resume, job description, GitHub username | No |
| ATS Dashboard | Overall score and its five parts | No |
| Resume X-Ray | Your resume with weak lines marked and the reason | No |
| Analysis Report | Each section, layout checks, found and missing skills | No |
| Career Gap | Hidden skills with GitHub links, and what to learn | No |
| AI Rewriter | Writes the whole resume, or improves one bullet at a time | **Yes** |
| Multi-Job | One resume compared with 2 to 6 jobs | No |
| Resume Builder | Edit, choose a design, download PDF or Word | No |
| Versions | Saved copies, kept only in your browser | No |

## The score, by hand

Score = skills found ÷ skills the job asks for × 100

Say a job asks for **Python, Docker, Git, AWS** (4 skills).

- The resume has Python: 1 ÷ 4 = **25% now**
- GitHub shows Docker, and the user listed Git: 3 ÷ 4 = **75% possible**
- AWS is found nowhere, so it is **missing** and we never add it

This exact example is a test in `backend/test_matcher.py`.

**The dashboard shows a second number, the overall score.** It is a weighted average of five parts:

| Part | Weight | Meaning |
|---|---|---|
| Keyword Match | 28% | The score above |
| Skills Relevance | 26% | The same idea, for the required skills only |
| Text Similarity | 16% | How much the resume and the job use the same words (TF-IDF: rare words count more) |
| Formatting | 16% | Can software read it: real text, contact details, length, no images or tables |
| Section Completeness | 14% | Are the main sections there |

The weights are our own choice, not an official ATS formula.

## How skill matching works

`skills.json` has 171 skills with their other names, for example `"Kubernetes": ["K8s"]`. For each skill we search the text for the whole word.

- "Java" is not found inside "JavaScript"
- "C" is not found inside "C++"
- "Go" needs a capital G, and "Go above and beyond" is ignored

On GitHub we look in four places, strongest evidence first: main language, topics, description, README.

- Main language is strongest because GitHub works it out from the code.
- Forks are skipped because they are copies of other people's work.
- We read the README of only the 10 newest projects, to save GitHub calls.

## How the check works, by hand

We give every fact a number. R is a resume line, G is a GitHub project, E is an extra skill:

> R5: Built a Python program that tracks 200 books

The AI must write a sentence **and** name its source. Our rules then compare the two:

| The AI writes (source R5) | Rule | Result |
|---|---|---|
| Developed a library tool in Python for 200 books | | Kept |
| Built a **Java** program that tracks 200 books | Skill not in the source | Original line used |
| Built a Python program that tracks **500** books | Number not in the source | Original line used |
| Built a Python program for **Infosys** | Name not in the source | Original line used |
| **Led** a Python program that tracks 200 books | Big claim not in the source | Original line used |

A bad sentence that came only from GitHub is removed. The website lists every change and its reason.

Single bullets get one more rule: "Helped improve X" may not become "Improved X".

## Demo script (3 minutes)

1. Start both servers (see `README.md`), open http://localhost:5173 and click **Resume My Career**
2. Upload `samples/sample_resume.docx`, type **your own** GitHub username, paste `samples/sample_job_description.txt`, click **Run Full Analysis**
3. Show the dashboard, open **Career Gap**, point at the two scores, then click one project link to show the evidence is real
4. Untick one hidden skill and say: "The user decides. If you can't explain it in an interview, leave it out."
5. Point at What to Learn Next and say: "ChatGPT might add these. We don't."
6. Open **AI Rewriter**, tick the box, click **Write My Resume**
7. Open **Source** under a bullet, then show **What Our Checker Changed**
8. Click **Use This Version**, choose a design and download the PDF

Use the sample resume and not a real one, because free Gemini data may be used by Google. The demo needs internet and a Gemini key. Run it once just before presenting and take screenshots as a backup. If the main Gemini model is busy, the tool switches to a backup model by itself.

## Questions they may ask

**What is new here? Why not just use ChatGPT?**
ChatGPT only knows what you paste, and it may add things that are not true. We bring in evidence from GitHub, make the AI name its sources, and check each sentence with our own code.

**Do similar tools exist?**
Yes. GitResume writes resume points from GitHub, and GitMeter rates developers from GitHub. In the papers we read, none uses GitHub both to find missing skills and to check the final resume. That combination is our contribution.

**Where is the AI?**
Only in step 4, where Google Gemini words the resume. Finding skills and checking sentences use plain rules on purpose, because rules give the same answer every time and can be explained.

**Why not use AI to check the AI?**
It could make the same mistake twice, and it could not give a fixed reason. Rules can.

**How good is the checker?**
We wrote 44 sentences and marked them true or false before the test. It caught 20 of 27 false ones (74%) and wrongly flagged 3 of 17 true ones. The test is small and we wrote it ourselves, so it is only a first look. Later we added "specializing" to the list of big claims because it slipped through in a real run. The result on these 44 sentences stayed the same. Run it with `study/measure_checker.py`.

**What does the checker miss?**
Lies in ordinary words. If the source says "reported 14 bugs" and the AI writes "reported and fixed 14 bugs", our rules see no new skill, number or name. That is why the page tells the user to read every line.

**Is this the real ATS score?**
No. Companies do not publish their formulas. Ours is a weighted average of five parts that we can explain, and the page calls it an estimate.

**Does a README mention prove someone knows a skill?**
No. It is evidence, not proof. That is why we show where we found it and ask the user to confirm.

**What if someone has no GitHub, or no resume?**
Without GitHub it still works, with fewer hidden skills. Without a resume, choose **No Resume Yet** and fill in the Resume Builder.

**What if a skill is not in your list?**
The score misses it. That is the main weakness of a fixed list. We can add it to `skills.json`.

**All skills count equally. Is that right?**
It is a simplification. A later version could give "required" skills more weight than "nice to have" ones.

**What about privacy?**
There is no database and we never save the resume on our server. Saved versions stay in the user's own browser, so do not save them on a shared computer. Before the AI step we remove the name, email, phone number and links, and the user must agree. Google may use free-plan data to improve its products, and we say so on the page.

**Could the job description contain a trick, such as "ignore your rules"?**
The AI is told to treat it as data. Even if that fails, the checker still removes skills, numbers and names without a source. One test makes the AI break every rule and confirms that none of its invented skills gets through.

**Why FastAPI and React?**
Python has good libraries for PDF and Word files. React makes the page easy to update when results arrive.

**Did you design the front page?**
No. It is based on the free Meng To Sketchbook page from ThreeUI (MIT license). We changed the text, added our own story pages and fixed its arrows, and we built the tool behind it.

**Where does the tool page come from?**
From our other project, Resume Optimiser. We changed its colours, joined it to our GitHub search and fact checker, and replaced its scoring with our own skill matching.

**Are the student stories on the front page real?**
No, and the page says so. We made them up to show the kinds of people the tool can help. Our real tests are in the paper.

**How will you test it for the paper?**
About 15 students, three versions of each resume: original, AI only, and ours. We compare score, number of false sentences, and recruiter ratings without telling recruiters which is which. The steps are in `study/README.md`.

**How do you know the code works?**
We have 132 automatic tests. They use made-up AI answers, so they give the same result every time and need no key.
