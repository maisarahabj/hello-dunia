# Level 3 — Type Castings

Both Level 3 activities are active in Supabase. Sign in and open `/activities/L3P1` or `/activities/L3P2`. The sidebar and world page use normal activity navigation; no preview labels or inactive-content query bypass remain. Earlier preview URLs have been removed.

## Phase 1

Uses the supplied screenshot, `Frame 1.pdf`, and the geometry in `bg_grid_1_layers.json`. The machine background is positioned at stage (78,225), displayed at 814×410; the input begins at (155,789), followed by DATA TYPE and REPLAY on the same row. Source-only reference groups containing spare digit and tile assets are not rendered as extra UI. Existing header, sidebar, fonts, stage scaling and footer are reused.

The type selector opens FLOAT, DOUBLE and INT buttons using shared datatype colours. Inputs accept 0–10 inclusive with at most one decimal place. The idle canvas contains only the supplied background, machine and original beige/green platforms.

The user-approved storyboard is sequential: place the input digits on beige (and leave them there), move the glowball into the machine, pause for processing, then exit onto the counting branch. Reveal one full blue tile per whole unit as the glowball reaches it. A nonzero fractional digit uses tile_1third_blue.svg for .1–.3, tile_2third_blue.svg for .4–.9. FLOAT and DOUBLE use the same artwork.

For fractional INT conversions only, reveal reject.png after the fractional tile, place the discarded decimal on reject, then return the glowball along the counting branch into the machine. Whole INT values and FLOAT/DOUBLE skip reject. After processing again, the glowball exits toward the green platform; reveal the final converted value only on arrival. For 5.6→INT this takes approximately ten seconds. The shared sequence drives timing and ordering rather than running the branch and final-output animations concurrently.

The numeric conversion remains separate from its visual representation. FLOAT uses binary32 conversion and a shortest round-trippable display within the supported range; DOUBLE uses binary64. Fractional artwork is a bucketed teaching aid, not an exact measurement or Java memory diagram.

Three missions earn credit only after the green result appears and the sequence finishes. REPLAY clears the generated scene and repeats the last valid conversion without awarding credit. A new conversion clears previous generated objects and timers; completed missions remain complete. Controls are disabled during animation. Reduced-motion users receive the same ordered state changes without travel animation. Keyboard users can tab from the selector to the three type buttons; Escape closes the selector. Your Task remains the first and default tab.

## Phase 2

Uses the existing Level 2 editor/platformer layout, as confirmed by the user. It reuses the shared side-view avatar, sky and platform, with movement disabled. Ten heart masks display continuously variable fill, so 60.5% can be represented without choosing a pre-rendered fractional-heart sprite. Supplied partial-heart artwork remains available.

The HUD matches the supplied reference: an inline Health percentage and ten hearts on the sky, a centered stationary avatar, ground at the bottom, and a STOP button in the grey footer. The former boxed dashboard, original/converted labels and on-canvas mission list were removed. STOP pauses the health transition; RESUME continues it. Java stdout still reports both original and converted health. Errors retain the last successful HUD. Missions are 60.5 double→int, 60.9 double→int, 45.5 double→float and 75 int→double. NEXT enables after all four distinct missions during the current mounted attempt. Practice credit survives subsequent failed runs, but is not persisted across reloads.

The authenticated endpoint is `POST /api/activities/L3P2/executions`, accepting only `{mainBody}`. It uses the existing authentication, request limits, provider configuration and compiler/runner. A restricted tokenizer/parser validates every source token: two numerical declarations followed by the two supplied output statements. Comments and strings cannot masquerade as declarations. The health initializer must read calculatedHealth, and no reassignment, arbitrary methods, extra statements, or forged output are accepted. The Java compiler validates assignment compatibility, including the intentional missing-cast error. Only successful, valid, consistent output changes the HUD or awards a mission. Types are never inferred from printed formatting.

This is intentionally a guided casting exercise rather than an unrestricted Java program. To experiment, change the numerical literal, declaration types and cast while retaining the class wrapper and supplied output statements.

## Verification

- Build and lint passed. Build retains the existing large-bundle notices.
- 40 frontend tests and 28 backend tests passed, including six real javac/java runs and HTTP authentication/body validation.
- Chrome browser checks passed: four Phase 1 missions, selector keyboard order, tab Home navigation, phase transition, all four Phase 2 missions, and retained HUD/completion after an actual Java compilation error.
- Browser screenshots were captured at 1200×780 and 800×640 using mocked sign-in/curriculum responses and a real local Java compiler. No browser JavaScript errors were reported. This does not establish an end-to-end authenticated run against the hosted Java provider.
- The proxy test uses an isolated temporary Vite cache and explicit IPv4 listener, preventing it from overwriting the running development server's optimized editor modules.

