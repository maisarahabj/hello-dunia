# Conditional Traffic Controller — L6P1

Implemented inside the existing Hello Dunia app using the supplied screenshot as
the primary visual reference, Figma export coordinates, original board and car
assets, and the confirmed t3.xlsx content. No replacement images were generated.

## Opening localhost

From the repository root run `npm run dev` (or `npm run dev:client` for this visual
activity alone). Sign in at http://127.0.0.1:5173/login, then open:

- http://127.0.0.1:5173/dev/activities/L6P1 — development-only preview; no progress writes.
- http://127.0.0.1:5173/activities/L6P1 — normal learner route with existing access rules.

L5P2 exists as an inactive placeholder. Learners without stored access/completed
prerequisites remain blocked; no learner progression was altered to make this
preview available. L6P2 remains inactive, so the Phase 2 button stays disabled.
The Java runner is not needed for this activity.

## Files created

- `client/src/worlds/world-2/level-6/phase-1/Phase1Scene.js` — Phaser movement, events and lifecycle cleanup.
- `client/src/worlds/world-2/level-6/phase-1/trafficLogic.js` — ordered conditional evaluation, routes and branch credit.
- `client/src/features/learning/components/TrafficWorkspace.jsx` — selectable cars, checkpoint pseudocode and background completion saving.
- `client/src/styles/traffic.css` — screenshot layout and scoped activity styling.
- `client/tests/traffic.test.js` — routing, branch states and distinct endpoint-credit tests.
- `supabase/sql/l6p1-content.sql` — applied idempotent curriculum/hint upserts.
- `supabase/sql/l6p1-completion.sql` — applied scoped completion functions.
- `supabase/sql/l6p1-completion-test.sql` — rollback-only database checks.
- `supabase/review/l6p1-{before,after,workbook-normalized}.json` and `L6P1-VERIFICATION.md` — data preparation evidence.
- This implementation report.

## Files modified and components reused

Updated `app/App.jsx`, `pages/ActivityPage.jsx`, `pages/WorldLevelsPage.jsx`,
`game/sceneRegistry.js`, `lib/assets.js`, `main.jsx`,
`features/learning/components/ActivityPanel.jsx`, `ContentRenderer.jsx`, and
`services/progressService.js`.

Reused LearnerLayout, PhaserCanvas/createGameConfig, ActivityPanel and its
existing Dunia Assist placeholder, ContentRenderer, WorldTray, useDashboard,
loadLesson, ordered Supabase hints and the existing hint popover/navigation.
General activity behavior stays intact. Java snippet highlighting renders React
text spans and retains the existing structured-content contracts.

World 2 source scaffolds were renamed to level-5–8 to match the user's assets.
Updated their README files and `docs/ARCHITECTURE.md`, `DATA_MODELS.md` and
`PROJECT_TREE.txt`. No runtime references to the old World 2 paths existed.
The user's existing uncommitted asset folder changes were preserved.

## Supabase changes and verification

Project reference matched the app configuration. Updated existing L6P1 with all
16 workbook fields, preserving L5P2 as its prerequisite and starter_code as SQL
NULL. Inserted nine missing hints for L3P1, L3P2 and L6P1. Twelve L1/L2 hints
and W2 levels already matched. Full readback matched the prepared payload,
including native JSONB objects/arrays and all 21 supplied hints in order.

The browser previously had SELECT-only progress access and no completion write
service. Added a minimal write boundary rather than granting table writes:
`public.complete_l6p1(text[])` is a security-invoker wrapper over an authenticated,
fixed-activity helper in non-exposed `hello_dunia_private`. The helper requires
auth.uid(), enforces prerequisites, uses live validation_rules for required
branches/score, and serializes duplicate requests before updating the existing
unique learner/activity progress record. Previously completed records remain
unchanged. No service-role key was added to the app. RLS and table write grants
remain unchanged; anonymous callers cannot execute these functions.

Database checks executed on the connected development project inside rolled-back
transactions: absent identity rejected, unmet prerequisite rejected, repeated
else colours rejected as incomplete, four distinct branches saved score 100,
and repeat completion preserved completed_at/attempts_count. Also tested the
wrapper under the authenticated role and verified its prerequisite denial.
Counts remained 2 profiles, 48 progress records and 16 execution attempts.

