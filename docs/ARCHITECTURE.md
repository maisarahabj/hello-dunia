# Hello Dunia architecture

The implementation follows a **hybrid feature-based + world/level-based** structure:

- `client/src/app` — application entry and temporary router
- `client/src/pages` — route screens (temporary content first)
- `client/src/features` — reusable authentication, editor, learning, progress, checkpoints, AI
- `client/src/components` — generic UI controls and layout
- `client/src/services` — data access; UI doesn't query Postgres directly
- `client/src/models` — explicit database row mapping to frontend camelCase objects
- `client/src/lib` — Supabase public client, live table names, and central asset manifest
- `client/src/game` — shared React/Phaser bridge, creation and cleanup, scene registry
- `client/src/worlds` — source-code implementations for local phases
- `client/public/assets` — PNGs/fonts/spritesheets, separate from logic
- `server` — trusted Java execution, Judge0, validation, AI (future)
- `supabase` — SQL and migrations; the actual tables are already remote

See `docs/DATA_MODELS.md` for model contracts and service usage, and
`docs/ASSET_GUIDE.md` for the supplied artwork and manifest keys.

## Activity flow (planned, not complete)

React navigation → activity service → Supabase RLS and lesson data → reusable Phase 1/2
workspace → local Phaser scene from registry → learner interaction / Java runner →
trusted validation → progress write → feedback/next activity.

Phaser draws the scene. React owns instructions, navigation, editor and feedback.
Judge0 (later) executes Java; Monaco never compiles Java itself.

## Global IDs

| World | Folder | Level ID | Phase IDs |
|---|---|---|---|
| W1 | world-1/level-1 through level-4 | L1–L4 | L1P1–L4P2 |
| W2 | world-2/level-5 through level-8 | L5–L8 | L5P1–L8P2 |
| W3 | world-3/level-1 through level-4 | L9–L12 | L9P1–L12P2 |

World 2 uses globally numbered source and asset folders: `world-2/level-5`
corresponds to DB `L5`, through `world-2/level-8` for DB `L8`.
World 1 and World 3 retain their existing folder conventions.
