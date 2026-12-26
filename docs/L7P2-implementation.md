# L7P2 — Control Your Ammo and canvas activation

Implemented and activated on 25 December 2026. The approved screenshot is the canvas reference. No Git operations, new dependencies, duplicated records or asset replacements.

## Canvas and activation

The armed avatar uses `assets/shared/characters/avatar/gun/right_gun.png`, stands centred on the existing platform and faces right. Health stays at 45.5%, coins at 8 and initial ammo at 100. The HUD has `ceil(ammo / 10)` weapon icons: 100–91 rounds show ten, 90–81 show nine, and zero shows none. The existing weapon artwork is displayed through an SVG viewBox that removes transparent padding without changing the original PNG. Bullets use the supplied shared bullet image, follow the avatar position and facing direction and are removed off-screen.

L6P2, L6P202 and L7P2 now share the approved activation reminder: “CLICK TO ENABLE / KEYBOARD CONTROLS”, `pixel.ttf` as Press Start 2P, 1.65 line height, subtle dark outline/shadow and a 40% black overlay over the game area. It appears when a successful run prepares controls, hides on canvas focus and returns on blur. Stop remains accessible. The component is reusable for L8P2 when that activity is implemented; no L8 implementation or activation was added here.

No canvas objective checklist was added. Existing Your Task step numbers indicate completed ammo tasks. The canvas footer contains Stop only. Reset Code remains in the editor footer. The L7P2 editor reserves two thirds for code and one third for the Java console. Existing rendering quality settings are preserved.

## Actual Java and firing

The learner statements are sent unchanged to the authenticated activity endpoint. The backend supplies Main internally; the editor does not display the wrapper. Older complete-source API requests remain supported. A cached trusted JDK compiler helper parses and type-checks source, checks the firing guard and identifies the actual for/while/do-while loop, ammo update and output statement. Source-position instrumentation captures initial/final ammo, Boolean state, iteration count, each executed ammo value and console output from one real remote Java execution per Run.

The supported subset is main-body statements with integer ammo, a Boolean firing variable, its if guard and one loop whose block updates ammo and then prints it. Arithmetic loop conditions, counter updates, `ammo--`, `--ammo`, compound assignments and assignments referencing ammo are supported, with actual runtime decrement validation. Extra methods, nested control flow, unrelated output/loops and other unsupported program shapes receive explicit feedback and genuine compiler execution without a firing sequence. Inline decrement inside println is outside this subset; the documented separate update/print form is supported.

Runtime verification requires each output to match the actual updated ammo and decrease by one, with initial/final ammo in range and no more than 100 events. Hardcoded sequences and unrelated loops cannot create playback. Iteration guards, remote timeouts and output limits bound execution. A nonce-bound binary frame separates trusted runtime state from ordinary stdout.

SPACE immediately consumes one verified value and generates one bullet. Holding repeats every 100 ms; native key repeat is ignored. Release and canvas/window blur pause firing. Another press resumes remaining values. Every shot synchronises ammo, weapon icons and revealed Java console output. No compiler request occurs per shot. Empty ammo shows “Out of ammo!”; a valid partial sequence ending above zero shows “Loop finished.” After a successful Run, held Left/Right arrows move the avatar and held Up jumps, using the supplied left/right gun and walking frames. Key release and blur clear held inputs; Stop restores the centred, grounded avatar.

## Tasks, resets and progression

Compulsory tasks proceed for → while → do-while. The learner replaces the loop manually; code is never automatically replaced between tasks. Each task requires a successful verified 100-value countdown and complete observed firing playback. Execution alone does not award completion.

Existing learning evidence stores the trusted ammo configuration and completed mission IDs. A finished-playback event must match that configuration, its complete 100-value sequence and a valid elapsed duration; the server enforces mission order. Completed tasks survive resets, errors, later runs and sessions. Finishing all three earns the configured 100-point completion and enables Next without automatic navigation.

Successful Run prepares fresh verified ammo. Failed Run and code edits disable firing. Reset Code restores the original for-loop starter. Stop cancels playback and clears firing controls until a successful Run. Free exploration after completion supports initial ammo 0–100, partial countdowns, false firing conditions, zero iterations and a single do-while iteration when its condition is initially false with positive ammo.

L7P1 Next enters L7P2 once it is active, and L7P2 Next enters the existing active L8P1. Existing prerequisites, including L8P1’s historical prerequisite, were intentionally not changed. No historical learner progress rows were edited or reset.

## Supabase and assistance

Read and reused the existing L7P2 activity and all three hints. Migration `l7p2_verified_ammo_playback` extends the existing signed-proof RPC allowlist and observation-save guard to the trusted ammo configuration, then marks L7P2 active/implemented. No new tables, RLS/auth changes, duplicate activities or hints.

