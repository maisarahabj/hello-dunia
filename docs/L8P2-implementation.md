# L8P2 — Fill Your Item Slots

Status: **implemented and functionally verified**. Report date: 26 December 2026.

## Behaviour

The activity uses the existing active `L8P2` Supabase record and its three hints. It renders the approved Learn and Your Task content, including tables, animal examples, keyboard guidance, sequential objective indicators and exploration instructions.

The initial game contains one heart and two empty indexed slots, with health 45.5%, coins 8 and ammo 100. Arrow keys move/jump and SPACE fires immediately, then every 100 ms while held. Canvas/editor/window focus and document visibility stop held controls appropriately. Pickups update the existing HUD without changing Java array values. Each pickup is collectible once until the next successful Run or Reset Game.

Only one new compulsory objective can be earned per Run: fill, replace, then access. Completion remains saved after later failures, code resets and exploration. After all three objectives, arrays may contain one to five supported values, duplicates and empty strings. No active successor currently exists, so NEXT remains disabled.

## Java bridge and validation

`ItemArraySource.java` uses the JDK compiler API to parse and type-check learner statements. It identifies the array declaration, indexed writes, indexed reads, printed expressions and retrieved local String values. Instrumentation preserves learner source line numbers, including whitespace and comments around indexed operations.

The hidden wrapper executes through the existing configured Java provider. It captures initial/final arrays, executed indexed-write transitions, printed-access provenance and actual console bytes. A per-execution nonce and bounded binary/Base64 frame keep bridge data separate from learner stdout. Browser responses contain only the validated game payload, actual output, feedback and progress; wrapper source and private validation rules stay on the server.

Replacement requires an executed heart-to-coin write at index 0. Access requires a genuinely retrieved index-1 value to reach a print statement, including through a local variable. A declaration rewrite, an unexecuted assignment, an unrelated read or a literal printed after an earlier read cannot earn those objectives. Invalid values/nulls/lengths prevent canvas application. Java compiler/runtime errors remain genuine; out-of-range errors also explain the available indexes.

Cancelled or obsolete Run responses cannot apply a state. Failed execution retains the last valid game. Reset Game cancels a pending Run and restores that last configuration. Reset Code restores the decoded Supabase starter without changing the game or completed objectives. Learner drafts are saved under a learner/activity-specific localStorage key.

The existing signed progress flow stores objective evidence and the latest verified configuration. Its version checks and duplicate-credit checks remain in use. Collection and keyboard actions do not submit Java executions or award completion.

## Existing components and assets reused

- Phase2Workspace, JavaEditor/Monaco, ExecutionResults and diagnostic source maps.
- ActivityPanel, TaskContent, ContentRenderer, Dunia Assist and hint history.
- LearnerLayout, PhaseHeading, dashboard/world navigation and saved-activity services.
- PhaserCanvas and its rendering-density handling; the existing platformer sky, clouds and brick ground.
- Shared Phase 2 avatar loader, armed walking frames, bullet, heart HUD assets, coins and the existing L8 weapon artwork. No generated/replacement artwork.
- The previous movement/jump/tween and shooting patterns, adapted to an independent item-array scene.

## Supabase integration

Read and verified: `starter_code`, `learn_content`, `task_goal`, `task_steps_json`, `task_desc_json`, `game_config`, `validation_rules`, prerequisite, activation and all three hints.

Applied the idempotent patch in `server/sql/l8p2-item-array-progress.sql`: add only `L8P2` to the existing signed progress function's supported activity list. It preserves the signature checks, authenticated user checks, prerequisite enforcement, RLS, schemas and all previous activity support. No activity or hint records were created or changed.

Verified the live signed RPC by saving three objective proofs inside a database transaction, asserting completed status, and rolling the entire test transaction back. No test learner completion or execution attempts were retained.

The approved record's descriptive status metadata was left unchanged. Optional proposed update, limited to `activity_id = 'L8P2'`:

```sql
update public.activities
set game_config = jsonb_set(game_config, '{implementation_status}', '"implemented"'::jsonb),
    validation_rules = jsonb_set(validation_rules, '{implementation_status}', '"implemented"'::jsonb)
where activity_id = 'L8P2';
```

This metadata update is not needed for the activity to run. `is_active` remains true; the prerequisite remains L8P1.

## Verification

- Full frontend suite: 93 passed, 0 failed.
- Full backend suite: 102 passed, 0 failed. Existing activity suites passed.
- Focused execution tests additionally exercise comments/whitespace, equivalent declarations/computed indexes, provenance, runtime/compile errors, unsupported/null values and exploration lengths using real local javac/java.
- Remote provider smoke test: accepted final array `["coin","weapon","coin"]`, actual stdout `weapon\n`, access objective verified.
- Headless Chrome: 19 canvas/content checks passed with no browser runtime errors: initial state, starter, tap/hold/release, editor-focus pause, successful application/reset, movement/jump, every pickup, array immutability, zero-ammo stop, bullet removal, five slots and content/completion presentation.
- Seven additional browser checks passed: the actual Monaco Run button with remote Java for all three objectives, failed-run canvas retention, Reset Game preserving code, Reset Code restoring starter, and draft persistence on reload.
- Browser execution checks used an isolated session fixture and intercepted HTTP responses generated by the real execution service. Production login was not bypassed or modified. Production persistence was verified separately through the rollback-only live RPC test.
- `npm run lint`, `npm run build` and `git diff --check` passed. Build retains the existing bundle-size advisory for Phaser/Monaco.
- No dependencies were added. Temporary browser harness files were removed.

