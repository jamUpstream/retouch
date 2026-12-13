# Retouch

A responsive resume builder built with React, TypeScript and Vite.

[Open Retouch](https://retouchcv.pages.dev) · [Source on GitHub](https://github.com/jamUpstream/retouch)

## Publish an update

Review your changes and commit them on `main`. Run `npm run release` from a clean checkout with dependencies installed and Git and Wrangler signed in. This tests and builds Retouch, pushes to GitHub, checks the remote commit and deploys to Cloudflare Pages. If deployment fails after the push, fix the reported problem and rerun the command.

The site uses Cloudflare Direct Upload. A plain Git push updates the repository only. For database changes, follow the [migration instructions](docs/ACCOUNTS.md) before deploying dependent code.

### Launch checklist

1. Use Node 24 and run `npm ci`. Install the test browser with `npx playwright install chromium` if Chrome is unavailable.
2. Run `npm test`, `npm run build` and `npm run test:e2e`. The browser suite uses the current `dist/` and runs separately from `npm run release`. Account tests simulate sign-in with a temporary database.
3. Check a phone and a desktop browser with sample data. Try keyboard navigation, pinch zoom, a suggested edit, reload after saving and an export. Use a test account for real Google sign-in and cross-device sync. A live AI scan uses quota.
4. Commit the reviewed files, then run `npm run release`. Keep credentials, test downloads and local databases out of Git.
5. Verify that GitHub main matches `git rev-parse HEAD`. Check the production deployment under **Web Apps → Workers & Pages → retouchcv**. Open the landing page and analyzer directly and check their titles and sharing previews. Verify that `/resumes` loads in a clean browser and offers sign-in.

If a release breaks the app, revert the affected code commit and run the release command again. Check compatibility with the current D1 schema first. Reverting code leaves the database unchanged.

## Run locally

Install dependencies with `npm ci`, then run `npm run dev`. Open the URL printed by Vite.

- `/` opens the landing page.
- `/analyze` checks a resume and offers edits to review in the editor.
- `/start` opens guided setup. Returning guests and signed-in users go straight to the target role. Skip opens a new blank resume in the selected folder and layout. My resumes returns to the library.
- `/resumes` opens My resumes. Use the card options to rename, copy, reorder, move, trash or restore.
- `/settings` controls theme, interface size (Standard, Comfortable or Large), reduced motion, the default template and starting preview zoom. Standard uses the original compact spacing. Settings are stored per browser. Interface size changes the app’s text and spacing independently of resume styling and print dimensions.
- `/editor/:id` opens the live editor. Trashed resumes remain read-only until restored. In Trash, open the resume’s three-dot menu to restore it or choose **Delete permanently**. Confirming permanent deletion removes that resume from this browser and cannot be undone.

## Editing

Personal info includes phone, email, LinkedIn and website alongside the original free-form contact line. Any one contact field counts towards resume strength.

Type in Blocks, follow the Guided prompts, or edit the paper directly. On mobile, use the bottom bar to switch between Edit, Guided, Style and Preview. The strength meter tracks eight visible fields and links to the next missing one. Use the entry menu for hide, duplicate and remove. To reorder with a keyboard, focus a drag handle, press Space, use the arrows, then press Space again.

Removing content, resetting formatting and moving a resume to Trash require confirmation. Cancel or press Escape to leave the content unchanged. Hide and Show are immediate. You can undo confirmed editor changes or restore a resume from Trash until it is permanently deleted.

Changes autosave to IndexedDB. Wait for Saved before closing the browser. Ctrl or Cmd with Z undoes a change, Shift and Z redoes it, and S saves immediately. If another tab changes the same resume, save a copy to preserve both versions.

## Styling and export

Pinch with two fingers on the editable preview or Pages to zoom from 50% to 200%. Drag with one finger to scroll. On desktop, hold Ctrl or Cmd and scroll. Tap the zoom percentage to reset it to 100%. This only changes the preview for the current session.

Click a field in Blocks or on the paper, then open Style. Use Selected line to switch fields or headings. The continuous editor includes empty fields. Pages shows the printable layout for Letter, A4, Legal or Long Bond. Click text there to edit it. Use Start on a new page inside a section to force a break.

Focus a field on the paper to show its formatting toolbar. The same shortcuts work in Blocks and Guided. Hold Ctrl on Windows or Cmd on macOS and press B for bold, I for italic, U for underline, J to toggle justification, Shift plus period to enlarge, Shift plus comma to shrink, or backslash to reset. Formatting affects the entire field, even with a partial selection.

Select Full name and use Center (Ctrl or Cmd + E) to center just your name. Use Center again to align left, or Reset line to restore the template defaults. Justify adjusts the gaps between words on wrapped lines. Single lines and the last line of each justified paragraph stay left-aligned. PDF and DOCX include the formatting. TXT keeps the original text.

Export runs locally. PDF preserves the Pages layout with embedded selectable text. DOCX remains editable and may reflow with installed fonts. TXT preserves reading order without visual styling. All exports omit hidden and empty content.

All seven templates use a single reading column. Contact details are body text, and the Word export uses paragraphs and lists without layout tables or text boxes. Use familiar headings such as Experience, Education and Skills and follow the employer’s requested file format. Parsing varies by hiring system.

| Template | Layout |
| --- | --- |
| Column | Left-aligned name and accent headings |
| Centre | Centered identity and headings with left-aligned body text |
| Sidebar | A decorative accent along the left margin, with no second text column |
| Classic | Centered name and contact details, dark headings and thin rules |
| Compact | Smaller name, italic dates and tighter gaps between entries and sections |
| Modern | Accent name and lightly shaded headings |
| Photo | Optional square or round 2 × 2 inch photo on the top right |

Switching templates preserves explicit line formatting, joined contacts, section order, visibility and page breaks. Reset a line to return to the selected template’s defaults. The template picker previews the reviewed resume during import and uses sample text for blank starts.

The Latin fonts in `public/fonts` are static Fontsource faces converted from WOFF to TrueType with fontTools. License files accompany each family. Arimo is the Arial substitute. For characters outside the chosen font, PDF reports the unsupported character and DOCX and TXT remain available.

Guest resumes are local to this browser profile and origin. Clearing site data removes them. Talk it out creates one Experience bullet per nonempty line.

## Resume analyzer

Open **Check my resume** on the landing page, **Resume analyzer** in My resumes or **Analyze resume** in the editor. Select a saved resume or review an uploaded file. Basic checks run locally and are unlimited. The displayed score is the percentage of checks passed for contact details, structure, experience and writing. It estimates content readiness. It cannot predict employer decisions or check an uploaded file’s original formatting. Job keyword overlap uses up to 40 distinct terms and does not change the score.

**Fix now** opens the editor with the selected issue first. Review or revise the proposed text, then accept the edit, skip it or close the dialog to revisit it later. Missing facts require your input. The Guided tab tracks remaining, skipped and accepted suggestions for this resume in the same browser tab. Reviewing a suggestion uses no extra AI requests. Reviewed uploads are saved as new resumes only when you choose to edit them. Check again from the editor to compare scores.

**Scan resume** starts the local checks and AI review together. Review the outgoing text before scanning. Personal info sections and hidden lines are omitted, but personal details elsewhere may remain. Each AI attempt counts toward a daily scan allowance of 1 per guest network or 5 per signed-in account, separate from writing allowances. Both features share the same 50-request daily pool. All allowances reset at midnight UTC. When AI is unavailable, the same button runs basic checks.

## Optional AI suggestions

Use **Turn notes into bullets** in setup, **Improve summary** or **Retouch this line** in the editor, or **Edit extracted text → Suggest section headings** during import. To tailor a summary or bullet, paste a job description in the review dialog. Missing keywords refer to that passage only. Review the wording and facts yourself. The word checks are conservative and cannot verify meaning. Accepting an editor suggestion makes one undoable edit. For imports, accept and then rebuild sections to review the result before saving.

Only **Generate** sends the displayed source (up to 8,000 characters) and optional job text (up to 4,000 characters) to the Worker and third-party inference services. Remove identifying details first. The Worker stores daily counts under hashed account IDs or guest IP addresses in D1. It does not log prompts. Provider processing policies apply.

For local use, put `OPENROUTER_API_KEY` and/or `GROQ_API_KEY` in the ignored `.dev.vars` file, one KEY=value per line. Use the combined Pages server below. For production, select the Web Apps account as in [Account setup](docs/ACCOUNTS.md), run `npx wrangler pages secret put OPENROUTER_API_KEY --project-name retouchcv` and enter the key at the prompt. Repeat for the optional Groq key and redeploy. Never use a VITE_ prefix. Without keys, manual editing remains available.

Retouch reserves one request per attempt, including failed generations, with daily caps of 3 per guest IP, 10 per account and 50 sitewide. Counts reset at midnight UTC. OpenRouter uses only [openrouter/free](https://openrouter.ai/docs/guides/routing/routers/free-router). [Free variants](https://openrouter.ai/collections/free-models) typically allow 20 requests per minute and 50 per day without credits. On throttling, timeout or transient failure the Worker can retry once with Groq's openai/gpt-oss-20b. Use only a free Groq organization with billing disabled. The Worker cannot detect a plan upgrade. Remove the key before enabling billing. [Groq limits](https://console.groq.com/docs/rate-limits) for the free model at setup are 30 requests per minute, 1,000 per day and 8,000 tokens per minute. Provider availability and quotas can change.

## Optional Google accounts

Follow [Account setup](docs/ACCOUNTS.md) for the local Pages Worker, D1 migrations, Google credentials and free-tier limits. Run `npm run db:local` once, then `npm run dev:accounts` for the combined app and API. The regular Vite server runs the guest app independently.

Signing in moves the guest library, including Trash, to the selected account after verification. For a shared device, check which resumes are present before signing in. Guest and account resumes use separate storage.

In My resumes, open **View profile** in the desktop sidebar or **Profile** in the mobile bottom bar. Use the pencil to edit your Retouch display name. Guest names stay in the browser. Signed-in names are saved to your account. This leaves your Google profile and resume text unchanged. Select the counts to browse resumes, folders or Trash. You can also reopen the last edited resume, access settings and sign out.

## Import and review

Choose **Import my old resume** in setup, drop a file in **My resumes**, or select **Import** in the editor. Retouch reads PDF, DOCX and UTF-8 TXT files up to 5 MB in the browser. The original file stays local. Signed-in users save the reviewed resume to D1. Review each section and correct the fields before saving. For unusual layouts, use **Edit extracted text** to add headings or fix reading order. **Rebuild sections** replaces edits in the draft.

**Save new copy** creates a separate resume in the current folder. In setup, **Use this resume** holds the draft until you choose a template and select **Open my resume**. Cancel discards the current review without adding a resume.

Import extracts text only. It uses common English headings and line patterns, so check dates, wrapped bullets and multi-column layouts. Scans require a text-based copy. DOCX extraction covers the main document body. Images, headers, footers and original styling are omitted.

Processing limits are 100 PDF pages, 100,000 extracted characters, 3,000 lines, 80 sections and 20,000 characters per field. Word archives allow 512 entries and 24 MiB expanded, with an 8 MiB limit per extracted XML part and a 30-second timeout.

## Project map

| Path | Contents |
| --- | --- |
| [docs](docs/) | [Google accounts, D1 and Cloudflare setup](docs/ACCOUNTS.md) |
| [src/main.tsx](src/main.tsx) | App entry and route selection |
| [src/features](src/features/) | Landing, onboarding, library and editor screens with their own styles |
| [src/components](src/components/) | Controls shared by multiple screens |
| [src/domain](src/domain/) | Resume schema, template choices and library operations |
| [src/layout](src/layout/) | Visible content, typography, wrapping and page placement |
| [src/import](src/import/) | File validation, local text extraction and section detection |
| [src/export](src/export/) | PDF and editable Word downloads |
| [src/storage](src/storage/) | Guest IndexedDB transactions, account sync and migration |
| [worker](worker/) | Google sign-in, sessions and account API via [Pages Functions](functions/api/) |
| [migrations](migrations/) | D1 schema |
| [src/styles](src/styles/) | Original tokens, base rules and shared workspace styles |
| [public](public/) | Static assets shipped with the app |
| [tests](tests/) | Unit tests and end-to-end browser checks |

## Verify

Run `npm test` for unit tests. Run `npm run build` before `npm run test:e2e` to test the current production build. Browser checks use Playwright Chromium or installed Google Chrome. Install Chromium with `npx playwright install chromium` if needed.

Run `node tests/e2e/launch.mjs` after building for the responsive and accessibility checks alone. It tests both themes at seven widths from 320 to 2560 pixels with large text and reduced motion, runs axe at 390 and 1440 pixels, and checks that document libraries load on demand. Automated checks cover a subset of accessibility requirements.

Generated builds go to `dist/`. Browser screenshots go to `output/playwright/`. Both folders are ignored by Git.

