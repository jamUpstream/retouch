# Developing Retouch

## Run locally

Install dependencies with `npm ci`, then run `npm run dev`. Open the URL printed by Vite.

- `/` opens the landing page.
- `/analyze` checks a resume and offers edits to review in the editor.
- `/start` opens guided setup. Returning guests and signed-in users go straight to the target role. Skip opens a new blank resume in the selected folder and layout. My resumes returns to the library.
- `/resumes` opens My resumes. Use the card options to rename, copy, reorder, move, trash or restore.
- `/settings` controls theme, interface size (Standard, Comfortable or Large), reduced motion, the default template and starting preview zoom. Standard uses the original compact spacing. Settings are stored per browser. Interface size changes the app’s text and spacing independently of resume styling and print dimensions.
- `/editor/:id` opens the live editor. Trashed resumes remain read-only until restored. In Trash, open the resume’s three-dot menu to restore it or choose **Delete permanently**. Confirming permanent deletion removes that resume from this browser and cannot be undone.

## Optional AI setup

For local use, put `OPENROUTER_API_KEY` and/or `GROQ_API_KEY` in the ignored `.dev.vars` file, one KEY=value per line. Use the combined Pages server described in [Account setup](ACCOUNTS.md). For production, select the Web Apps account, run `npx wrangler pages secret put OPENROUTER_API_KEY --project-name retouchcv` and enter the key at the prompt. Repeat for the optional Groq key and redeploy. Never use a VITE_ prefix. Without keys, manual editing remains available.

Writing allows 3 attempts per guest IP or 10 per account daily. AI scans allow 1 per guest IP or 5 per account. Both share a daily pool of 50 attempts, including failed generations. A failed scan moves its reservation into the shared failure count so the personal allowance is restored. Counts reset at midnight UTC. Keep paid billing disabled.

## Verify

Run `npm test` for unit tests. Run `npm run build` before `npm run test:e2e` to test the current production build. Browser checks use Playwright Chromium or installed Google Chrome. Install Chromium with `npx playwright install chromium` if needed.

Run `node tests/e2e/launch.mjs` after building for the responsive and accessibility checks alone. It tests both themes at seven widths from 320 to 2560 pixels with large text and reduced motion, runs axe at 390 and 1440 pixels, and checks that document libraries load on demand. Automated checks cover a subset of accessibility requirements.

Generated builds go to `dist/`. Browser screenshots go to `output/playwright/`. Both folders are ignored by Git.

## Project map

| Path | Contents |
| --- | --- |
| [docs](../docs/) | [Google accounts, D1 and Cloudflare setup](ACCOUNTS.md) |
| [src/main.tsx](../src/main.tsx) | App entry and route selection |
| [src/features](../src/features/) | Landing, onboarding, library and editor screens with their own styles |
| [src/components](../src/components/) | Controls shared by multiple screens |
| [src/domain](../src/domain/) | Resume schema, template choices and library operations |
| [src/layout](../src/layout/) | Visible content, typography, wrapping and page placement |
| [src/import](../src/import/) | File validation, local text extraction and section detection |
| [src/export](../src/export/) | PDF and editable Word downloads |
| [src/storage](../src/storage/) | Guest IndexedDB transactions, account sync and migration |
| [worker](../worker/) | Google sign-in, sessions and account API via [Pages Functions](../functions/api/) |
| [migrations](../migrations/) | D1 schema |
| [src/styles](../src/styles/) | Original tokens, base rules and shared workspace styles |
| [public](../public/) | Static assets shipped with the app |
| [tests](../tests/) | Unit tests and end-to-end browser checks |

## Publish an update

Review your changes and commit them on `main`. Run `npm run release` from a clean checkout with dependencies installed and Git and Wrangler signed in. This tests and builds Retouch, pushes to GitHub, checks the remote commit and deploys to Cloudflare Pages. If deployment fails after the push, fix the reported problem and rerun the command.

The site uses Cloudflare Direct Upload. A plain Git push updates the repository only. For database changes, follow the [migration instructions](ACCOUNTS.md) before deploying dependent code.

### Launch checklist

1. Use Node 24 and run `npm ci`. Install the test browser with `npx playwright install chromium` if Chrome is unavailable.
2. Run `npm test`, `npm run build` and `npm run test:e2e`. The browser suite uses the current `dist/` and runs separately from `npm run release`. Account tests simulate sign-in with a temporary database.
3. Check a phone and a desktop browser with sample data. Try keyboard navigation, pinch zoom, a suggested edit, reload after saving and an export. Use a test account for real Google sign-in and cross-device sync. A live AI scan uses quota.
4. Commit the reviewed files, then run `npm run release`. Keep credentials, test downloads and local databases out of Git.
5. Verify that GitHub main matches `git rev-parse HEAD`. Check the production deployment under **Web Apps → Workers & Pages → retouchcv**. Open the landing page and analyzer directly and check their titles and sharing previews. Verify that `/resumes` loads in a clean browser and offers sign-in.

If a release breaks the app, revert the affected code commit and run the release command again. Check compatibility with the current D1 schema first. Reverting code leaves the database unchanged.
