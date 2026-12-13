# Using Retouch

[Open Retouch](https://retouchcv.pages.dev) · [Back to the overview](../README.md)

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

### ATS Safe export

Turn on **ATS Safe** in Export to left-align body text and use plain hyphens in recognized date ranges such as 2024 – 2026. A centered name stays centered. TXT only needs the date change. The option affects this download and leaves your saved resume unchanged. If you see a warning about lookalike letters in KPI, review the original and select the separate replacement option only if the correction is appropriate.

Choose **Check PDF text** to read the text extracted from the actual PDF. Retouch also checks each PDF before download. It compares the visible resume with extracted text in order, ignoring differences in whitespace length and line wrapping. If the check fails, review the warning before choosing **Download anyway**. This checks text fidelity, not spelling or how a particular hiring system will interpret the file. DOCX and TXT previews show the underlying resume text.

The **PDF text verified** badge confirms that the extracted text matches the resume in reading order. It does not guarantee acceptance by a hiring system.

In step two of the analyzer, expand **Writing and text checks** when suggestions are available. Retouch checks for repeated figures in similar contexts, title terms missing from your summary or experience, bullets without a quantity, date separators and mixed alphabets. These are prompts for review. Keep intentional wording and only use numbers you can verify. **Fix now** here opens the editor without spending AI credits. **Scan resume** still uses a scan when AI is available.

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

**Scan resume** starts the local checks and AI review together. Review the outgoing text before scanning. Personal info sections and hidden lines are omitted, but personal details elsewhere may remain. The daily scan allowance is 1 per guest network or 5 per signed-in account. A backup attempt uses the same reservation. If both services fail, Retouch restores your personal scan. The shared pool of 50 daily requests still counts that attempt. All allowances reset at midnight UTC. When AI is unavailable, the same button runs basic checks.

Each visible experience or project bullet contributes one measurable impact check. Review counts include AI advice and keyword suggestions, which are separate from the local score. Select a section name to jump to its first suggestion. Readiness labels are based on the local score, with Strong starting at 85 and Fair at 65. A perfect score means all local checks passed.

## Optional AI suggestions

Use **Turn notes into bullets** in setup, **Improve summary** or **Retouch this line** in the editor, or **Edit extracted text → Suggest section headings** during import. To tailor a summary or bullet, paste a job description in the review dialog. Missing keywords refer to that passage only. Review the wording and facts yourself. The word checks are conservative and cannot verify meaning. Accepting an editor suggestion makes one undoable edit. For imports, accept and then rebuild sections to review the result before saving.

Only **Generate** sends the displayed source (up to 8,000 characters) and optional job text (up to 4,000 characters) to the Worker and third-party inference services. Remove identifying details first. The Worker stores daily counts under hashed account IDs or guest IP addresses in D1. It does not log prompts. Provider processing policies apply.

Writing suggestions allow 3 attempts per guest network or 10 per signed-in account each day. Failed requests count toward the limit. Writing and scans share a pool of 50 requests per day. Manual edits and exports stay available.

## Optional Google accounts

Follow [Account setup](ACCOUNTS.md) for the local Pages Worker, D1 migrations, Google credentials and free-tier limits. Run `npm run db:local` once, then `npm run dev:accounts` for the combined app and API. The regular Vite server runs the guest app independently.

Signing in moves the guest library, including Trash, to the selected account after verification. For a shared device, check which resumes are present before signing in. Guest and account resumes use separate storage.

In My resumes, open **View profile** in the desktop sidebar or **Profile** in the mobile bottom bar. Use the pencil to edit your Retouch display name. Guest names stay in the browser. Signed-in names are saved to your account. This leaves your Google profile and resume text unchanged. Select the counts to browse resumes, folders or Trash. You can also reopen the last edited resume, access settings and sign out.

## Import and review

Choose **Import my old resume** in setup, drop a file in **My resumes**, or select **Import** in the editor. Retouch reads PDF, DOCX and UTF-8 TXT files up to 5 MB in the browser. The original file stays local. Signed-in users save the reviewed resume to D1. Review each section and correct the fields before saving. For unusual layouts, use **Edit extracted text** to add headings or fix reading order. **Rebuild sections** replaces edits in the draft.

**Save new copy** creates a separate resume in the current folder. In setup, **Use this resume** holds the draft until you choose a template and select **Open my resume**. Cancel discards the current review without adding a resume.

Import extracts text only. It uses common English headings and line patterns, so check dates, wrapped bullets and multi-column layouts. Scans require a text-based copy. DOCX extraction covers the main document body. Images, headers, footers and original styling are omitted.

Processing limits are 100 PDF pages, 100,000 extracted characters, 3,000 lines, 80 sections and 20,000 characters per field. Word archives allow 512 entries and 24 MiB expanded, with an 8 MiB limit per extracted XML part and a 30-second timeout.
