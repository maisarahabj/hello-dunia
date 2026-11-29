# HELLO DUNIA — Development foundation

This project began as a **clean project source scaffold**, based on your uploaded
`hello-dunia.zip` and hybrid architecture notes. It preserves the React/Vite
setup, consolidates existing dependencies under `client/`, and adds the
recommended folders. It now includes supplied artwork, a central asset manifest,
and frontend models connected to read services. The login page, learner homepage,
L1/L2 Phase 1 activities and Phase 2 Java workspaces are implemented.

## 1. Open and install (macOS / VS Code)

1. Unzip the archive. Open the **hello-dunia** folder in VS Code.
2. In the VS Code terminal:

   ```bash
   npm --prefix client ci
   npm run dev
   ```

3. Open **http://127.0.0.1:5173/**.

Run this command from the **hello-dunia project root**, and leave the terminal
running. It starts the backend on port 3001 before starting the frontend on 5173.
If a Hello Dunia service is already running, it reuses that service. Ctrl+C stops
services started by this command. Running `npm run dev` inside `client/` starts
only the frontend, so Java execution also needs `npm run dev:server` separately.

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
- `/activities/L1P2` — Monaco and real Java stdout/diagnostics
- `/activities/L2P1` — Variables block-matching practice
- `/activities/L2P2` — controlled Java Variables harness and Phaser avatar
- `/dev/scene` — basic Phaser mount/dispose test with no actual pixel assets

Signed-out users are redirected to `/login`. Sessions persist through reloads,
and Logout clears the session. See `docs/HOMEPAGE_UI.md` for the current scope.
The small routing module remains suitable for these flat pages; nested activity
routes will need a fuller routing solution.

## 4. Java backend health check

From the project root:

```bash
npm run dev:server
```

The separate command above is optional when using root `npm run dev`, which
already starts both services. Open **http://127.0.0.1:3001/health** to verify the
backend. Its native Node HTTP execution routes call the configured Java provider;
credentials belong in the Git-ignored `server/.env.local`. See
`docs/EXECUTION_BACKEND.md` and `docs/L2P2_VISUAL_BRIDGE.md`.

## 5. Where the new files are

See `docs/ARCHITECTURE.md`, `docs/ASSET_GUIDE.md`, and `docs/ROADMAP.md`.
See `docs/DATA_MODELS.md` for the frontend model contracts and service usage.
Important: the real Supabase table names are `hints`, `learnerprogress` and
`executionattempts`, not the longer names in the earlier architecture draft.

## 6. What this ZIP deliberately does not do

- Does not alter your connected Supabase database or authentication accounts.
- Trusted progress persistence and achievements still need implementation.
- Does not simulate Java execution or mark lessons complete from the browser.
- Other activities beyond L1/L2 remain under development.
- Does not include node_modules, passwords, secret keys, or local credentials.

Keep your original ZIP as a backup until the clean version starts successfully.
