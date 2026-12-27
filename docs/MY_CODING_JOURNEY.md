# My Coding Journey

`/my-progress` is the trophy destination. The existing Hello Dunia shell remains
visible while the page body scrolls. Guests see a labelled sign-in/register preview
without personal statistics or analytics API calls. The trophy has a My Progress
tooltip and active-page state for signed-in users. Signed-out sidebars show only Home.

## Existing components and assets reused

- LearnerLayout, Art, the current header/sidebar and authentication flow.
- Existing trophy, blue computer mascot, concept icons, Ubuntu fonts, cream grid,
  mustard controls and brown borders. No generated artwork or added dependencies.
- Homepage completion calculation (moved unchanged to a shared module).
- Server authentication, token-forwarding database client, prerequisite checks,
  progressSnapshot and existing objective validators.
- The existing ActivityPanel for compact completion feedback. There was no separate
  completion modal, so a competing modal flow was not introduced.
- Native SVG charts with text legends, exact-value tables and keyboard-accessible
  scroll regions. No chart library was installed.

## Files

New backend modules:
- `server/src/analytics/calculations.js`: deterministic calculations and rewards.
- `server/src/analytics/learningAnalytics.js`: filtered endpoint service, bounded
  pagination, per-user source cache and invalidation.
- `server/tests/learningAnalytics.test.js`: calculations, isolation and HTTP tests.

New frontend modules:
- `client/src/pages/MyProgressPage.jsx`, `client/src/styles/myProgress.css`.
- `client/src/features/analytics/`: charts, analytics loading/cache/events,
  recommendation navigation, formatting and ActivityCompletionSummary.
- `client/tests/journey-navigation.test.js`.
- `shared/completionProgress.mjs`.

Integration changes:
- `server/src/app.js`: authenticated read endpoint and cache invalidation following
  saved execution/evidence updates. No execution or validation logic changed.
- `client/src/app/App.jsx`, `components/layout/LearnerLayout.jsx`: route and trophy.
- `features/learning/homepageProgress.js`: re-export shared completion calculation.
- `services/activitySessionService.js`, `features/editor/executionClient.js`: notify
  analytics after successful execution/progress responses; no duplicate logging.
- `features/learning/components/ActivityPanel.jsx`, `pages/ActivityPage.jsx`,
  `pages/OperatorsPage.jsx`, `pages/Phase2PreviewPage.jsx`, `styles/activity.css`:
  completion summary and explicit Assist entry with a suggested, unsent question.

## Endpoint and authorisation

`GET /api/learning-analytics?range=all|7d|30d&world=<world_id>&concept=<level_id>`

The access token is verified by the existing authentication middleware. Identity
comes exclusively from the verified session. User-ID query overrides and unknown
or repeated filters are rejected. Requests use that learner's token and the public
Supabase key; no service-role key is introduced. Owner filters are included for
profiles, progress and attempts, and returned rows are checked for the same owner.

The inspected production schema has RLS enabled on all seven public tables.
Profiles, learnerprogress and executionattempts have authenticated SELECT policies
requiring `auth.uid() = user_id`. Curriculum SELECT policies permit authenticated
reads. No RLS policies, data records, constraints or schemas were changed.

Raw code, diagnostics, validation rules, game configuration, proof secrets and
other learners' records are never returned by analytics. Objective counts reuse
server validators; private configuration stays server-side.

## Tables and columns used

| Table | Selected columns |
|---|---|
| profiles | user_id, display_name |
| worlds | world_id, title, sequence_no, is_active |
| levels | level_id, world_id, title, sequence_no, is_active |
| activities | activity_id, level_id, phase, title, activity_type, is_active, prerequisite_activity_id, sequence_no, validation_rules, game_config |
| learnerprogress | user_id, activity_id, status, completed_at, last_accessed_at, learning_evidence |
| executionattempts | attempt_id, user_id, activity_id, execution_status, error_type, passed_validation, attempted_at |

The observed execution statuses are success, compile_error and runtime_error;
progress statuses are locked, unlocked and completed. Execution IDs are primary
keys; progress has a unique user/activity constraint. Evidence is an object with
events (array), verified (boolean) and version; observed event kinds match the
existing backend snapshot logic. Unknown/unsupported objectives are not estimated.
Detailed attempt columns and Assist history tables are not installed, and there
are no existing achievement/reward tables.

## Calculations

