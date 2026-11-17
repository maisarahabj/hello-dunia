# Supabase development setup

1. In Supabase Project Settings → API Keys, copy the **publishable** key.
2. Duplicate `client/.env.example` as `client/.env.local` and paste it after
   `VITE_SUPABASE_PUBLISHABLE_KEY=`. Never paste the secret/service role key.
3. Run `npm run dev` from the project root, then open http://127.0.0.1:5173/.
4. The overview's Supabase badge should say SET when the variables load.

SET verifies only that environment variables exist; it does not test successful
login or network access. Authentication screens are intentionally reserved.

## Security before a real release

- `public.activities` currently includes `validation_rules` with potential answers.
  UI field selection is NOT authorization. Expose safe lesson content from a
  limited secure view and revoke base-table read access by untrusted clients.
- Keep RLS on every public table. Check own-profile/own-progress policies.
- Do not give browsers unrestricted progress-writing privileges; verify attempts
  through a trusted backend before awarding completion.
- Keep Judge0 and AI secrets on the server, never in `VITE_` variables.
- Review Supabase's leaked-password-protection warning before real signups.

These are follow-up implementation tasks, not completed by this scaffold.
