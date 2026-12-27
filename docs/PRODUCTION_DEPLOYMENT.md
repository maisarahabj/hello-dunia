# Hello Dunia production deployment and UAT

Prepared for the existing `maisarahabj/hello-dunia` repository, production branch `main`, existing Render Free service `hello-dunia-backend`, Vercel Hobby, and the existing Supabase project. This document contains no credentials. Configuration files do not themselves update the hosting dashboards.

## Local preparation results (27 December 2026)

- Frontend: 133 tests passed, lint passed, production build passed.
- Backend: 160 tests passed, including real Java source-analysis regression tests, authentication/role restrictions, tutoring restrictions and the new CORS/preflight tests.
- All three package-lock manifests match their package manifests. The stale root lockfile was corrected; client and server dependency versions were not changed.
- No tracked local `.env` files or generated dependency/build directories were found. A scan comparing release source with the configured local secret values found no matches; no secret values were printed.
- GitHub and Vercel CLI authentication verified. Remote `main` is `0ea2d8b42b40347b6fc6d6e87515fae063892da9`. The latest Journey/Admin implementation remains local and must be included in the approved commit. The actual commit currently deployed by Render still requires Render account inspection.
- No Vercel project exists yet. A probe of the presumed Render health URL timed out, so neither that hostname nor backend availability is certified. Confirm the actual URL through Render account access.
- Local Docker image build has not run because Docker is unavailable; Render must verify the image after approval. Existing large frontend chunk warnings remain.
- No commit, push, hosting settings update, authentication settings change or new deployment has been performed.

## Approval boundary

Do not commit, push, deploy, change Supabase authentication settings, or enable paid resources until the owner approves the deployment plan. Local edits, builds, and tests are preparation. A push to `main` can immediately trigger the already connected Render service, so configure its runtime and environment before pushing. Preserve all currently staged, unstaged, and untracked application changes intended for this release; review the complete snapshot before committing.

## Architecture and exact hosting settings

Render runs only `server/` and `shared/`. Vercel serves the static frontend built from `client/` and imports shared source from the repository. `shared/` has no package manifest or installation step. The backend test suite also imports Vite from `client/node_modules`, so CI installs both packages, while the production backend image installs only server dependencies. Root `npm test` runs client tests only; run server tests separately.

### Existing Render service

Retain `hello-dunia-backend`; do not create a second service from the Blueprint.

