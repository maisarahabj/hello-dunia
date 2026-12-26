# L6P202 Switch Statements

Implemented and activated on 25 December 2026. The L6P2 canvas checklist was removed. Future activity canvases must not receive additional objective checklists; completion is tracked internally and instructions remain in Your Task.

## Interface and mechanics

L6P202 reuses L6P2's Monaco/output workspace, platform, shared avatar family, Retina rendering, HUD, coordinate display, Run/Stop, hints and Dunia Assist. It starts with fresh coordinates. Approved starter code, structured tasks, Learn content and all three hints are loaded from Supabase. The approved HUD stores 8 coins and 45.5% health.

Switch uses one action per physical arrow press, including Down; held-key repeat is ignored. L6P2 retains the previously requested hold-to-move behavior. Both use the existing 180 ms horizontal animation, grounded jumps, boundaries and Stop cancellation. Failed/stale executions retain the last successful controls and position. Successful runs compare coordinate initializers against the previous successful configuration; speed/jump changes preserve position.

Executed case feedback appears in the existing Java console. There is no new objective overlay or canvas checklist. Removing break executes genuine Java fall-through. The verified final displacement is applied once, including a zero net result, without inventing intermediate movement or clamping each assignment separately.

## Actual Java verification

The shared compiler-AST helper has a separate traditional Switch mode. It requires integer player declarations, the provided String selector `keyPressed`, colon-style String cases, safe arithmetic assignments, optional console output and unlabeled break. Unsupported constructs receive explicit feedback and a genuine uninstrumented remote compilation/execution; they do not replace controls.

The trusted harness executes left, right, up, down and a random additional unmatched String at four coordinate/speed/jump samples in one remote submission. Compiler source positions insert case-entry markers and coordinate-write checks. A nonce-bound binary frame carries actual runtime coordinates, executed cases and whether intermediate coordinate writes changed values. Console stdout alone is never treated as proof.

Movement credit requires the correct relative displacement, the matching case alone and a terminating break. Default credit requires an explicit default, no explicit down case, the verified default trace for both down and the random unmatched value, and no coordinate-changing writes. Down must be physically tested while grounded and stable. Non-relative results that cannot be replayed safely receive a clear bridge diagnostic and retain the previous controls.

The supported local replay consists of verified translation-invariant linear combinations of speed and jump height. Traditional fall-through within this subset is supported. Switch expressions/arrow rules, nested control structures, arbitrary methods and case-local declarations outside the supported subset are rejected rather than simulated. Dedicated jump artwork remains absent from the supplied shared avatar family, so the existing avatar pose follows the jump trajectory, as in L6P2.

## Completion and progression

All four required behaviors must be correct and observed in one successfully verified source version. Source versions use a digest of the submitted snippet. Changed successful code resets incomplete credit; an unchanged Run preserves it. Once earned, completion and the configured 100 points remain permanent through exploration, errors, Stop and refresh. Observation saves use the existing signed progress mechanism without creating fictitious Java execution attempts.

The live sequence is now:

`L6P101 → L6P102 → L6P2 → L6P202 → L7P1`

L6P202 is active and marked implemented; its activity ID, prerequisite L6P2, sequence 4, approved learning content and three hints are unchanged. L7P1 now requires L6P202. Existing learner progress rows were not modified or reset. Completed L7 learners retain access and can save revisits. Historical unlocked-but-incomplete L7 rows cannot bypass the new prerequisite.

## Supabase changes

Applied migration `l6p202_switch_release`:

- Extended the existing signed-proof RPC allowlist and trusted observation-save exception to L6P202.
- Preserved access for already completed L7 learners after the prerequisite change.
- Activated L6P202 and updated implementation flags.
- Changed L7P1's prerequisite to L6P202.
- Updated L6P2's Next configuration, L6P102's next/unlock configuration and Phase 1 Level 6 completion lists to include both Phase 2 activities.

No new tables, duplicated activities/hints, RLS/auth changes or learner-progress writes. Verification confirmed all approved Switch task/Learn/starter fields, prerequisite, sequence and three hints were preserved exactly. The initial release attempt failed at SQL parsing because the function-definition text needed a statement terminator; verification confirmed no changes had applied. The corrected atomic migration succeeded.

Security advisors reported the existing private signing-config table without client RLS policies ([reference](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)) and disabled leaked-password protection ([reference](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)). Neither setting was changed as part of this activity implementation.

## Verification

- Frontend suite: 83 passed.
- Full backend suite: 88 passed.
- Final Switch/L6P2 real-Java regression after the default-write refinement: 6 passed.
- Final Switch/L5 Assist regression: 2 passed.
- Client lint and production build passed; existing large Phaser/Monaco bundle warnings remain.
- Configured real Java provider accepted the final harness and verified all four behaviors and case traces. This check wrote no learner data.
- Authenticated HTTP dispatch checked for Switch executions and observed-default progress.
- Chrome with real Monaco/Phaser and isolated auth/progress fixtures: JSON content and three hints, no checklist on either activity, one action per hold, real verified movement state, default console trace, fall-through net zero, Stop, completed-state refresh, fresh re-entry, L6P2 Next to Switch, Switch Next to L7 and Back to L6P2.
- Live Supabase verification confirmed active/implemented status, proof support, unchanged content/hints and the new progression.

Browser completion persistence used isolated session-storage fixtures; the production backend's evidence/version persistence was tested separately. A real signed-in learner's full authenticated progression was not exercised. Temporary browser review files were removed. No Git commands were run.

## Created or modified files

Client/shared:

- `client/src/features/learning/components/MovementCanvas.jsx`
- `client/src/features/learning/components/Phase2Workspace.jsx`
- `client/src/pages/Phase2PreviewPage.jsx`
- `client/src/worlds/world-2/level-6/phase-2/MovementScene.js`
- `client/src/styles/phase2.css`
- `client/src/app/App.jsx`
- `client/src/features/editor/executionClient.js`
- `client/src/features/progress/dashboardProgress.js`
- `shared/movementController.mjs`
- `shared/switchMovementContract.mjs`

Backend/database:

- `server/java/MovementSource.java`
- `server/src/activities/javaAnalysis.js`
- `server/src/activities/movementSource.js`
- `server/src/activities/switchMovementExecution.js`
- `server/src/app.js`
- `server/src/services/learningProgress.js`
- `server/src/assist/answerProfile.js`
- `server/src/assist/responseGuard.js`
- `server/sql/l6p202-observed-progress.sql`
- `server/sql/l6p202-release.sql`

Tests/docs:

- `client/tests/switchMovement.test.js`
- `server/tests/switchMovementExecution.test.js`
- `server/tests/switchAssist.test.js`
- `server/tests/learningProgress.test.js`
- `server/tests/fixtures/l6p202.json`
- This report and `IMPLEMENTATION_PROGRESS.md`.
