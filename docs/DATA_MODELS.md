# Frontend data models

Services in `client/src/services/` select explicit database columns and return
plain camelCase objects through the mappers in `client/src/models/`.
Database table names and stored values are unchanged.

| Mapper | Frontend fields |
| --- | --- |
| `mapProfile` | `userId`, `displayName`, `role`, `avatarUrl`, `createdAt`, `updatedAt` |
| `mapWorld` | `worldId`, `title`, `description`, `sequenceNo`, `isActive` |
| `mapLevel` | `levelId`, `worldId`, `title`, `description`, `sequenceNo`, `isActive` |
| `mapActivity` | `activityId`, `levelId`, `prerequisiteActivityId`, `title`, `phase`, `activityType`, `learnContent`, `taskGoal`, `taskSteps`, `taskDesc`, `starterCode`, `gameConfig`, `sequenceNo`, `isActive` |
| `mapProgress` | `progressId`, `userId`, `activityId`, `status`, `attemptsCount`, `bestScore`, `lastAccessedAt`, `completedAt` |

Mappers accept a database row. Nullable lesson text and descriptions become `''`;
missing game configuration becomes `{}`. Nullable IDs, avatar URLs, progress
timestamps, and scores stay `null`. Required database values are preserved.
Scores become numbers, preserving zero; timestamps remain ISO strings.
`taskSteps` remains text. Global identifiers are preserved: World 2's first level
is `L5`, and its source and asset folder is named `world-2/level-5`.

## Service usage

```js
import { listWorlds, listLevels } from '../services/worldService.js'
import { listPublicActivities } from '../services/activityService.js'
import { getMyProfile } from '../services/profileService.js'
import { getMyProgress } from '../services/progressService.js'

// Once the authentication flow supplies its signed-in user:
const [profile, progress, worlds] = await Promise.all([
  getMyProfile(user.id),
  getMyProgress(user.id),
  listWorlds(),
])
const levels = await listLevels('W1')
const activities = await listPublicActivities('L1')
// profile?.displayName, worlds[0]?.worldId, activities[0]?.taskSteps
```

List services return `[]` when no rows are visible. `getMyProfile` returns `null`
when no profile is visible. Service errors are thrown so the eventual page can
render an error state. Pass the authenticated user's ID to profile and progress
services; database RLS remains responsible for authorization.

Worlds and levels include inactive records for navigation to display as unavailable.
Activities are filtered by `is_active = true`. A completed progress record does
not change an activity's active flag or make placeholder content playable.
Progress status is the stored `locked`, `unlocked`, or `completed` value; the
frontend does not award completion or write progress.

The activity query and mapper omit `validation_rules`. This is a data contract,
not database access control: the separate safe-content access work described in
`docs/SUPABASE_SETUP.md` is still required before release. `gameConfig` is retained
as supplied JSON, including its existing nested field names.

The execution model is deferred until the coding workspace is implemented.
Login UI, session state, protected routes, and dashboard reads are implemented.
`dashboardService.js` assembles profile, progress, worlds, levels, and safe activity
metadata for the homepage. It does not request lesson answers or write progress.

## Verification

Run `npm test`, `npm run lint`, and `npm run build` from the repository root.
Model tests cover answer-key exclusion, active flags,
numeric scores, text task steps, identifiers, and nullable profile data.

See `docs/CONSOLE_TESTS.md` for browser console examples and live access-check results.