Machine-readable browser evidence: `docs/l8p2-verification.json`.

## Files created

- `shared/itemArrayContract.mjs`
- `server/java/ItemArraySource.java`
- `server/src/activities/itemArrayExecution.js`
- `server/sql/l8p2-item-array-progress.sql`
- `server/tests/fixtures/l8p2.json`
- `server/tests/itemArrayExecution.test.js`
- `server/tests/itemArrayProgress.test.js`
- `server/tests/itemArrayAssist.test.js`
- `client/src/worlds/world-2/level-8/phase-2/ItemArrayScene.js`
- `client/src/features/learning/components/ItemArrayCanvas.jsx`
- `client/tests/item-array.test.js`
- `docs/L8P2-implementation.md`
- `docs/l8p2-verification.json`

## Files modified

- `server/src/activities/javaAnalysis.js`: registers the compiler helper.
- `server/src/app.js`: activity execution/progress routes and array runtime feedback.
- `server/src/services/learningProgress.js`: sequential saved objective evidence.
- `server/src/assist/answerProfile.js` and `responseGuard.js`: array-specific answer protection without changing the AI provider.
- `client/src/app/App.jsx`: activity route.
- `client/src/features/editor/executionClient.js`: authenticated snippet endpoint.
- `client/src/models/activityModel.js`: decodes the stored L8P2 starter.
- `client/src/features/learning/components/Phase2Workspace.jsx`: state application, draft storage, Reset Code and save feedback.
- `client/src/features/learning/components/ActivityPanel.jsx`, `TaskContent.jsx` and `ContentRenderer.jsx`: title, completion and locked-step presentation.
- `client/src/pages/Phase2PreviewPage.jsx`: scene/progress integration and existing-successor navigation.
- `client/src/pages/WorldLevelsPage.jsx`: makes the implemented phase selectable when unlocked.
- `client/src/styles/phase2.css`: existing-theme reset buttons and locked-step presentation.

Existing staged work was preserved. L8P1 code/content and previous activity requirements were not changed.

## Configuration and practical limits

Use the project's existing frontend Supabase settings, backend Java provider credentials and progress proof secret. The backend requires a Java 17+ JDK, including `javac`, as existing compiler-analysis activities already do. No additional installation is required in this workspace.

The verified grammar covers this activity's beginner array declarations, indexed reads/writes, computed indexes, basic local variables/expressions, print/println and array length. Advanced classes, arbitrary library calls and other unsupported source shapes receive actual Java execution feedback but cannot apply a game payload or earn credit. This is an operation-verification boundary, not a simulated Java runner.

Code drafts persist in the current browser; objective completion persists through Supabase across sessions/devices. Clearing browser storage removes the draft but not saved completion. A complete production sign-in-to-lesson browser journey was not automated with a real learner's credentials; authenticated middleware regression tests and live rollback-only persistence checks cover those boundaries separately.

## Manual test steps

1. From the repository root, run `npm run dev`. Sign in with a learner who has completed L8P1. Open World 2 → Arrays → Phase 2, or `/activities/L8P2`.
2. Confirm the starter is exactly `String[] items = {"heart", "", ""};`, the canvas has indexes 0–2 with only one heart, and HUD values are 45.5%, 8 and 100.
3. Click inside the canvas. Test Left/Right and Up. Tap SPACE once, hold it, release it, then focus Monaco while firing. Firing should stop on release or loss of focus and at zero ammo.
4. For Step 1, change the declaration to `String[] items = {"heart", "weapon", "coin"};` and Run. Confirm all three sprites and only the first objective complete.
5. Before completing Step 2, try changing only the declaration to two coins. It must not complete the objective. Restore the Step 1 declaration, append `items[0] = "coin";`, then Run. Confirm the first sprite becomes a coin and Step 2 completes.
6. Before completing Step 3, append `System.out.println("weapon");`. It must not complete the objective. Replace it with `System.out.println(items[1]);` and Run. Confirm actual console output `weapon`, Step 3 completion and free exploration.
7. Test each pickup. A heart adds 10 health points (capped at 100), a weapon adds 10 ammo (capped at 100), and a coin adds 1 coin. Collected sprites disappear once. Items in the Java source remain unchanged.
8. After a valid run, try an unknown item, a null element, a syntax error and `items[99]`. Confirm clear feedback, genuine Java diagnostics where applicable, and the previous canvas remains intact.
9. Use RESET GAME: code and completion remain, while the last valid items/player/HUD are restored. Use RESET CODE: the original starter returns and completion remains. Reload: saved objectives and this browser's code draft remain.
10. In exploration, test one through five elements, duplicate/empty values, `items[0] = items[1];` and `System.out.println(items.length);`. Six elements must be rejected without changing the last valid game.
11. Check Learn, Your Task, all three hints and Dunia Assist. Confirm explanations remain about arrays and that solution requests do not produce the complete activity code. NEXT remains disabled while there is no existing active successor.
