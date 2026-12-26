# Phase 1 backend integration

Start both existing services from the repository root with `npm run dev`.
`npm --prefix server test` verifies the backend (localhost access is needed for
HTTP route tests). `npm test`, `npm run lint` and `npm run build` remain the
client checks.

## Authenticated APIs

Every learning endpoint verifies the learner's Supabase bearer token remotely.
No browser-provided user ID is accepted.

| Endpoint | Input | Result |
| --- | --- | --- |
| `GET /api/activities/:id/progress` | Bearer token | `{completed,evidence,objectives,status,version,verifiedCompletion}` |
| `POST /api/activities/:id/progress` | `{event}` | Updated progress snapshot |
| `POST /api/activities/L1P1/executions` | `{sourceCode}` | Actual Java streams/status, validation, saved progress and attempt ID |
| Existing `L1P2`, `L2P2`, `L3P2` execution routes | Existing source/main-body contract | Existing result plus saved progress and attempt ID |
| `GET/POST /api/assist`, `POST /api/assist/hints` | See [DUNIA_ASSIST.md](DUNIA_ASSIST.md) |

Visual events contain permitted learner inputs, not scores or completion flags.
The server replays the configured mechanics and validates objective evidence.
Phaser reports animation arrival; the server does not independently attest that
a physical animation occurred. These events never create Java execution records.

Phase 1 Level 1 executes full Java source through the configured runner. Two or
more nonempty output lines from one successful run qualify, including duplicate
messages. The latest two lines keep their original order and spacing. Failed runs
never qualify or remove earned completion. Historical visual-only L1P1 status
is not verification; historical completed L1P2 coding activity is grandfathered.

Actual Java outcomes create executionattempts records. Source grammar preflight
messages are not executions and do not create attempts. A save failure retains
the compiler output and returns `progressError`; the UI must keep progression
locked until a save succeeds. Stored completion remains monotonic.

## Minimal database addition

`supabase/sql/phase1-progress.sql` adds `learnerprogress.learning_evidence` with
versioned events and verified-completion provenance. A private configuration
table stores the server signing key. The public RPC is SECURITY INVOKER; its
private writer checks the authenticated owner, standard HMAC-SHA256 signature,
short expiry, active activity, prerequisites and compare-and-swap version.
A per-learner transaction lock prevents concurrent progress and unlocking writes
from overwriting one another. Repeated proof attempt IDs are idempotent.
Existing ownership RLS policies remain intact. Anonymous callers cannot invoke
the writer, and learners cannot read the private signing key.

The local ignored `server/.env.local` contains `PROGRESS_PROOF_SECRET`, generated
for this installation and registered in the private database configuration.
Keep it server-side and preserve the matching value when running elsewhere.
Never commit an expanded SQL file containing the key. Rotating or provisioning
an installation requires updating both the server environment and private config.
The committed SQL contains a placeholder only. No service-role key is required.

No activities, hints, existing progress, historical attempts or Phase 2 content
were imported, deleted or reset. No obsolete activities were recreated.

`supabase/sql/phase1-progress-test.sql` performs authenticated-role checks inside
a transaction and rolls back all fixture/progress writes. It inserts no Java
attempts. Eight checks passed against the connected database: signed saving,
completion, next unlock, stale/forged-proof rejection, secret access denial,
completion preservation and absence of visual execution records. Counts remained
2 profiles, 3 worlds, 12 levels, 26 activities, 42 hints, 52 progress rows and
15 execution attempts after verification.

## Dunia Assist

See [DUNIA_ASSIST.md](DUNIA_ASSIST.md).

## Executed checks

- Backend automated suite: 35/35 passed, including genuine local javac tests.
- Live database transaction checks: 8/8 passed and rolled back.
- Real configured Java provider: 5/5 L1 checks passed (duplicate messages,
  additional/whitespace lines, one-line incompletion, compilation failure and
  runtime failure after printing). These runner checks wrote no learner records.
- Live ACL inspection: anonymous RPC execution denied; anonymous and learner
  reads of the private signing table denied.

The first sandbox-only backend run could not bind localhost; the complete
localhost-enabled rerun passed. AI response quality and authenticated browser
sessions are separate from these automated/backend checks.
