# Remote Supabase environment

Your Supabase project already has seven real tables and seeded test data.
Do NOT rerun create-table scripts or reset the database. This folder is reserved
for future version-controlled migrations, SQL policies and development seed scripts.
`sql/verify.sql` is read-only.

Real imported table names: `profiles`, `worlds`, `levels`, `activities`, `hints`,
`learnerprogress`, `executionattempts`.

The first two levels have complete content; 20 later activities are inactive
ID placeholders, included to preserve their references in the synthetic test history.

IMPORTANT SECURITY TODO: clients currently have direct SELECT permission on the
activities base table. Because it contains `validation_rules`, private answer keys
must be moved behind a secure view/RPC and base-table permissions restricted before
letting real learners access the platform. See docs/SUPABASE_SETUP.md.
