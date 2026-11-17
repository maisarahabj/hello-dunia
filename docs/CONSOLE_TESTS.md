# Console tests

Run terminal commands from the `hello-dunia` project root. Browser commands run
in Developer Tools on `http://127.0.0.1:5173/` while `npm run dev` is running.

## Terminal checks

```sh
npm test
npm run lint
```

`npm test` runs ten local model, movement, and availability tests. `npm run lint` checks JavaScript
and JSX for code issues. Neither command needs a Supabase login.

## Browser model check

Open the app and its Developer Tools Console. On a Mac, Chrome uses
Command–Option–J. Run this block; it uses local sample data:

```js
await (async () => {
  const { mapProfile } = await import('/src/models/profileModel.js')
  const { mapProgress } = await import('/src/models/progressModel.js')
  const profile = mapProfile({
    user_id: 'demo-user',
    display_name: 'Demo learner',
    role: 'learner',
    avatar_url: null,
    created_at: '2026-11-17T00:00:00Z',
    updated_at: '2026-11-17T00:00:00Z',
  })
  console.assert(profile.displayName === 'Demo learner', 'Name mapping failed')
  console.assert(profile.avatarUrl === null, 'Nullable avatar mapping failed')
  console.assert(mapProgress({ best_score: '0' }).bestScore === 0, 'Zero score mapping failed')
  console.assert(mapProgress({ best_score: null }).bestScore === null, 'Null score mapping failed')
  console.table(profile)
})()
```

Expect a profile with `userId` and `displayName`, plus no failed assertions.
These sample values do not create or update any database rows.

## Browser asset check

```js
await (async () => {
  const { ASSETS } = await import('/src/lib/assets.js')
  const url = ASSETS.shared.backgrounds.greenhouse
  const response = await fetch(url, { method: 'HEAD' })
  console.assert(response.ok, 'Greenhouse asset failed to load')
  console.log('Greenhouse:', response.status, url)
})()
```

Expect HTTP `200` and `/assets/shared/icons/homepage/hp_bg.png`.

## Browser service check

The local public connection settings are in Git-ignored `client/.env.local`.
The server normally reloads when that file changes; restart `npm run dev` if
an already-open app still reports that Supabase is unconfigured.

```js
await (async () => {
  const { supabase, isSupabaseConfigured } = await import('/src/lib/supabaseClient.js')
  if (!isSupabaseConfigured) throw new Error('Supabase settings have not loaded')
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  const { listWorlds } = await import('/src/services/worldService.js')

  if (!sessionData.session) {
    try {
      console.table(await listWorlds())
    } catch (error) {
      if (error.code !== '42501') throw error
      console.info('Expected while signed out: course data access denied (42501).')
    }
    console.info('Learner profile/progress checks need a signed-in session.')
    return
  }

  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('No authenticated learner found')
  const { getMyProfile } = await import('/src/services/profileService.js')
  const { getMyProgress } = await import('/src/services/progressService.js')
  const [worlds, profile, progress] = await Promise.all([
    listWorlds(), getMyProfile(data.user.id), getMyProgress(data.user.id),
  ])
  console.table(worlds)
  console.log('Profile:', profile)
  console.table(progress)
})()
```

Current table grants require authentication. A signed-out request may return a
permission-denied error (`42501`); if a role has table access but RLS hides all
rows, the service instead returns an empty list or a `null` profile. API errors
are intentionally passed through by the services.

The login UI is now available at `/login`. Sign in there with an existing test
account, then run the browser service check above to verify actual learner reads.
The original recorded checks below used a signed-out client; they do not verify
authenticated learner reads. See `docs/HOMEPAGE_UI.md` for the UI browser checks.

## Recorded results — 17 November 2026

- Six model tests passed; lint passed.
- All 84 manifest URLs exist, including under a subdirectory base path.
- The localhost app and transformed module endpoints return HTTP 200.
- All 84 asset URLs return HTTP 200 with image or font content types.
- The public Supabase connection is configured.
- Signed-out service requests are denied by the existing table grants.
- Authenticated profile/progress reads remain unverified until a learner signs in.
