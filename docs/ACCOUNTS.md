# Retouch accounts

## Local setup

Use a supported Node LTS release with npm. From the project root run the following commands.

```sh
npm ci
npm run db:local
npm run dev:accounts
```

Open **http://localhost:8788**. The last command builds the frontend and serves it together with the Pages Function. Rebuild after frontend changes. The database lives in the ignored `.wrangler/state` folder. The session endpoint at `/api/session` reports whether Google is configured. Without credentials you can still create and edit guest resumes.

**Use a separate browser profile with disposable resumes for local testing.** Local D1 is confined to this machine. A successful transfer removes the verified guest records from IndexedDB. Deleting local Wrangler state then removes the local account copies. Keep backups before testing with important data.

IndexedDB is tied to the exact protocol, hostname, port and browser profile. Guest resumes from `http://localhost:5173` will not appear on port 8788. To serve the combined build at the original address, stop the Vite server, run `npm run build` and then `npx wrangler pages dev dist --port 5173`. Match the Google origin and callback below to that port. A hosted site cannot access localhost guest data.

## Google sign-in

1. In a Google Cloud project configure an OAuth consent screen. For a testing app, add the intended test accounts. Create a **Web application** OAuth client using the [Google OpenID Connect setup](https://developers.google.com/identity/openid-connect/openid-connect).
2. Register the exact callback `http://localhost:8788/api/auth/callback` for local testing. The app requests only `openid profile`. Use HTTPS for hosted origins.
3. Put these values in `.dev.vars` at the repository root. Replace both example values, leave off the trailing slash on the origin and restart the combined server. Keep this file private and never use a VITE-prefixed secret.

```dotenv
APP_ORIGIN="http://localhost:8788"
GOOGLE_CLIENT_ID="your-web-client-id"
GOOGLE_CLIENT_SECRET="your-web-client-secret"
```

4. Open My resumes and select Continue with Google. To verify sign-out, open My resumes again and choose Sign out. Sign back in with the same identity to retrieve your account documents.

Sessions last seven days. The Worker verifies Google ID tokens against Google’s public keys and stores only a hash of the browser session token. Session and flow cookies use Secure, HttpOnly and SameSite=Lax. Use a browser that supports Secure cookies on localhost. The login flow needs cookies and browser storage.

## Recovery and privacy

- Retouch transfers folders before resumes, including Trash, hidden fields and saved photos. Switching away from the Photo template retains its image in the saved document. Remove an unwanted photo before transferring. Folders with matching names are shared. Conflicting IDs are remapped.
- Each guest item and its migration receipt commit together. A retry reuses the recorded destination. The client checks the destination data and compares the guest snapshot again in an IndexedDB transaction before cleanup.
- If a transfer stops, use **Retry transfer** in My resumes with the original account. If a source or destination changed, Retouch keeps the guest library. Sign out to access the originals. Compare copies before deleting anything. A pending transfer is tied to its original account.
- Account edits are staged in IndexedDB under the account and resume IDs. Reopen the same document under that account to retry. A conflicting revision offers **Save a copy**. Keep the tab open if storage fails. Clearing browser data can remove unsynced edits.
- The editor can continue working during a connection interruption. Opening a cloud library requires connectivity. Refresh My resumes to see other devices’ changes. Retouch does not do simultaneous collaborative editing.

## Preview and production

The live site is [retouchcv.pages.dev](https://retouchcv.pages.dev) on the **Web Apps** account, Pages project **retouchcv**, production branch **main**. The production Google callback is `https://retouchcv.pages.dev/api/auth/callback`. Do not add an individual deployment's temporary URL as the production callback.

The earlier site at https://retouch-41m.pages.dev shares the production database and stays available for existing guest libraries. New releases target retouchcv only. Sign in at the earlier address first to transfer guest resumes, then use the same Google account on the new site. Keep both Google callbacks registered while the earlier site remains in use.

The local binding in `wrangler.toml` is separate from the configured `retouch-preview` and `retouch-production` D1 databases. On a machine with multiple Cloudflare accounts, select Web Apps for this PowerShell session before applying future database migrations or deploying.

```powershell
$env:CLOUDFLARE_ACCOUNT_ID = ((npx wrangler whoami --json | ConvertFrom-Json).accounts | Where-Object name -eq 'Web Apps').id
if (-not $env:CLOUDFLARE_ACCOUNT_ID) { throw 'Web Apps account unavailable' }
```

Apply new migrations first to preview and then to production after testing.

```sh
npx wrangler d1 migrations apply DB --env preview --remote
npx wrangler d1 migrations apply DB --env production --remote
```

Use the Pages dashboard to set the three encrypted values separately in each environment. Keep preview sign-in disabled unless you have a stable preview hostname with its own client and exact callback. Do not expose credentials to untrusted branches. The Worker disables Google sign-in on any origin other than the configured one. Only `/api/*` invokes the Worker. See [Pages configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) and [D1 bindings](https://developers.cloudflare.com/pages/functions/bindings/).

From the project root, run `npm run release` after committing on main. A Pages secret change requires a new deployment. Check `https://retouchcv.pages.dev/api/session` for `"google":true` before testing sign-in.

## Free plan limits

Use the Free plan only. Retouch does not provision infrastructure or enable paid fallback. Limits are shared with other projects in the Cloudflare account. Check the provider dashboards before enabling additional workloads.

| Resource | Free allowance |
| --- | --- |
| [Pages builds](https://developers.cloudflare.com/pages/platform/limits/) | 500 per month |
| [Pages Functions and Workers](https://developers.cloudflare.com/pages/functions/pricing/) | 100,000 requests per day combined, reset at midnight UTC |
| [Worker CPU](https://developers.cloudflare.com/workers/platform/limits/) | 10 ms per HTTP request |
| [D1 usage](https://developers.cloudflare.com/d1/platform/pricing/) | 5 million rows read and 100,000 rows written per day, 5 GB total storage |
| [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) | 10 databases, 500 MB per database, 50 database queries per invocation, 2 MB per row |

Retouch caps a serialized account resume at 1,750,000 bytes to leave room for metadata. Large images count toward this limit. A quota error can pause sync. Keep local edits, use an export as a backup and retry when capacity is available. Local testing does not measure production CPU usage.

## Verification

Run `npm test` for domain and isolated local D1 tests. Run `npm run build` followed by `npm run test:e2e` for browser tests. The account browser test uses a generated signing key, simulated Google endpoints and a temporary D1 database. It requires no real credentials. For only this test run `npx vitest run tests/e2e/accounts.test.ts` after building.
