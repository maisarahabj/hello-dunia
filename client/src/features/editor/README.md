# Editor feature

`JavaEditor.jsx` mounts the installed Monaco ESM editor with its local worker,
Java highlighting, Ubuntu Mono and the Hello Dunia theme. It is lazy loaded only
on the Phase 2 route, and disposes its editor/model on unmount.

`Phase2Workspace` loads starter code from the supplied activity, sends the current
code to the native backend through `executionClient.js` / `executionService.js`,
and renders stdout and original diagnostic fields separately as plain text.
No execution-provider credential is present in the browser. Monaco does not
compile Java itself.

Open `/activities/L1P2` while signed in. Root `npm run dev` starts both the
frontend and backend. For separate terminals, use `npm run dev:client` and
`npm run dev:server` at the repository root.
Vite proxies `/api` to port 3001. Production hosting needs the same `/api` reverse
proxy. Completion validation, progress writes and Next unlocking are separate
work; an Accepted execution does not mark the lesson completed.
