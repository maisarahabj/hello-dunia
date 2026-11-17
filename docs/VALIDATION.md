# Validation record

## L1P1 and world-level navigation — 17 November 2026

- Verified live L1P1 lesson fields, game configuration, validation rules, and three
  ordered hints through read-only queries. Browser lesson requests omit validation rules.
- Added six timing/message/text-formatting tests; all 16 tests pass.
- Lint and the production build pass with the existing Phaser chunk-size warning.
- Isolated browser checks pass for three completed-world replay controls, world
  selection, direct Intro & Output routing, Learn/Task data, numbered steps,
  rapid hint paging, AI placeholder and tab-state retention.
- Browser checks cover whitespace/length rejection, duplicate accepted prints,
  two visible bubbles, timed upward movement and expiration, open/closed mouth
  cycles, walking/talking interruption, and fresh-attempt Phase 2 reset.
- Activity tabs fit the viewport at 1512×982, 1366×768, and 1024×720.
- Phase 2 navigates to an explicit preview page. It is not yet a Java workspace.
- No REST write requests occurred during the fixture browser checks; no actual
  account/progress records or policies were modified. New completion persistence
  remains deferred while the UI interaction is reviewed.

The supplied screenshots were used because the Dev Mode URL returned the same
Figma Starter MCP quota error. See `docs/L1P1.md` for implementation boundaries.

## Viewport, Skills, and walking revision — 17 November 2026

- Ten unit tests, ESLint, and the production build pass; the Phaser chunk warning remains.
- Isolated browser tests pass at six screen sizes, including short desktop and
  narrow viewports: no document horizontal/vertical overflow, all twelve skills
  visible below the header to the screen bottom, and no Skills scrollbar.
- Both help tabs wrap and contain all child cards without internal overflow.
- Mixed fixture progress verifies completed, incomplete, and locked SVG icons.
  The progress bar reflects the fixture API's changed completion count after reload.
- Walk cycles advance through multiple frames, stop on arrival, retain facing,
  and preserve scaled click coordinates and wall rejection.
- All 32 derived animation frames match their APNG source pixels exactly.
- Login/session/logout regression checks pass with zero browser runtime exceptions.
- Figma refused access to the new sidebar frame due to the Starter MCP limit;
  the sidebar uses the PDF reference and user requirements. Its exact new-frame
  measurements could not be independently verified.

All API browser tests use an isolated fixture. No real accounts or remote data changed.

## Login and Figma homepage — 17 November 2026

- Ten unit tests pass, including eight facing directions, walkable tile bounds,
  all-phase completion, and inactive-content availability.
- ESLint and the Vite production build pass. The existing Phaser chunk-size
  warning remains.
- Isolated Chrome checks pass with fixture Supabase responses: protected route,
  incorrect/correct password UI, session reload, logout, both tabs, world tray,
  inactive-world actions, Skills drawer, movement/facing, and wall rejection.
- Verified that the greenhouse scales exactly once and floor clicks remain
  aligned at both 1512px and 1024px viewport widths.
- Verified one mounted canvas, loaded visible image assets, local fonts, and
  zero browser runtime exceptions during the complete interaction test.
- Auth tests use an isolated fixture API. A real test-account login remains
  unverified until the learner enters their password locally.

See `docs/HOMEPAGE_UI.md` for the remaining exact guide-icon asset and XP/data
differences from the Figma example. No remote records or policies changed.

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
