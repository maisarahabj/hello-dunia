# Learning content migration review — 29 November 2026

Status: approved by the user and executed successfully on 29 November 2026. Migration version `20261129092318`. See `VERIFICATION.md` for results and remaining activation limits.

Source workbook: `/Users/maisarahabjalil/Documents/Uni/Year 3 Sem 1/FYP2/development/dummy data/testing/t3.xlsx`.
Project: `iunkovzqjytxuwaouvug`, confirmed against the application's project URL.

## Findings

- Actual table: `public.activities`, 24 records, 15 columns. `learn_content` is nullable TEXT with no default; game_config and validation_rules already use JSONB.
- Primary key activity_id; foreign keys level_id → levels.level_id and prerequisite_activity_id → activities.activity_id. Unique (level_id, phase); phase and activity-type checks exist. See snapshot for all inbound keys and constraints.
- L3 and L2P2 exist. Both L3P1 and L3P2 already exist as inactive placeholders, rather than absent rows. Their field differences are recorded before any replacement.
- No catalog dependencies on learn_content, public views, or non-system function bodies referencing learn_content were found. No activity-table triggers were found; the existing profile trigger is unrelated.
- RLS is enabled on all seven public tables. Seven existing SELECT policies are captured in the snapshot. None will be changed.
- Six workbook learning arrays validate against the renderer, covering all eight supported block types. The workbook contains L3P2 as well as L3P1; its content supersedes the narrower older prompt as a proposal requiring approval.
- Workbook differences in non-learning L1/L2 fields are documented but excluded from this migration.

## Proposed changes

1. Deploy the compatible frontend renderer before applying database changes.
2. Convert only activities.learn_content from TEXT to JSONB. Existing non-target non-null text is preserved verbatim inside a paragraph array; NULL stays NULL. No arbitrary text-to-JSON cast.
3. Replace learn_content only for L1P1, L1P2, L2P1 and L2P2, preserving all their other live fields.
4. Replace the existing L3P1 and L3P2 placeholder configurations with workbook values. Proposed explicit override: keep both inactive until scenes, routes and trusted validation are implemented. Workbook flags are true; activation therefore needs a decision before execution.
5. Rename only levels.title for L3 from Casting & Operators to Type Castings, per the direct user request. Keep its other values unchanged, including the workbook's description.
6. Preserve all other activities, tables, RLS policies, learner progress, attempts, hints, and authentication.

## Files and recovery

- `learning-content-before.json`: curriculum and metadata snapshot, including all 24 activities, levels, constraints, policies and RLS flags. Contains no learner or auth records.
- `workbook-activities.json`: parsed workbook curriculum source; field wording and block order preserved.
- `WORKBOOK_DIFF.md`: exact live/workbook field differences.
- `learning-content-proposed.sql`: review SQL, **not executed**. Uses a transaction, a short lock timeout, locks, a full activities snapshot precondition, and post-write assertions for exact target content, unchanged unrelated fields, policies and constraints. Abort and refresh the review if the snapshot no longer matches. This is a review draft, not an applied migration-history entry.
- `learning-content-rollback.sql`: snapshot-based recovery SQL. An immediate error rolls back the transaction automatically. After a commit, review intervening writes before using this recovery draft: it restores old learning text and L3 placeholder configurations, so applying it later without comparison could overwrite subsequent curriculum edits. Retain the snapshot outside this working copy before executing.

The approval retained both L3 activation flags as false. Dependencies and the curriculum snapshot were rechecked before execution. A recovery copy was saved outside the repository at `~/.codex/backups/hello-dunia/2026-11-29-learning-content/`. Post-migration assertions and advisors completed; see `VERIFICATION.md`.

## Implementation and verification

The frontend ContentRenderer accepts actual arrays, serialized arrays, legacy text and empty content. It validates blocks, skips unknown/malformed blocks, uses React text escaping, and preserves source ordering. It supports heading, paragraph, datatype, code, example, divider, table and callout. Shared CSS controls datatype colours and internal scrolling. Task fields remain text.

Build and lint passed; 35 frontend tests and 25 backend tests passed. All six workbook lessons rendered through React server rendering. Chrome interaction checks completed both phases and verified failed-run preservation. Authenticated-role SQL retrieval passed; an end-to-end signed-in browser run against live REST and the hosted Java provider remains unverified. Build retains large-bundle warnings. See VERIFICATION.md and docs/L3_CASTING.md.

## Level 3 UI discussion before implementation

Phase 1 is a deterministic conversion-machine simulation, not Java execution. Inputs are 0–10 inclusive, at most two decimal places. Selecting FLOAT/DOUBLE/INT triggers animation; controls are disabled during animation. A whole-number input to DOUBLE, decimal input to FLOAT, decimal input to INT, and a distinct INT conversion with fraction at least 0.5 earn the four missions after animation completion. The fraction pathway applies only to nonzero fractions removed by INT. Java does not store that discarded fraction separately.

Phase 2 uses Java execution and the platformer setting with movement disabled. Ten hearts each represent 10% health. Preserve exact numeric labels, mask heart fill continuously, animate original to converted health, and retain the last successful HUD on failed runs. Four missions: 60.5 double→int=60, 60.9 double→int=60, 45.5 double→float=45.5, and 75 int→double=75.0. Trusted source/compiler verification must establish declared types, source-variable conversion and casts; matching stdout alone is insufficient.

Needed before UI implementation: Phase 1 machine/pathway geometry and target states; Phase 2 reference for heart/HUD placement and labels (or agreement to propose layouts); confirmation of supplied assets' intended sizing and animation. Full/empty heart masks can represent arbitrary percentages; retain supplied partial-heart files until the design is agreed. The user subsequently supplied Phase 1 references and approved the existing editor/platformer layout for Phase 2. Both phases, development preview routes and trusted health validation are now implemented; see docs/L3_CASTING.md.
