[![Retouch — Your experience, retouched. Turn rough notes into a clear resume bullet.](docs/images/banner.png)](https://retouchcv.pages.dev)

<h1 align="center">Retouch · Free resume builder and analyzer</h1>

<p align="center">
  Start with a few notes or bring your old resume. Edit directly on the page, check it against a job description, and download it for free. No account required.
</p>

<p align="center">
  <strong><a href="https://retouchcv.pages.dev/start">Build my resume →</a></strong>
  &nbsp; · &nbsp;
  <strong><a href="https://retouchcv.pages.dev/analyze">Check my resume</a></strong>
  &nbsp; · &nbsp;
  <a href="https://retouchcv.pages.dev/#templates">Explore 7 templates</a>
</p>

[![Retouch desktop editor showing font, spacing, paper size and accent controls beside a sample marketing resume](docs/images/editor.png)](https://retouchcv.pages.dev/start)

## From rough notes to a finished page

**Bring what you have.** Import a text-based PDF, DOCX or TXT file up to 5 MB. Review the extracted sections before saving. Starting fresh? Write what you did in your own words and use the guided prompts to fill in the details.

**Make every line yours.** Click the text on the page to edit it. Drag sections into place, fit contact details onto one line, or switch templates without retyping. Optional AI suggestions help tighten a bullet or tailor a summary. You decide what to keep.

**Save a version for each job.** Duplicate your resume, give the copy a name and keep it in a folder. Download a PDF with selectable text, an editable Word document or a plain text file.

## See what needs work before you apply

[Run a resume check](https://retouchcv.pages.dev/analyze) to spot missing contact details, unclear bullets and gaps in your experience section. Paste a job description to see which keywords appear in your resume.

Choose **Fix now** on a suggestion to open that edit first. Revise it, accept it or skip it. The Guided tab keeps track of what’s left.

<p align="center">
  <img src="docs/images/scan.png" width="32%" alt="Mobile analyzer report showing a sample score and four suggested edits" />

  <img src="docs/images/style.png" width="32%" alt="Mobile style controls for template, font, paper size and color" />

  <img src="docs/images/export.png" width="32%" alt="Mobile export dialog offering PDF, DOCX and TXT downloads" />
</p>

All seven templates keep a single reading column for applicant tracking systems (ATS). The score measures how many content checks you passed. Hiring systems vary, and the score can’t predict an interview.

## Free to use, with or without an account

- **Guest mode** saves drafts in this browser. Import and export run on your device. Download a copy before clearing browser data.
- **Google sign-in** moves your guest library, including Trash, into your account so you can continue on another device.
- **AI review** sends the text shown for review to an external service. Remove sensitive details before submitting. Basic checks run locally and remain unlimited.

| Daily AI allowance | Guest network | Signed-in account |
| --- | ---: | ---: |
| Resume scans | 1 | 5 |
| Writing suggestions | 3 | 10 |

Both features share 50 requests per day across Retouch. If both AI services fail, Retouch restores your personal scan. The shared pool still counts the attempt. Limits reset at midnight UTC. If AI is unavailable, you can still check, edit and export your resume.

**[Try Retouch](https://retouchcv.pages.dev)** · [Read the user guide](docs/GUIDE.md) · [Report an issue](https://github.com/jamUpstream/retouch/issues)

## Run locally

The guest editor runs with React, TypeScript and Vite. With Node.js 24 and npm installed, run the following commands.

```sh
git clone https://github.com/jamUpstream/retouch.git
cd retouch
npm ci
npm run dev
```

Open the local URL printed by Vite. Guest editing needs no API keys. The optional backend uses Cloudflare Pages Functions and D1.

[Development, testing and deployment](docs/DEVELOPMENT.md) · [Google sign-in and database setup](docs/ACCOUNTS.md)