Screenshots: [Phase 1](previews/l3p1.png), [Phase 2](previews/l3p2.png). Database verification and recovery: `supabase/review/VERIFICATION.md`.

## Storyboard amendment verification

A Chrome check recorded every stage of a normal-motion 5.6→INT run: input, machine processing, six sequential tiles, reject, discarded fraction, return, machine processing, green output, completion. Elapsed wall time was approximately 10.2 seconds including browser inspection. The idle scene had zero generated tiles, no reject and no output. Mission credit remained absent until green output. Replay preserved mission count. Additional browser checks covered 0.6→INT, 5→INT, 5.9→FLOAT, and rejection of two-decimal inputs; no JavaScript errors occurred. Unit tests cover every fractional digit for INT/FLOAT/DOUBLE, zero, ten, and sequence ordering.

Supabase L3P1 game_config.input.max_decimal_places was aligned from 2 to 1 with the user's approval. Its activation flag remains false. The original workbook snapshot remains historical; see supabase/sql/l3p1-one-decimal-executed.sql and supabase/review/l3p1-storyboard-config-before.json.

## Completion and lesson presentation fixes

L1P2 now uses its authenticated `/api/activities/L1P2/executions` route, accepting full Java source and validating the exact two required output lines. Successful execution by itself does not complete the task. The UI honors the backend validation result, enables NEXT, and navigates to L2P1. L2P2 honors its trusted declaration/state validation before applying the canvas, requires a fresh successful run in the current attempt, reports any mismatched declarations, and navigates to L3P1. No client-supplied grading results or new learner-progress writes were introduced. Completion is local to the mounted attempt; old stored completion records do not bypass the current attempt’s task requirements.

The duplicated L3 headings were caused by the UI adding activity.title above the first heading content block. Supabase contains one introductory heading per lesson. ActivityPanel now omits its extra title when the content already starts with a heading. Datatype rows use a fixed label column with nowrap; descriptions wrap in the remaining width.

Browser checks exercised correct and incorrect L1 output, the exact five L2 print statements with correct declarations, NEXT enablement and destinations, both lesson headings, datatype label wrapping, and the new health HUD/STOP control. The configured hosted Java provider also returned passing results for both L1P2 and L2P2. Browser authentication/curriculum were mocked for automation; no learner accounts were altered.

Normal navigation also recognizes a completed stored prerequisite when an activity's own progress row has not yet been marked unlocked. This is a presentation availability check; inactive activities remain unavailable and no progress rows are synthesized or written.

## Pasted programs and Next regression fix

The controlled editor previously required exact indentation and a final newline. Pasting a complete program without that newline silently restored the previous code, preventing the four distinct health missions from being submitted. Main-body extraction now accepts normal whitespace, CRLF, no final newline, and non-breaking indentation from rich-text pastes. Meaningful class/signature changes still produce a visible error and the backend still parses every body token. L3P2 shows a four-conversion checklist in the editor console; repeated, unknown or failed validations cannot add credit. NEXT requires all four verified mission IDs and no pending run.

L2P2 no longer enables NEXT from historical database completion. A wrong current run remains blocked; a correct run enables it. Chrome regression checks used a completed historical L2 progress record and all four full pasted health programs (with varied formatting), verifying Next remains disabled until the correct L2 run or fourth health mission. All four health programs also passed the configured hosted Java runner. Build, lint, 40 frontend tests and 28 backend tests passed. No Supabase records were changed for this fix.

## Task heading and value feedback

L2P2 now shows its Variables & Data Types heading on Your Task, using the same heading structure as other activities. Both L2P2 and L3P2 use an 18px gap above the task-goal box and align that box to the heading's left edge; the old negative margin was removed. Browser measurements confirmed equal spacing and alignment.

L2P2 requires avatarName = "Hello Dunia", as stated in the existing lesson. The submitted example with "Dunia" runs but does not meet that target. Validation now returns expected/actual values and types so the console explicitly reports the mismatch. Browser checks compiled that exact declaration-only example, verified NEXT stayed locked with the named mismatch, then changed only avatarName to "Hello Dunia" and verified NEXT became enabled. Print statements are not necessary for the trusted state harness. No lesson content or database values were changed.
