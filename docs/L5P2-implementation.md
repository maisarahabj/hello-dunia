# L5P2 — Booleans Phase 2

Implemented `/activities/L5P2` in the existing Phase 2 layout. Monaco, the results
panel, hints, Dunia Assist, HUD and platformer background remain the existing
components. The starter contains only `boolean hasWeapon = false;`. Your Task,
Learn and the three hints come from the existing Supabase records; Expected Outcome
is not rendered. The workbook's L5P2 row is a pending placeholder, so the current
Supabase record supplies the lesson content.

## Execution and progression

`server/java/BooleanSource.java` uses the installed JDK compiler AST and semantic
types to find supported declarations. It parses and analyses source locally but
never executes learner bytecode locally in production. Only primitive boolean
variables are accepted for the three supported bindings. Final values are reported
by actual Java through the existing backend/provider pipeline; AST expressions
are never evaluated in JavaScript. Optional defaults are arguments to the final
state reporter only when undeclared, so no duplicate declarations are inserted.
Unsupported instrumentation constructs still run uninstrumented for genuine Java
feedback and cannot alter the canvas or complete the task.

The final frame is bound to its execution. Failed runs retain the previous scene.
Stop aborts the request immediately, clears its identity and restores initial
visuals; late responses cannot overwrite a new run or unlock its editor early.
Completion persists through exploration and errors. Next stays available after
saved completion and navigates only when clicked, to `/activities/L6P101`.

The stationary avatar prioritises lying, sitting, equipped, standing without
mutating the Java values. Runtime texture normalisation accounts for the weapon
PNG's larger resolution and transparent padding. Every pose uses the same sprite
scale and ground coordinate. Death drains current health to zero over 1000 ms;
new successful runs cancel previous animation. Living restores 45.5%, coins stay
at 8, and numeric health and heart masks use the same state.

## Files added

- `shared/booleanContract.mjs`
- `server/java/BooleanSource.java`
- `server/src/activities/booleanSource.js`
- `server/src/activities/booleanExecution.js`
- `client/src/game/phase2Avatar.js`
- `client/src/worlds/world-2/level-5/phase-2/BooleanScene.js`
- `client/src/features/learning/components/BooleanCanvas.jsx`
- `client/tests/boolean-phase2.test.js`
- `server/tests/booleanExecution.test.js`
- `server/tests/booleanPhase2Progress.test.js`
- `server/tests/booleanAssist.test.js`
- `server/tests/fixtures/l5p2.json` (private test fixture, original inactive record)
- `supabase/sql/l5p2-release.sql`
- `docs/L5P2-implementation.md`

## Files modified

- `server/src/app.js`: authenticated L5P2 execution/progress endpoints.
- `server/src/services/learningProgress.js`: support the existing L5P2 ID.
- `server/src/assist/answerProfile.js`: support declaration rules without
  arithmetic-only fields; keep direct activity answers blocked.
- `client/src/app/App.jsx`: L5P2 route.
- `client/src/features/editor/executionClient.js`: submit L5P2 snippets unchanged.
- `client/src/features/learning/components/Phase2Workspace.jsx`: verified boolean
  states, immediate cancellation and stale-response protection.
- `client/src/pages/Phase2PreviewPage.jsx`: Boolean canvas, Stop and progression.
- `client/src/pages/OperatorsPage.jsx`: L5P1 proceeds to L5P2.
- `client/src/pages/WorldLevelsPage.jsx`: expose implemented L5P2.
- `client/src/features/learning/components/ActivityPanel.jsx`: L5P2 Boolean icon.
- `client/src/worlds/world-1/shared/avatarStatsScene.js`: shared avatar in L3/L4 P2.
- `client/src/worlds/world-1/level-2/phase-2/Phase2Scene.js`: shared avatar and
  supplied four-frame directional walking sheets in L2 P2.
- `IMPLEMENTATION_PROGRESS.md`: record the completed implementation.

All rendered Phase 2 avatars now use `assets/shared/characters/avatar/`. L1's
existing avatar references were already within that family. Original PNGs were
not edited or removed. No Git commands were used.

## Supabase changes

Applied migration `enable_l5p2_boolean_player_states` using the release SQL:

- Activated the existing `L5P2` record and marked game/validation implementation
  status as implemented after implementation tests passed.
- Preserved ID `L5P2`, prerequisite `L5P1`, sequence `2`, score `100`, content and
  all three existing hint records.
- Resolved the four supplied sprite paths in `game_config.player.sprite_assets`.
- Added only L5P2 to the existing private signed-proof activity allowlist, retaining
  its authentication, signature checks, concurrency handling and progression.
- No new tables, duplicate activities or learner progress resets.

Read-back queries verified active status, metadata, score, hidden Expected Outcome,
three hints and progress-function compatibility. Security advisor findings did not
change (the observation timestamp changed). Existing project-wide Auth password
protection settings were not altered; [Supabase's existing advisory guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Verification

- **72 client tests passed**, including all eight priority combinations, immutable
  Java values and exact authenticated snippet submission.
- **74 backend tests passed** in the full suite, including real local javac/java
  runs for all eight combinations, optional defaults, declared `var` inferred as
  primitive boolean, reassignments, expressions, comments/string lookalikes,
  wrong types, missing variables, compiler/runtime failures, completion persistence
  and 100-point saving through isolated authenticated route fixtures.
- After the help compatibility fix, **17 targeted assist tests passed**, including
  the new Boolean profile test and all existing assist regressions.
- **One live call to the existing configured Java provider passed**: actual
  compilation/execution, verified final states and compulsory validation.
- Actual page/Monaco/Phaser browser checks passed using isolated Supabase and
  execution-response fixtures: starter, all eight states, constant pose scale and
  ground, fixed coins, numerical/heart sync, death to zero, new-run cancellation,
  alive restoration, Stop during health animation and pending execution, stale
  reply while a newer run is pending, code preservation, reentry reset, saved
  completion/Next persistence and Next destination.
- Browser checks also passed for L2 keyboard walking and L3/L4 previews. All avatar
  network resources came from the shared avatar family.
- Lint and production build passed. The existing large-bundle warning remains.

Browser tests did not use a real learner's authenticated session or write test
attempts/progress into Supabase. The live provider test did not write learner data.
Temporary review pages were removed after testing.

## Assets and runtime requirements

No missing pose assets or unresolved implementation blockers were found. Runtime
source analysis requires a **Java 17+ JDK** on the backend. JDK 25 is installed and
was verified here. If unavailable in another deployment, the backend returns an
explicit source-analysis-unavailable error rather than guessing declarations.
