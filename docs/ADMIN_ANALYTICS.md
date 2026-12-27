# Admin Analytics Dashboard

The read-only dashboard is `/admin`. Individual reports use
`/admin/learners/<profile UUID>`. Existing learners retain their homepage, activity
interfaces and trophy/My Coding Journey destination. No database schema or
learner records were changed by this implementation.

## Setup

Add a privileged **backend-only** Supabase key to the ignored
`server/.env.local`, then restart the backend:

```dotenv
SUPABASE_SECRET_KEY=your-backend-secret-key
# Alternative for legacy projects: SUPABASE_SERVICE_ROLE_KEY=your-service-role-jwt
ADMIN_ANALYTICS_EXCLUDED_USER_IDS=
ADMIN_ANALYTICS_INACTIVE_DAYS=7
ADMIN_ANALYTICS_COMPILATION_STREAK=3
ADMIN_ANALYTICS_RUNTIME_STREAK=3
ADMIN_ANALYTICS_UNVALIDATED_STREAK=5
```

The exclusion setting accepts comma-separated profile UUIDs. It never grants a
role and does not modify records. Admin accounts are always excluded, including
when configured test accounts are included. No emails are hardcoded for access
control or test exclusions. Without the secret key the admin UI displays a setup
message; population data is not simulated or accessed via relaxed learner RLS.

## Role verification and security

The inspected live database has `profiles.role` text with default learner and a
constraint allowing learner/admin. Its existing registration trigger explicitly
inserts learner rather than accepting a role from signup metadata. Authenticated
users have neither table UPDATE nor role-column UPDATE privileges on profiles.
These protections and the registration trigger were preserved unchanged.

Frontend routing reads the authenticated user's protected profile, waits for a
known role and redirects administrators from sign-in/home to `/admin`. Unknown
or missing profiles fail closed with retry/sign-out controls. Frontend role state
is for presentation only; user metadata and emails are not trusted. Registration
has no role selector and retains its display-name-only metadata.

For **every** admin request and export, the existing token verification runs
first. `requireAdmin` then reads the current profile role using that user's own
token and protected owner row; this decision is not cached. Only then may the
admin service read a population snapshot with the backend secret. Unauthenticated
requests return 401, non-admin requests 403, unsupported methods 405. Existing
or newly demoted learners cannot obtain cached population reports. A 403 in the
UI clears the report and rechecks the protected role.

The privileged reader permits only GET on the six named report tables, follows
no redirects and never uses user-supplied database paths. Credentials remain in
headers and safe error codes replace upstream response bodies. Modern `sb_secret_`
keys use the apikey header; legacy service-role JWTs also use Authorization. An
accidentally configured publishable/anon key is rejected instead of presenting an
empty RLS-filtered population as a complete report. No new profile update route,
role-assignment endpoint, impersonation flow or account-management action exists.

## Existing components and assets reused

- LearnerLayout, its current header/sidebar/logo, trophy, mascot and pixel concept
  assets. The admin label and tab navigation use the existing cream/mustard/brown
  palette, typography, controls and responsive journey layout.
- Existing learner analytics calculations for completion, execution classification,
  rates, objectives, recovery, XP, rank, achievements and revision suggestions.
- JourneyPanel, JourneyAchievements, ExecutionOutcomeChart and ExecutionTrendChart
  are shared with the personal My Coding Journey interface.
- The original native Node HTTP backend and authentication conventions remain;
  no framework migration, chart dependency or new artwork was introduced.

## Read-only endpoints

| Endpoint | Purpose |
|---|---|
| GET /api/admin/learning-analytics | Population overview, Dunia funnel, volume trend, support list |
| GET /api/admin/learners | Searchable/sortable/paginated directory and current-page heatmap |
| GET /api/admin/learners/:userId/analytics | One included learner's existing personal analytics plus support evidence |
| GET /api/admin/activities/analytics | Active activity statistics and same-cohort phase comparisons |
| GET /api/admin/errors/analytics | Recorded categories, outcome counts, pair-based recovery and combined hotspots |
| GET /api/admin/exports/:report.csv | Authorised pseudonymous CSV exports |