Endpoint arrival reports are client attestations for this deterministic visual
exercise, not independently verified animation telemetry or Java compilation.
The normal UI submits only after all four animations finish. No Java execution
attempts are fabricated. Production anti-tamper telemetry is outside this change.

Security advisors showed no new findings. The existing
[disabled leaked-password protection warning](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
was present before and after these changes; auth settings were not changed.

## Mechanics and checks

Selecting a car updates the variable, computes one shared routing result,
visits each checkpoint up to the first match, shows the current pseudocode
condition, pauses at each check for 1.5 seconds, and disables selection while moving.
A failed check returns along the new board route before approaching the next one.
A match enters its lane and travels to the common endpoint. Only endpoint
arrival records distinct branch credit. Red/orange/white/purple/pink share the
else branch. All four branches complete the activity with score 100. Exploration
continues after completion; retries cannot create duplicate progress rows.
Reduced-motion preference shortens movement but preserves the 1.5-second checks. Scene shutdown removes listeners,
timers and tweens. Tab changes do not remount the scene or reset exploration.

- `npm test`: 45/45 passed, including all eight colour routes, skipped conditions,
  endpoint-only credit, repeated else colours and common route convergence.
- `npm --prefix server test`: 28/28 passed, including existing real-Java health tests.
- `npm run lint`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- Headless Chrome inspected the local UI at 1128×734, 1440×900 and 768×1024.
  Browser checks used intercepted auth/data fixtures based on the verified live
  curriculum, not credentials or permanent learner writes. All eight selections,
  busy controls, displayed variable/states, default Your Task tab, tab switching,
  repeated branch credit, hint order, no panel overlap,
  preview write isolation and locked normal route were checked.
- A browser completion fixture verified one RPC after four arrivals, no repeated
  award during continued experimentation, and restored completed status on reload.
  Live database persistence was tested separately with rollback as described above;
  no real-account browser completion was submitted.
- No browser page errors or failed asset requests occurred in the successful checks.

## Reference decisions and remaining dependencies

No supplied assets are missing. Used real asset filenames instead of the export's
placehold.co URLs. The revised TV displays a short, coloured pseudocode snippet for the current
checkpoint (as requested on 2026-12-13). Learn continues to explain real Java
String.equals(). Removed the full TV listing, enlarge button, trail and visible
branch/completion counters; internal completion and persistence are retained.
Added a shared PhaseHeading to both Phase 1 and Phase 2 pages, showing the actual
world and global level number beside the phase badge. The homepage is unchanged.
The existing app shell was reused, not rebuilt from the export.

Normalized extra literal quote/newline escaping in L6P1's workbook strings while
retaining its content/configuration. Pending implementation metadata in the workbook
configuration was retained as supplied; it does not control scene availability.
The task panel presents four exploration steps and a separate completion note;
it says complete Phase 1 instead of promising an unavailable Phase 2 unlock.

L5P2 and L6P2 remain unfinished/inactive. Existing Dunia Assist is still its honest
connection-coming-soon implementation. Neither was invented as part of this task.

## Rendering and route revision — 2026-12-13

Uses `isometric_board_new.png` at its original 3086 × 2593 aspect ratio; its arrow
is already baked in, so the separate overlay was removed. Picker moved right to
avoid hiding that arrow. Source sprite fronts were visually inspected in both
left/right files. Every segment selects the sprite using actual horizontal
travel direction, including returns from failed checks.

The old render path shrank high-resolution source textures using nearest-neighbour
filtering onto an 851 × 757 canvas. L6 now renders a 1702 × 1514 canvas at the same
CSS size, with camera zoom 2 and smooth texture/browser downscaling. Picker images
also use normal browser filtering. This retains source detail on high-density
screens and avoids uneven dropped pixels. The original pixel-art files were
preserved; no images were regenerated or altered. Homepage and other scenes retain
their existing renderer settings.

New unit tests check sequential checkpoint order, skipped later checks, 1500ms
pauses, direction selection and common endpoint convergence. No database content,
progress, policies or schema changes were needed for this visual revision.

Revision browser verification used isolated Supabase fixtures and checked all eight
colours against the new route, checkpoint order and pauses, both sprite directions,
TV snippets, busy controls, hidden counters, hint access and resized layouts.
Shared headings were verified on L1P1/L1P2, L2P1/L2P2, L3P1/L3P2 and L6P1.
No browser page errors or missing asset requests occurred in those checks.
