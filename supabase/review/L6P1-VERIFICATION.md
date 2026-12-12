# L6P1 database preparation — 2026-12-12

Connected project `iunkovzqjytxuwaouvug` matches the public Supabase URL in
`client/.env.local`. No credentials were copied into review artifacts.

Source: user-confirmed `t3.xlsx`, sheets `levels`, `activities`, `hints`.
Live tables have the same names. Inspected live column types, keys, uniqueness,
foreign keys and check constraints before applying data changes via Supabase MCP.

## Applied data

- Updated the existing L6P1 placeholder with all 16 workbook fields, including
  `is_active=true`, prerequisite L5P2 and SQL NULL starter code.
- Parsed learn_content as a JSONB array, game_config and validation_rules as
  JSONB objects. Normalized extra literal quote/newline escapes inside L6P1's
  educational strings so the Java examples and TV template are readable Java.
  Otherwise retained the workbook configuration, including pending implementation markers.
- Inserted H_L3P1_1–3, H_L3P2_1–3 and H_L6P1_1–3 (nine hints).
- All twelve L1P1/L1P2/L2P1/L2P2 hints already matched and were unchanged.
- W2 levels L5–L8 already matched the workbook; no level changes needed.
- Preserved L5P2 and L6P2 as inactive placeholders. No Phase 2 was invented.

Reproducible, transactional, idempotent SQL: `../sql/l6p1-content.sql`.
The SQL guards the expected W2/L6 parent and L5P2 prerequisite and updates
existing primary keys rather than duplicating records.

## Verification performed

Queried the full affected records after commit. Compared every L6P1 field and
all 21 supplied hints against `l6p1-workbook-normalized.json`: exact match.
Confirmed native JSON array/object values and preserved inactive dependencies.
Snapshots: `l6p1-before.json`, `l6p1-after.json` (curriculum and aggregate counts only).

No user/progress/attempt writes, schema changes, constraint changes, RLS changes
or deletions were performed. Counts stayed at 2 profiles, 48 learnerprogress rows
and 16 executionattempts rows.

Source scaffolds renamed from world-2/level-1–4 to world-2/level-5–8 and current
architecture documentation aligned with the user's asset folder changes.
No runtime code references to the old World 2 paths existed.

Project checks after the folder changes: `npm test` (40/40 passed),
`npm run lint` (passed), `npm run build` (passed; large bundle warning).
No L6P1 gameplay/browser verification has been performed: scene implementation
awaits the user's Figma export. L6P1's active data flag does not implement its scene.

## Remaining dependencies

L5P2 exists, satisfying the foreign key, but is inactive and unfinished. Normal
learner progression must remain gated by it. L6P2 is also inactive, so Phase 2
must remain unavailable. Frontend work should use the existing development
preview mechanism without modifying learner progress to bypass these dependencies.