- Required completion uses active activity IDs, exactly as the homepage does.
- Eligible code runs use saved executionattempts, not progress.attempts_count.
  Known infrastructure/service/network outcomes, invalid timestamps and duplicate
  attempt IDs are excluded. A successful run counts regardless of task validation.
- Outcome segments are mutually exclusive: success + validation, success without
  validation, compile error, runtime error. Only success can count as a validation
  pass. Rates divide by eligible runs; empty denominators return null/N/A.
- Dates are UTC. Last 7/30 days include today and the preceding 6/29 calendar days.
  Trends include only dates with real runs and preserve gaps in the time axis.
- Recovery counts each activity with errors once. A later timestamped validation
  pass recovers that activity; it does not prove independent correction of the
  same error. Equal timestamps do not establish chronological recovery.
- The all-time experimental index uses 60% completion, 20% execution success and
  20% recovery. No-error cases remove recovery and renormalise the remaining
  weights. At least three eligible runs and a defined completion denominator are
  required. It never affects unlocking, rewards or comparison between learners.
- XP is derived from current required completions: phase 1 = 50, phase 2 = 100,
  completed level = 25 and completed active Dunia = 200. Rank starts at 1 and
  advances every 500 XP. Rerunning code does not alter the completion reward.
- Single-phase and multi-activity phases use actual curriculum requirements.
  World, level and activity order follows their separate sequence numbers; those
  numbers restart within parents and are not treated as a global activity order.
- Default rewards, index weights and minimum sample size are configurable via
  `config.analytics` or the service's `settings` option. Defaults are exported as
  ANALYTICS_DEFAULTS; changing them is a backend configuration decision.
- Achievements are derived with stable IDs and cannot be awarded twice by refresh
  or replay. Completion dates use saved completion timestamps; multi-activity
  dates require all relevant timestamps. Debugging awards use the chronological
  qualifying validation pass. Missing dates stay unavailable.
- Practice-history filters apply to execution metrics, trends, debugging and
  recommendations. Completion, XP, achievements and the index remain all-time,
  clearly labelled. Inactive activity runs remain historical data, but inactive
  activities do not become new completion requirements or playable destinations.

## Refresh and assistance

The server caches source rows per verified user for 15 seconds, not per filter.
Concurrent reads are coalesced. Successful saves invalidate that cache. The client
caches/coalesces reads and invalidates its revision following execution or progress
updates; focus also refreshes the view. Pagination fails visibly above 100,000
rows instead of presenting a truncated history as complete.

Recommendations are rule-based: repeated type issues, index errors, successful
runs without validation, repeated difficulty and recovery. Their destinations
must be available to the learner. Ask Dunia Assist opens an allowlisted difficulty
context and a suggested question in the appropriate activity; it never sends it.
The server's actual attempts, progressive help and debugging eligibility remain
in control when the learner chooses SEND.

Completion feedback is a compact green banner inside Your Task containing only
Activity completed and View my progress. Detailed objectives, runs and XP remain
on the journey dashboard. The banner does not fetch analytics. Existing NEXT
controls, validation and free exploration are unchanged.

## Verification and remaining limits

- Full existing backend suite: 139 passed, 0 failed, including Java compilation,
  execution, activity progress, validation and tutor regressions.
- Latest focused analytics suite: 14 passed, 0 failed, including hierarchy order.
- Frontend suite: 132 passed, 0 failed. Lint and build passed.
- Browser checks with synthetic fixtures covered guest privacy, active trophy,
  charts, date/Dunia/concept filters, mobile containment, rewards, new learners,
  explicit Assist navigation without AI calls, and the compact completion banner and progress link.
- Schema and policy verification used read-only queries. Production tables were
  not populated with fixtures or analytics records.

No migration is required for this implementation. The existing optional diagnostics
and Assist-history migrations could improve future detailed diagnostics/history,
but were not applied. Broad historical error labels cannot recover missing error
specifics. Learning duration and hint/AI usage are deliberately not fabricated.

The schema lacks a stable client submission/retry ID; duplicate attempt IDs and
existing signed-save retries are handled, but distinct IDs for the same old
submission cannot be distinguished reliably from intentional repeated runs.
Persistent lifetime XP/achievement snapshots, cross-deployment invalidation and
larger-scale database aggregation are separate future enhancements. Derived
awards reflect current required curriculum and configurable reward rules, rather
than an immutable historical reward ledger.
