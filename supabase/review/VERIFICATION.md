# Migration verification — 29 November 2026

The user explicitly approved the reviewed changes. Migration `20261129092318_structured_learning_content_and_type_castings` succeeded on project `iunkovzqjytxuwaouvug`.

Executed SQL: `../sql/structured-learning-content-executed.sql`. Recovery snapshot and rollback draft remain in this directory; a pre-execution copy is also stored at `~/.codex/backups/hello-dunia/2026-11-29-learning-content/`.

## Database checks

| Check | Result |
|---|---|
| learn_content type | JSONB |
| Activity row count | 24 before and after |
| L1P1, L1P2, L2P1, L2P2 learning arrays | Exact workbook equality; 7, 7, 12, 8 blocks respectively |
| Other columns in those four rows | Exact equality with pre-migration snapshot |
| L3P1 | Complete workbook record, 22 learning blocks; approved is_active=false override |
| L3P2 | Complete workbook record, 34 learning blocks; approved is_active=false override |
| Prerequisites | L3P1 → L2P2; L3P2 → L3P1 |
| L3 level title | Type Castings; other level fields preserved |
| Other activity columns | Unchanged |
| Other activity learning content | NULLs preserved; transaction assertion protects any non-null legacy text using paragraph arrays |
| Constraints, policies, RLS flags | Exact pre/post equality |
| Authenticated role curriculum SELECT | Successfully returned all six JSON arrays under existing RLS |

No SQL touched learnerprogress, executionattempts, hints, profiles, auth, or unrelated tables. The migration's snapshot guard and transaction assertions all passed. The file `learning-content-after.json` contains the curriculum/metadata result, not learner data.

The frontend activity mapper preserves the JSON arrays, and its renderer was exercised with all six workbook lessons. Browser UI checks used mocked authentication and curriculum responses sourced from the post-migration snapshot; Java responses used real local javac/java through the production health validator. An actual signed-in user session against the live REST API and hosted runner was not used during automation.

## Advisor results

No RLS changes were required. Existing notices were left unchanged:

- Security warning: [leaked-password protection is disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- Performance information: [three foreign keys lack covering indexes](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys): activities.prerequisite_activity_id, executionattempts.activity_id and learnerprogress.activity_id.
- Performance information: [three indexes have not yet been used](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index): idx_activities_level, idx_progress_user and idx_attempts_user. No indexes were added or removed.

## Rollout state

Both Level 3 phases remain inactive, exactly as approved. Development-only preview routes read inactive curriculum after sign-in; ordinary lesson retrieval continues to require is_active=true. Practice mission credit is local to the mounted attempt. No learner progress persistence was added, and completion is not claimed as a saved database result.

The frontend renderer is implemented and builds locally. No hosted frontend deployment was requested or performed. Deploy this compatible renderer before using the changed database with any older hosted frontend that still assumes learn_content is a string.

## Subsequent approved storyboard amendment

The user subsequently approved restricting Phase 1 to one decimal place. Only L3P1's game_config.input.max_decimal_places changed from 2 to 1 in a guarded transaction. The original configuration is backed up in l3p1-storyboard-config-before.json; executed SQL is ../sql/l3p1-one-decimal-executed.sql. A follow-up SELECT verified max_decimal_places=1 and is_active=false. The original workbook and migration snapshots above remain historical records of the initial migration.

## Level 3 release and three-mission update

At the user's request, L3P1 and L3P2 are now active. L3P1's truncation_not_rounding required mission and corresponding repeat-conversion instruction were removed, leaving three required missions. L3P2 retains four missions. The pre-change rows are in l3-release-before.json; the resulting curriculum is in l3-release-after.json; executed SQL is ../sql/l3-release-executed.sql. Learning content was not altered: duplicate lesson titles and datatype wrapping were UI defects. No learner progress, authentication, RLS, constraints or schema changes were made in this release.