Post-release verification confirmed activity ID, sequence, prerequisite, starter code, task/Learn JSON and three hints were preserved exactly. The existing content renderer and Dunia Assist are reused. A focused response guard also withholds complete while/do-while solutions disguised with renamed variables.

Security advisors returned the existing private signing-table policy notice ([reference](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)) and disabled leaked-password protection ([reference](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)). Neither setting was changed.

## Verification and limits

- Client suite: 86 tests passed.
- Full backend suite: 92 tests passed.
- Additional focused ammo and Assist checks: passed, including withholding renamed loop solutions.
- Lint and production build passed; existing large Phaser/Monaco chunk warnings remain.
- Actual local Java tests covered all three loop types, equivalent decrements, wrong task order, hardcoded output, compile/runtime failures, iteration limits, invalid ammo, partial/zero results and false conditions.
- Configured remote Java provider verified initial ammo 100, final ammo 0 and 100 real outputs. No learner data was written by this check.
- Authenticated HTTP dispatch checked full-program execution, suppression of output before playback and the ammo completion route.
- Browser with real Monaco/Phaser: inspected screenshot alignment, font/dimming, focus, tap/hold/release/resume, icon counts, console synchronisation, code-edit invalidation, Reset Code, all three full shooting tasks, Stop, completion after refresh and Next to L8P1. A reload timing race in the test harness was resolved by checking the settled page.
- The previously interrupted Switch hold/default/Stop/rerun check also passed with the new overlay. Its temporary review files were removed.

Browser progress used isolated session-storage/auth fixtures. Server persistence/version/order logic was tested separately; a real signed-in learner's full end-to-end flow was not exercised. Completion relies on browser-observed playback evidence tied to a server-verified run and timing checks, consistent with the existing interaction-progress architecture.

## Files created or modified

Client/shared:
- `client/src/features/learning/components/AmmoCanvas.jsx`
- `client/src/features/learning/components/CanvasActivation.jsx`
- `client/src/features/learning/components/MovementCanvas.jsx`
- `client/src/features/learning/components/Phase2Workspace.jsx`
- `client/src/features/learning/components/ExecutionResults.jsx`
- `client/src/features/learning/components/ActivityPanel.jsx`
- `client/src/features/learning/components/TaskContent.jsx`
- `client/src/features/learning/components/ContentRenderer.jsx`
- `client/src/worlds/world-2/level-7/phase-2/AmmoScene.js`
- `client/src/game/phase2Avatar.js`
- `client/src/styles/phase2.css`
- `client/src/pages/Phase2PreviewPage.jsx`
- `client/src/pages/OperatorsPage.jsx`
- `client/src/app/App.jsx`
- `client/src/features/editor/executionClient.js`
- `shared/ammoContract.mjs`

Backend/database:
- `server/java/AmmoSource.java`
- `server/src/activities/ammoExecution.js`
- `server/src/activities/javaAnalysis.js`
- `server/src/app.js`
- `server/src/services/learningProgress.js`
- `server/src/diagnostics/executionFeedback.js`
- `server/src/assist/answerProfile.js`
- `server/src/assist/responseGuard.js`
- `server/sql/l7p2-ammo-progress.sql`
- `server/sql/l7p2-ammo-release.sql`

Tests/docs:
- `client/tests/ammo.test.js`
- `client/tests/array-board.test.js`
- `server/tests/ammoExecution.test.js`
- `server/tests/ammoAssist.test.js`
- `server/tests/learningProgress.test.js`
- `server/tests/fixtures/l7p2.json`
- This report and `IMPLEMENTATION_PROGRESS.md`.


## Follow-up fixes — 25 December 2026

Removed Reset Game and the floating raw `invalid-interaction RETRY` banner. Genuine save failures use the existing console with readable feedback; run-specific failed ammo events are not retained for obsolete retries. Partial/free exploration no longer posts a compulsory completion event. Full, verified playback accepts rapid manual taps without an artificial 9.8-second minimum; configuration identity, exact shot count, verified sequence, mission order and signed persistence remain enforced.

Browser verification covered the 2:1 editor split, held movement and repeated jumping, release/blur, moving while firing, Stop/restart, partial exploration and completion after 100 rapid taps. Browser rendering uses real Monaco/Phaser with isolated fixture state; persistence is checked separately by server tests.

L7P1 retains Java counter semantics. A strict `< 5` loop visits 0–4 and leaves the updated counter at 5; a decreasing `> 5` loop visits 10–6 and leaves 5. The configuration label now asks when the loop should continue. The initial do-while body does not claim an already evaluated true condition. All 4,356 supported configurations were compared with compiled Java, including final counters, visited values, post-check order and capped loops. No Supabase changes were needed for these fixes.


The later approved Phase 2 statement-editor change and L7P1 scoreboard presentation are documented in `docs/phase2-statement-editors.md`.
