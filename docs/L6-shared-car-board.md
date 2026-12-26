# L6 Phase 1 — shared cars for If Else and Switch

Both `/activities/L6P101` and `/activities/L6P102` now use `l6_bg.png`, the same eight-colour car palette, a separate rounded pseudocode container, and matching lane destinations. Blue, green and yellow select their named lanes; other colours select the red/default lane. Every route ends at the black block.

If Else displays successive failed conditions before the selected branch. Switch also visits blue, green, yellow and default in order, stopping at the matching lane. Learn explicitly describes this as a teaching animation, while explaining that Java switch selects its matching case directly. Case snippets include `break` where appropriate. Both scenes support Pause, Play/resume and Stop; progress is submitted only on arrival.

Northwest travel uses the matching colour's `car_<colour>_back.png`. **Green's back sprite is absent**, so that direction currently falls back to `car_green_left.png`. The remaining seven supplied back sprites are used. Add the green file and remove the explicit green fallback in `CarDecisionScene.js` to complete that artwork coverage.

## Supabase changes applied

Source SQL: `supabase/sql/l6-shared-car-board.sql`, followed by `supabase/sql/l6-switch-sequential-visual.sql`.

- L6P101: replace TV references with pseudocode panel, align the Java example with all three named lanes, and configure the new board/default lane appearance.
- L6P102: replace the animal/sound task, Learn examples, pseudocode, selectable values and route configuration with the approved car/colour version.
- Update the existing relevant hints in place; three hints remain for each activity.
- Preserve IDs, prerequisites, active flags, schemas, RLS, validation thresholds and mission IDs. Completion still requires one matching branch/case and one default.

No learner progress rows were rewritten as a migration. The backend replays saved animal-based Switch evidence through an explicit legacy-value map when loading progress. New submissions accept only current car choices. A subsequent genuine interaction saves canonical car evidence through the existing signed progression mechanism. Completed status remains preserved.

## Code

- `CarDecisionScene.js`: shared board, supplied sprites, movement, facing and playback.
- `carDecisionBoard.js`: board geometry, shared routes and syntax-specific check plans.
- `ConditionalsWorkspace.jsx` / `conditionals.css`: shared palette/layout and current pseudocode.
- `learningProgress.js`: compatibility for saved animal-case evidence.
- Focused tests: `client/tests/car-decision-board.test.js` and `server/tests/carSwitchProgress.test.js`.
- Configuration fixture: `server/tests/fixtures/l6-car-switch.json`.

## Manual checks

1. Open L6P101 after its prerequisite. Confirm the TV-free board, eight cars and separate code card.
2. Select yellow. Watch blue/green checks fail, yellow succeed and the car finish at the black block. Select orange to exercise default.
3. Pause a car, resume it, then try Pause → Stop → a different selection. Stop before arrival must not award credit.
4. Open L6P102. Select the same colours and compare the destinations with If Else. The pseudocode should show `switch (car)`, the selected case and `break`, or `default`.
5. Confirm back-facing artwork during northwest movement; green currently uses its documented fallback.
6. Check Your Task, Learn and all hints for car/pseudocode wording. Previously completed activities must remain complete; old partial matching/default credit must remain usable.

Browser verification covered all eight colours in both activities, common destinations, submitted evidence, back textures, pause, cancelled-run credit, restart after Stop and removal of old board requests: 58 checks passed with no runtime exceptions. All 101 frontend tests, final lint, production build and whitespace checks passed. The initial concurrent backend run hit Java-helper timeouts under load; the full suite was rerun with `node --test --test-concurrency=1 server/tests/*.test.js`.

Final backend result: **104 tests passed, 0 failed**, using sequential execution to avoid the environment's concurrent Java compilation timeouts.
