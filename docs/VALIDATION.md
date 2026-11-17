# Validation record

## Console checks — 17 November 2026

Configured `client/.env.local` with the project's public URL and an enabled
publishable key. The file is excluded by the existing `*.local` ignore rule.
The six model tests and lint pass. All 84 asset URLs are served successfully by
the running localhost app with image/font content types. Live signed-out service
requests reach Supabase and are denied by its existing table grants (`42501`).
No learner login was performed, so authenticated reads remain unverified.
Browser commands and expected results are documented in `docs/CONSOLE_TESTS.md`.

## Frontend data and asset foundation — 17 November 2026

- Added profile, world, level, activity, and progress row mappers and connected read services.
- Checked service projections against the live Supabase schema with a read-only query.
- Verified services with a mocked client: camelCase output, active-only activities,
  user/level filters, missing profiles, empty lists, and propagated API errors.
- Verified all 84 manifest asset URLs exist and cover every unique supplied image/font,
  including application builds hosted in a subdirectory.
- Ran the model contract tests, ESLint, and Vite production build successfully on this Mac.
  Vite reports a bundle-size warning for the existing Phaser chunk.

No database records, policies, authentication accounts, original assets, or page
designs were changed. A signed-in browser session and profile loading under that
session still need verification when the login UI is implemented.

## Original scaffold validation

Performed while assembling this ZIP:

- Verified original uploaded ZIP is a React + Vite project, not a custom finished UI.
- Merged existing installed dependency manifests (Supabase, Monaco, Phaser into client).
- Confirmed all 41 authored JS/JSX files parse with Babel's parser.
- Ran ESLint against the updated source with no reported errors.
- Started Node's placeholder backend and queried `GET /health` successfully.
- Checked the resulting ZIP excludes node_modules and secrets.

Not verified during the original ZIP assembly:

- Vite `build` on Apple Silicon. The original ZIP includes macOS-only native
  binaries and this test environment runs Linux; the dependency-bound bundle
  fails here because the Linux-specific optional native binding is absent.
  Run `cd client && npm ci && npm run build` on your Mac to verify locally.
- Actual Supabase login/API requests, because frontend credentials are not included.
- Phaser canvas behaviour in a real browser; use `/dev/scene` on localhost.

Do not interpret a parsed/linted scaffold as confirmation that all features
are implemented or the real UI has been completed.