Filters: `range=all|7d|30d`, `world`, `level`, `phase=1|2`, `activity`,
`includeExcluded=true|false`. The directory also accepts `search`, `sort`,
`direction=asc|desc`, `page` and `pageSize` (maximum 100). Search covers learner
name, authorised identifier and participant ID. Individual reports use a period
filter; unsupported phase/activity filtering is rejected instead of being silently
ignored. Unknown/repeated filters and client-supplied user/role overrides are
rejected. Individual IDs are administrative report targets, never the identity
used to authorise the caller.

Source records are paginated in stable 500-row batches. Histories above the
100,000-row safety bound fail visibly rather than truncate. A 15-second population
source cache coalesces repeated reads across tabs, but never caches role decisions.
Existing execution/progress saves invalidate report source caches without creating
any new logs or changing validation. Reports are not a live streaming feed.

## Definitions

- Registered learners are profiles whose protected role is learner, minus optional
  configured exclusions. Admins and unknown roles never enter learner denominators.
- Started requires saved participation evidence, completion or an eligible run.
  Automatically unlocked progress rows alone do not establish participation.
- Latest learning interaction takes the latest genuine participation timestamp or
  eligible attempted_at. An automatic unlock timestamp and account creation time
  do not become a fictitious learning interaction or duration.
- Current completion uses the same active required activity calculation as the
  homepage. Average completion includes all registered learners; the starter average
  includes only recorded participants. Zero denominators are N/A.
- Aggregate execution rates divide population counts, not averaged learner rates.
  Known infrastructure errors and duplicate attempt IDs are excluded via the existing
  eligible-attempt calculation. Admin/test-account attempts are excluded first.
- Execution metrics follow date/curriculum filters. Completion, participation,
  inactivity and support indicators use current/all-time saved history and are
  labelled separately. UTC windows include today and the preceding 6/29 days.
- Recovery sums distinct learner–activity pairs, using each learner's own chronology.
  An error for one learner can never be recovered by another learner's validation.
- Activity completion divides completers by recorded starters. Average activity
  attempts divide eligible runs by distinct coding learners in the selected period.
  Error/validation-not-passed outcomes remain separate.
- Heatmaps include completed, in progress, unlocked-not-started, locked and unavailable
  states. Current prerequisites are respected; historical attempts cannot unlock a
  currently locked activity. Inactive activities remain unavailable, with historical
  completion labelled in their tooltip where applicable.
- Phase comparison requires every active activity in each phase. Both completion
  percentages use the same prerequisite-eligible concept cohort. Gaps are Phase 1
  minus Phase 2, in percentage points. Conversion among Phase 1 completers requires
  a strictly later Phase 2 completion timestamp; missing timestamps make this metric
  unavailable. Single-phase and inactive concepts are handled without invented phases.
- Consecutive support streaks are evaluated within the same learner and activity,
  in timestamp order. Current thresholds are three compilation errors, three runtime
  errors and five successful executions without validation. A later different outcome
  resets the corresponding streak. Unfinished learners with at least seven days since
  a recorded interaction are inactive; never-started and completed learners remain
  distinct. Recovery/completion indicators recognise progress and do not imply causation.
- Potential activity hotspots require at least two coding learners and two or more
  indicators: average attempts >=3, programming error rate >=40%, or validation rate
  <=40% across at least five runs. Attempt count alone does not flag a hotspot.
- Recommendations are deterministic. No Groq or other AI requests are made by reports.

## CSV exports

All seven exports are supported:

- overall_summary.csv
- learner_summary.csv
- individual_learner_report.csv
- activity_analysis.csv
- error_analysis.csv
- progression_matrix.csv
- phase_comparison.csv