| Field | Value |
| --- | --- |
| Service | Existing `hello-dunia-backend` |
| Instance | Free |
| Repository | `https://github.com/maisarahabj/hello-dunia` |
| Branch | `main` |
| Runtime | Docker (change the existing service's runtime/source settings) |
| Root directory | Empty (repository root) |
| Dockerfile path | `./server/Dockerfile` |
| Docker build context | `.` |
| Build command | Dockerfile handles it: `npm ci --omit=dev` inside `/app/server` |
| Start / Docker command override | Empty; Dockerfile runs `npm start` inside `/app/server` |
| Health-check path | `/health` |
| Auto-deploy | After CI Checks Pass, once approved and GitHub Actions checks are enabled |

The existing native Node commands, `npm ci --prefix server` and `npm --prefix server start`, install and start Node correctly, but do not provision the Java JDK required by Boolean, movement, ammo and item-array source analysis. The Dockerfile supplies Node 24 and OpenJDK 17, retains `server/java` and `shared`, runs as an unprivileged user and excludes local environment files. No local Docker installation is required to deploy it on Render.

`PORT` is provided by Render (normally `10000`); do not copy local `PORT=3001` to the dashboard. Production defaults to binding `0.0.0.0`; local development retains `127.0.0.1`. `NODE_ENV=production`, `HOST=0.0.0.0` and a default `PORT=10000` are already in the Dockerfile. Environment variables supplied by Render take precedence over `.env` files. `server/.env.local` is neither committed nor copied into the image.

`render.yaml` describes this existing service and its desired environment; do not create a new Blueprint blindly. Inspect the proposed resource changes before applying or associating it with the existing service.

### Vercel frontend

Create/link one `hello-dunia` project in the authenticated Hobby account after approval. Use the actual assigned production domain; its availability is not assumed.

| Field | Value |
| --- | --- |
| Framework | Vite |
| Root directory | Empty (repository root) |
| Node version | `24.x` |
| Install command | `npm --prefix client ci` |
| Build command | `npm --prefix client run build` |
| Output directory | `client/dist` |
| Production branch | `main` |
| Git repository | `maisarahabj/hello-dunia` |
| Routing | `vercel.json` SPA rewrite to `/index.html`; static files are served normally |

Using the repository root makes `shared/` available without workspaces, duplicated dependencies or an outside-root setting. The root lockfile now reflects the dependency-free root package. Both application lockfiles remain authoritative and are installed with `npm ci`.

The frontend uses `VITE_API_BASE_URL` for every backend request, including execution, progress, tutor, learner analytics and admin CSV downloads. Leave it empty locally to keep the existing Vite `/api` proxy. Production uses the Render HTTPS origin without `/api`. A Vite proxy is development-only. Vercel serves no Java compiler and needs no backend secrets.

## Render environment checklist

Enter secrets directly in Render or transfer them through an authorised API without printing them. Do not commit a filled environment file. Values named “existing” must be reused; do not generate replacements during this deployment.

| Name | Production value or source |
| --- | --- |
| `EXECUTION_PROVIDER` | `onlinecompiler` |
| `JUDGE0_API_URL` | `https://api.onlinecompiler.io/api/judge0` |
| `JUDGE0_API_KEY` | Existing value in `server/.env.local`; OnlineCompiler account |
| `JUDGE0_AUTH_HEADER` | `X-Auth-Token` |
| `JUDGE0_JAVA_LANGUAGE_ID` | `91` |
| `DUNIA_ASSIST_ENABLED` | `true` (also the default) |
| `DUNIA_ASSIST_PROVIDER` | `groq` |
| `GROQ_API_KEY` | Existing value in `server/.env.local`; Groq console |
| `GROQ_MODEL` | `openai/gpt-oss-20b` (current local configuration) |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` |
| `PROGRESS_PROOF_SECRET` | Existing value in `server/.env.local`; must match existing database proof verification |
| `SUPABASE_URL` | Same existing public project URL as `client/.env.local` → `VITE_SUPABASE_URL` |
| `SUPABASE_PUBLISHABLE_KEY` | Same public value as `client/.env.local` → `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `SUPABASE_SECRET_KEY` | Existing modern backend secret from `server/.env.local`; Supabase project API keys |
| `EXECUTION_ALLOWED_ORIGINS` | Actual Vercel production origin, e.g. `https://<assigned-project>.vercel.app`; comma-separate any additional explicitly approved custom origins |

`SUPABASE_SERVICE_ROLE_KEY` is an alternative only if using the legacy service-role key instead of `SUPABASE_SECRET_KEY`; both are unnecessary. Do not use the public `anon` key for admin reads. Do not configure OpenAI or mock mode for this release. No new database, table, schema, role migration or RLS change is required.

The following optional settings retain current code defaults unless custom local values need carrying over:

| Name | Default |
| --- | --- |
| `EXECUTION_TIME_LIMIT_SECONDS` | `5` |
| `EXECUTION_REQUEST_TIMEOUT_MS` | `35000` |
| `EXECUTION_MAX_SOURCE_BYTES` | `16384` |
| `EXECUTION_MAX_STDIN_BYTES` | `4096` |
| `EXECUTION_USER_REQUESTS_PER_MINUTE` | `6` |
| `EXECUTION_GLOBAL_REQUESTS_PER_MINUTE` | `40` |
| `EXECUTION_MAX_CONCURRENT` | `2` |
| `DUNIA_ASSIST_MAX_OUTPUT_TOKENS` | `1500` |
| `DUNIA_ASSIST_TIMEOUT_MS` | `20000` |
| `DUNIA_ASSIST_REQUESTS_PER_MINUTE` | `6` |
| `DUNIA_ASSIST_GLOBAL_REQUESTS_PER_MINUTE` | `60` |
| `DUNIA_ASSIST_DAILY_LIMIT` | `60` |
| `DUNIA_ASSIST_MAX_REGENERATIONS` | `1` |
| `ADMIN_ANALYTICS_EXCLUDED_USER_IDS` | Empty; optionally dedicated test profile UUIDs |
| `ADMIN_ANALYTICS_INACTIVE_DAYS` | `7` |
| `ADMIN_ANALYTICS_COMPILATION_STREAK` | `3` |
| `ADMIN_ANALYTICS_RUNTIME_STREAK` | `3` |
| `ADMIN_ANALYTICS_UNVALIDATED_STREAK` | `5` |

`DUNIA_ASSIST_REASONING_EFFORT` is not sent to Groq. `OPENAI_API_KEY`, `DUNIA_ASSIST_MODEL` and `DUNIA_ASSIST_API_KEY` are not required for Groq. `PORT` needs no dashboard override.

## Vercel environment checklist

Add these to the Production environment before building. Preview builds need their own deliberate environment selection; preview origins are not automatically trusted for backend CORS.

| Name | Source |
| --- | --- |
| `VITE_SUPABASE_URL` | Existing public `client/.env.local` value |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Existing public `client/.env.local` value |
| `VITE_API_BASE_URL` | Verified existing Render service HTTPS origin, without a trailing API path |

These variables are embedded at build time and changing them requires rebuilding. No `SUPABASE_SECRET_KEY`, service-role key, proof secret, runner key or Groq key belongs in Vercel's frontend variables.

## CORS and Supabase authentication

The backend matches complete origins, including scheme, against `EXECUTION_ALLOWED_ORIGINS`. Use HTTPS, no path and no trailing slash. Do not use `*` or trust all `vercel.app` domains. Allowed origins receive CORS headers on API responses, including errors and CSV exports. Preflight permits only GET/POST and Authorization/Content-Type headers. Bearer tokens remain required for protected endpoints; CORS does not grant permissions. Admin access still requires a fresh authoritative `profiles.role` lookup on every request.

After the Vercel production domain is known, request approval to set Supabase Authentication → URL Configuration:

- Site URL: actual Vercel production origin.
- Redirect URLs: actual production origin and `https://<actual-domain>/reset-password`.
- Preserve existing localhost redirect entries for development.

Do not change account roles, delete users, create schemas or reset records. Password login does not require replacing the Supabase project. Email confirmation and recovery flows need the correct redirect allowlist. Email delivery limits/provider configuration must be verified using dedicated test accounts; do not bypass email confirmation for UAT without separate approval.

## Verification before approval

```sh
npm --prefix client ci
npm --prefix server ci
npm --prefix client test
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
git diff --check
```

`.github/workflows/ci.yml` runs the same application checks on pushes and PRs to `main` with Node 24 and Java 17 and no production credentials. A push creates a GitHub Actions run; stay within the existing account's included allowance. No paid build machines or hosting upgrades are needed.

A local Docker build, where Docker is installed, is `docker build -f server/Dockerfile -t hello-dunia-backend .`. Docker is not installed in the current local environment, so the actual image build must be verified on Render after approval. Application tests alone do not prove hosted deployment success.

## Approved deployment order

1. Confirm Render account access, existing service ID, URL, source repository, plan, current deployed commit and settings.
2. Review/approve the code snapshot and release plan, including reuse of existing server credentials in Render, public frontend variables, runtime change and automatic GitHub deployment.
3. Configure the existing Render service and environment, preserving its identity and Free plan. Do not create a duplicate service. Coordinate settings-triggered rebuilds with the approved push.
4. Commit all reviewed release files, push to `main`, wait for CI and the Render Docker deployment, and verify the new deployed commit and `/health`.
5. Create/link the Vercel Hobby project, configure its three public variables and Node version, connect GitHub, set production branch `main`, and deploy. If GitHub app access is required, the owner must authorise it in the browser.
6. Set Render CORS to the assigned Vercel production origin; verify preflight and authenticated API requests from that origin. Add only approved custom domains.
7. Obtain approval for the exact Supabase Site URL/redirect changes, then apply them without touching schemas or existing data.
8. Verify the public application and finalise the UAT URL. Record the production commit and both deployment IDs.

Render's `After CI Checks Pass` setting waits for GitHub checks. Vercel's native Git integration deploys approved changes merged/pushed to `main`; use the passing PR checks as the review gate before merging. Do not promise Vercel waits for the same Render gate automatically.

## Hosted UAT checklist

Use dedicated learner A/learner B accounts and an authorised dedicated admin account; never reset real learner progress or use real accounts to generate test completions. Existing `admin@test.com` must remain unchanged. If dedicated credentials or account creation/confirmation need user authorisation, group the request with the remaining authentication setup. UAT interactions can create real rows; document test UUIDs for optional report exclusion.

- Guest homepage, learner homepage, registration, sign-in, logout and password recovery.
- Direct refresh on `/worlds/W1`, `/activities/L2P2`, `/my-progress` and `/admin` as appropriate.
- W1/W2 Phase 1 interactions and Phase 2 editor, all shared avatar/canvas assets, Monaco workers and Phaser.
- Java success, compiler error, controlled task validation and Java helper-backed activities; do not mark completion without genuine validated interactions.
- Saved progression, completion summaries, achievements and My Coding Journey after refresh.
- Groq conceptual help and gated debugging, progressive scaffolding, solution restriction and graceful service errors.
- Unauthenticated admin API → 401; learner admin API/CSV → 403; admin authorised reports and CSV → 200.
- Learner A cannot retrieve learner B's private journey; backend ignores client-supplied role overrides.
- CORS allows the production origin, rejects an unrelated origin and supports authorised CSV fetches.
- Stop/restart or idle cold start: first request can take substantially longer on Render Free. The frontend keeps pending requests instead of automatically replaying execution/progress POSTs; execution is never duplicated by a retry mechanism. Verify the request resolves or shows its existing retryable error before UAT.
- No UAT feedback form integration was found in the current source; do not claim it is deployed.

The `/health` endpoint is a lightweight liveness check. Its `configured` field only indicates Java provider configuration; it does not verify credentials, Groq model availability, database access or the JDK. Verify these separately after deployment.

## Free hosting limits and rollback

Render Free sleeps after 15 minutes without inbound traffic and can take about a minute to wake. The filesystem is ephemeral. Durable learner progress remains in the existing Supabase project. In-memory caches, rate-limit state and any tutor conversations using the existing memory fallback are lost on restarts; no persistence migration is included. Included instance hours, build allowance and external Groq/runner quotas still apply. Do not add artificial keep-alive traffic or paid services as a workaround.

For a regression, stop further merges and automatic deployment temporarily, record the failing deployment/commit, and select the last healthy deployment in Render and Vercel. Coordinate both releases if the API contract changed. Prefer a reviewed `git revert` of the offending commit followed by CI and normal redeployment; do not force-push or reset other local work. Keep Supabase data and environment secrets intact. Do not revert the required `0.0.0.0` binding or remove the JDK. Restore automatic deployment after verifying the rollback.

References: [Render Docker](https://render.com/docs/docker), [Render runtime changes](https://render.com/docs/native-runtimes), [Render deploys and checks](https://render.com/docs/deploys), [Render Free](https://render.com/docs/free), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
