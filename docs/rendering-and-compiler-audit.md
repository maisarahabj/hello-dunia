# Rendering quality, L6P2 pacing and Java latency

25 December 2026. No Git commands, asset replacements, new UI elements or Supabase writes.

## Changes

L6P2 uses a 540 ms eased horizontal step rather than immediately moving to its destination while playing a 180 ms walk burst. Walk frames run at 4 fps instead of 12 fps (about 67% slower). Discrete presses queue in order, repeat events remain ignored, movement credit arrives only when a step finishes, and Stop cancels active/queued actions. Java still determines the displacement. A second jump pressed while airborne is ignored.

Shared Phaser defaults now use smooth interpolation rather than forcing nearest-neighbor pixel-art scaling. Small canvases receive up to 2x backing resolution when their displayed device-pixel width requires it. Existing large Phase 1 canvases keep their existing resolution when sufficient. Camera zoom composes with the existing scene zoom; logical positions and hit areas are preserved. Matching drag release uses world coordinates to remain accurate on dense canvases. Forced pixelated CSS was removed from activity canvas/image styles, including the output avatar and HUD artwork.

The implementation follows the installed Phaser 4.2.1 source. The documented distinction between nearest-neighbor and smooth texture interpolation is also described in the [Phaser rendering configuration reference](https://phaser.io/oss/docs/api-documentation/typedef/types-core#renderconfig). Density is implemented through backing dimensions and camera zoom rather than relying on a nonexistent resolution configuration option.

The existing L5/L6 Java source-analysis helpers previously used Java source-file launching, recompiling the trusted helper on every Run. `javaAnalysis.js` compiles each helper once per source revision into an owner-only temporary directory, then launches the compiled helper. A bounded cache stores source-analysis metadata for up to 64 snippets per helper. No learner runtime values or execution results are cached: every Run still compiles and executes actual Java remotely. Compiler AST/type analysis and all existing activity validation remain intact. Cancellation, malformed metadata checks and unavailable-JDK feedback remain in place.

## Quality audit scope and findings

Reviewed all 16 active activity interfaces: eleven Phase 1 screens (L1P1, L2P1, L3P1, all three L4 activities, L5P1, both L6 activities, L7P1 and L8P1) and five Phase 2 screens (L2P2 through L6P2). L1P1 already contains the First Output Monaco/output interface. Retired L1P2 and unimplemented inactive phases/levels have no live interface to audit and were not activated.

At a 1512 x 982 viewport with device pixel ratio 2:

| Screens | Backing resolution | Display width | Density multiplier |
|---|---:|---:|---:|
| L2P1 | 1548 x 1300 | 774 | 2 |
| L3P1 | 1628 x 820 | 814 | 1 (already dense) |
| L4 activities | 1386 x 1380 | 691 | 1 (already dense) |
| L6P101 | 1702 x 1514 | 830 | 1 (already dense) |
| L6P102 | 1600 x 1256 | 800 | 1 (already dense) |
| L7P1 | 1508 x 1150 | 754 | 1 (already dense) |
| L8P1 | 1250 x 1240 | 625 | 1 (already dense) |
| Each active P2 canvas | 1376 x 752 | 688 | 2 |

L1P1 uses DOM/SVG artwork, while L5P1 uses SVG composition; both avoid a low-resolution intermediate canvas. All 16 screens loaded without missing DOM images, visible errors or JavaScript exceptions in the isolated browser audit. L2P1 and L6P2 screenshots were inspected. Representative Phase 1/2 layouts also passed a 390 px viewport check at device pixel ratios 1 and 2 without horizontal overflow.

The supplied art itself contains pixel detail. For example, the shared idle/walk avatar family uses small sprite frames; the sky PNG is 1000 x 1000. Rendering changes avoid unnecessary block enlargement and canvas undersampling, but cannot reconstruct detail absent from the original artwork. No images were generated, resampled on disk or substituted. The previously reported missing dedicated jump artwork remains a separate asset limitation.

## Compiler timing

Measured the L6P2 source-analysis plus real configured remote execution path, without auth/progress database writes:

| Measurement | Total | Remote Java provider |
|---|---:|---:|
| Before optimization | 4906 ms | 2085 ms |
| Warm repeat after optimization | 2927 ms | 2915 ms |

These are individual samples, not a guaranteed speedup or production percentile. Provider queue/network timing varied between calls. Local checks for a new snippet after helper compilation measured about 482–486 ms, while unchanged snippet analysis measured 0–1 ms. The first Run after starting a backend process still compiles its helper (about 1.4–2.0 seconds in the separate local measurements). Remote Java remains mandatory and accounted for almost all the warm-repeat time.

## Verification

- Frontend: 80 tests passed.
- Backend: 82 tests passed, including actual Java execution and the new source-analysis cache/cancellation regression.
- Lint and production build passed. Existing large Phaser/Monaco chunk warnings remain.
- Real remote Java provider accepted both the before and after runs.
- Browser: all 16 active interfaces at Retina density; real matching drag/drop at Retina scale; smooth intermediate L6 coordinates; consecutive queued presses; arrival-only movement evidence; no double jump; Stop halfway through a step and successful rerun; representative 390 px layouts at normal/Retina density.
- Browser checks used isolated auth/progress fixtures. They did not alter real learner progress.
- Temporary review files were removed.

## Files

- `client/src/worlds/world-2/level-6/phase-2/MovementScene.js`
- `client/src/game/createGame.js`
- `client/src/game/PhaserCanvas.jsx`
- `client/src/game/canvasDensity.js`
- `client/src/worlds/world-1/level-2/phase-1/Phase1Scene.js`
- `client/src/features/learning/components/LogicWorkspace.jsx`
- `client/src/styles/phase1.css`
- `client/src/styles/casting.css`
- `client/src/styles/logicActivities.css`
- `client/src/styles/operators.css`
- `server/src/activities/javaAnalysis.js`
- `server/src/activities/booleanSource.js`
- `server/src/activities/movementSource.js`
- `client/tests/canvasDensity.test.js`
- `server/tests/javaAnalysis.test.js`
- This report and `IMPLEMENTATION_PROGRESS.md`.