Exports include generation date, report/filter metadata and explicit column headers.
Directory/matrix exports cover all matching learners, not just the visible page.
Default participant IDs (P001 etc.) are stable for the UUID-sorted population within
that dataset and remain stable when filters/exclusions change. They are pseudonyms,
not an irreversible anonymisation guarantee. CSVs omit display names, email addresses,
raw profile UUIDs, authentication tokens, keys and raw source/validation configuration.
Search metadata records only whether search was applied, not a potentially identifying
search term. Individual exports also substitute the participant ID.

Every field is quoted, embedded quotes/newlines are escaped, and leading formula
prefixes (including whitespace/control/Unicode-compatible variants) are neutralised.
Exports are authenticated attachments with fixed allowlisted filenames and no-store
headers. No public CSV URLs or tokens in query strings are created.

## Tables and columns

Only existing tables are read. No migrations or production test inserts were made.

| Table | Columns used |
|---|---|
| profiles | user_id, display_name, role, created_at (role also used by the protected per-request check) |
| worlds | world_id, title, sequence_no, is_active |
| levels | level_id, world_id, title, sequence_no, is_active |
| activities | activity_id, level_id, title, phase, activity_type, is_active, prerequisite_activity_id, sequence_no, game_config, validation_rules |
| learnerprogress | user_id, activity_id, status, attempts_count, completed_at, last_accessed_at, learning_evidence |
| executionattempts | attempt_id, user_id, activity_id, execution_status, error_type, passed_validation, attempted_at |

Private activity configuration is used only by existing server objective evaluation;
it is not returned to reports or CSVs. Evidence remains the inspected events/version/
verified structure. Unsupported objectives and missing diagnostic specificity stay
unavailable. Execution time is never interpreted as learning duration.

## Files

New backend modules: analytics/dataSource.js, adminDataSource.js,
adminCalculations.js, adminReports.js, adminAnalytics.js; middleware/requireAdmin.js;
server/tests/adminAnalytics.test.js.

New frontend modules: pages/AdminAnalyticsPage.jsx, styles/adminAnalytics.css,
features/admin/{adminService,useAdminReport,AdminViews},
features/auth/useApplicationRole.js and shared JourneyPanel/JourneyAchievements.

Integration changes: server/src/app.js, analytics/learningAnalytics.js,
config/executionConfig.js and server/.env.example; client App.jsx,
LearnerLayout.jsx, MyProgressPage.jsx, activitySessionService.js and homepage.css.
Learner pages retain their original behaviour and the shared chart/achievement DOM.

## Verification and limitations

- Full backend suite: 158 passed, 0 failed, including compiler/game progression,
  personal analytics, tutor and admin tests. Final focused analytics suite: 32 passed.
- Frontend suite: 132 passed, 0 failed. Lint/build passed.
- Browser checks used synthetic records only: protected login routing, denied learner
  routes, admin exclusion, configured test exclusion, directory search/heatmap, all four
  tabs, read-only individual reports, CSV pseudonyms, mobile containment, missing-key
  state, role revocation and preserved personal learner analytics. No AI requests.
- Live schema/constraint/grant/trigger checks confirmed existing role protections and
  owner-only learner RLS. No roles, records, tables, columns or policies were modified.

Live population reports require a server-side secret key. As initially inspected for
this task, it was not configured; the missing-key UI was verified rather than bypassing
RLS. A positive production admin-login/data smoke test needs that key and an authorised
admin session. Synthetic integration tests cover the full route/authorisation flow.

Historical errors may only have broad labels. Distinct attempt IDs without a stable
submission/retry ID cannot be reliably distinguished from intentional repeat runs.
The page is read-only and does not infer learning duration, independence of recovery,
causes of inactivity or teaching effectiveness. Larger deployments may later need
server-side SQL aggregation; the current implementation is bounded, cached and uses
existing data only.
