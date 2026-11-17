# HELLO DUNIA — Development foundation

This project began as a **clean project source scaffold**, based on your uploaded
`hello-dunia.zip` and hybrid architecture notes. It preserves the React/Vite
setup, consolidates existing dependencies under `client/`, and adds the
recommended folders. It now includes supplied artwork, a central asset manifest,
and frontend models connected to read services. The login page, learner homepage,
and L1P1 are implemented; the Java and L2 learning workspaces remain scaffolds.

## 1. Open and install (macOS / VS Code)

1. Unzip the archive. Open the **hello-dunia** folder in VS Code.
2. In the VS Code terminal:

   ```bash
   cd client
   npm ci
   npm run dev
   ```

3. Open **http://127.0.0.1:5173/**.

The project was created for Node.js 22.12+ (or Node 20.19+) and npm.
You previously had Node 24 installed, so it should be suitable.

Run `npm run build` and `npm run lint` from the `client/` folder to check the
compilation and linting. The root folder has convenient scripts too:

```bash
npm run dev
npm run build
npm run lint
npm test
```

The project root has no npm dependencies. All client dependencies are in
`client/package.json`, with a matching `client/package-lock.json`.
The former root-level Phaser/Monaco/Supabase installations were relocated to
the frontend manifest; **never reinstall them at the repository root**.

## 2. Optional Supabase configuration

Copy `client/.env.example` → `client/.env.local`. Paste the **publishable key**
from your Supabase project into `VITE_SUPABASE_PUBLISHABLE_KEY`.
The URL is prefilled with your existing project's public URL.

No frontend secret keys. `client/.env.local` is Git-ignored.
The starter page works without configuring Supabase.

## 3. Pages

- `/` — authenticated learner homepage based on the Figma design
- `/worlds` — static structure preview; 3 worlds and 12 levels
- `/login` — email/password sign-in; redirects to the homepage after authentication
- `/worlds/W1` through `/worlds/W3` — level/phase selection
- `/activities/L1P1` — interactive Input & Output practice
- `/activities/L1P2` — Phase 2 preview; Java workspace is coming next
- `/dev/scene` — basic Phaser mount/dispose test with no actual pixel assets

Signed-out users are redirected to `/login`. Sessions persist through reloads,
and Logout clears the session. See `docs/HOMEPAGE_UI.md` for the current scope.
The small routing module remains suitable for these flat pages; nested activity
routes will need a fuller routing solution.

## 4. Optional server health check

From the project root:

```bash
npm run dev:server
```

Open **http://127.0.0.1:3001/health**. This is a dependency-free Node test
endpoint, **not** a Java compiler, Express server, Judge0 gateway, or AI service.

## 5. Where the new files are

See `docs/ARCHITECTURE.md`, `docs/ASSET_GUIDE.md`, and `docs/ROADMAP.md`.
See `docs/DATA_MODELS.md` for the frontend model contracts and service usage.
Important: the real Supabase table names are `hints`, `learnerprogress` and
`executionattempts`, not the longer names in the earlier architecture draft.

## 6. What this ZIP deliberately does not do

- Does not alter your connected Supabase database or authentication accounts.
- Learning workspaces, execution, and achievements still need implementation.
- Does not simulate Java execution or mark lessons complete from the browser.
- Does not claim Phaser/Monaco scenes are complete (only an engine test exists).
- Does not include node_modules, passwords, secret keys, or local credentials.

Keep your original ZIP as a backup until the clean version starts successfully.
