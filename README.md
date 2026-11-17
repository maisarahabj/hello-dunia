# HELLO DUNIA — Development foundation

This project began as a **clean project source scaffold**, based on your uploaded
`hello-dunia.zip` and hybrid architecture notes. It preserves the React/Vite
setup, consolidates existing dependencies under `client/`, and adds the
recommended folders. It now includes supplied artwork, a central asset manifest,
and frontend models connected to read services. The page UI remains a scaffold.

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

## 3. Temporary pages

- `/` — environment overview (NOT final Hello Dunia homepage)
- `/worlds` — static structure preview; 3 worlds and 12 levels
- `/login` — placeholder for the upcoming login interface
- `/dev/scene` — basic Phaser mount/dispose test with no actual pixel assets

The small routing module `src/app/router.js` is temporary. When we add nested
activity pages and auth gating, use a production-grade routing solution.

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
- Does not implement the finished homepage UI; supplied artwork is catalogued in the asset manifest.
- Does not simulate Java execution or mark lessons complete from the browser.
- Does not claim Phaser/Monaco scenes are complete (only an engine test exists).
- Does not include node_modules, passwords, secret keys, or local credentials.

Keep your original ZIP as a backup until the clean version starts successfully.
