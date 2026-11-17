# Authentication feature

`authService.js` is ready for email/password authentication using a PUBLIC Supabase key.
A login UI and session provider will be added when the homepage and navigation are designed.
Accounts and the `profiles` table already exist remotely; do not create Auth users via SQL.
The database trigger creates a profile after signup and defaults role to `learner`.
Never use `raw_user_meta_data` as an authorization role, and never put a service key in the frontend.
