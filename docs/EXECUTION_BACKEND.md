# Java execution backend

The dependency-free native Node HTTP server exposes `POST /api/executions`.
No frontend, Phaser scene, Supabase table, activity validator or Dunia Assist code
is changed by this integration. Use Node 24 (the current development version).

## Configuration and startup

Put credentials in the Git-ignored `server/.env.local`, using
`server/.env.example` as the template. Do not put the execution key in a `VITE_*`
variable. `npm run dev:server` from the repository root, or `npm start` inside
`server`, loads the files automatically. Paths do not depend on the current
working directory. Deployment environment variables override `.env.local`, which
overrides `.env`. Restart the server after editing environment files.

Required OnlineCompiler configuration:

```dotenv
EXECUTION_PROVIDER=onlinecompiler
JUDGE0_API_URL=https://api.onlinecompiler.io/api/judge0
JUDGE0_API_KEY=your-key-here
JUDGE0_AUTH_HEADER=X-Auth-Token
JUDGE0_JAVA_LANGUAGE_ID=91
```

The backend verifies the learner's Bearer session with Supabase Auth's
`GET /auth/v1/user`, using the public publishable key. In local development it
reads only the public URL/key from `client/.env.local` as a fallback. Deployments
must supply `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the backend. It needs
no service-role key and performs no database reads or writes. Missing auth
configuration fails closed; there is no development authentication bypass.

`GET /health` returns provider name and a credential-presence boolean, never the
credential. Presence does not prove account validity or provider availability.

## Endpoint contract

Send the existing Supabase access token and JSON:

```http
POST /api/executions
Authorization: Bearer <learner-access-token>
Content-Type: application/json

{"sourceCode":"public class Main { public static void main(String[] args) { System.out.println(\"Hello Dunia.\"); } }","stdin":""}
```

Only `sourceCode` and optional `stdin` are allowed. Java language ID and resource
settings belong to the backend. An execution result, including a Java failure,
returns HTTP 200 with:

```json
{
  "stdout": "Hello Dunia.\n",
  "stderr": null,
  "compile_output": null,
  "message": null,
  "status": {"id": 3, "description": "Accepted"},
  "time": "provider-reported seconds",
  "memory": null,
  "errorClassification": {"phase": null, "certainty": "not-applicable"},
  "truncated": []
}
```

Provider streams are decoded from base64 without trimming, line rewriting or
combining fields. Original status ID/description are preserved. `null` stays
`null`. Each diagnostic/output field is capped at 64 KiB; truncated field names
are explicitly listed. Display results as plain text, never HTML.

Java syntax errors can be reported as status 11, `Runtime Error (NZEC)`, with
the compiler diagnostic in `stderr` and `compile_output: null`. For runtime
error statuses the backend therefore returns:

```json
{"phase":"unknown","certainty":"uncertain","reason":"Provider reports a runtime failure. Java compilation and runtime diagnostics may both appear in stderr; this status does not reliably distinguish them."}
```

It does not guess from diagnostic text. A real status 6 is labelled
`compilation` / `provider-reported`; status 5 is
`execution-time-limit` / `provider-reported`. A provider's Accepted status means
execution succeeded, not that a Hello Dunia activity was completed.

Infrastructure/request failures use a separate HTTP error envelope
`{"error":"stable-error-code"}`. Examples: 400 invalid input, 401 sign-in
required, 403 disallowed browser origin, 413 oversized input, 415 non-JSON,
429 local throttling, 502 provider failures, 503 missing configuration/provider
capacity/auth unavailable, 504 HTTP deadline. Arbitrary upstream error bodies,
headers, source code and keys are never logged or returned.

## Limits and provider compatibility

Defaults: source 16 KiB UTF-8, stdin 4 KiB, HTTP JSON body 128 KiB, no NUL bytes;
5-second CPU/wall limit; 35-second total submit/poll/read deadline; 512 KiB total
upstream JSON response; 64 KiB per output field; 6 attempts/user/minute,
40 attempts/global/minute, 60 requests/IP/minute, 2 active requests. Input
arrivals have 15-second request and 10-second header timeouts. Explicit upper
bounds for configurable limits are in `executionConfig.js`.

Rate limits are in memory for this single-process backend and reset on restart.
Use a shared limiter/host limits for multiple instances. The server binds to
loopback; deploy behind a same-origin reverse proxy. Forwarded IP headers are
not trusted, so behind a proxy the IP limiter is shared by that proxy's traffic.
Allowed browser origins default to localhost/127.0.0.1 on ports 5173 and 5174
(Vite's first fallback when 5173 is occupied); set
`EXECUTION_ALLOWED_ORIGINS` for deployment. Bearer authentication is mandatory
even when Origin is absent. No cross-origin CORS access is enabled: use the Vite
proxy locally and a same-origin `/api` route in production.

Submissions use Judge0's async token + bounded polling flow. POST is never
automatically retried, preventing duplicate runs after an ambiguous network
failure. A timed-out/disconnected HTTP request does not guarantee cancellation
of a remote job; the provider's execution limit still bounds that job. Provider
queue time/startup can exceed the Java run-time budget. OnlineCompiler adds a
Java startup allowance and does not enforce lower Judge0-compatible memory
limits; this integration does not claim a custom lower memory limit. Unsupported
`enable_network`/compiler flags and arbitrary files/callbacks are never sent.

To switch to self-hosted Judge0: set `EXECUTION_PROVIDER=judge0`, base URL, optional
key, auth header and the Java language ID returned by that instance's
`/languages`. Unauthenticated self-hosted loopback is supported; remote provider
URLs require HTTPS. The frontend contract does not change.

## Verification

`npm --prefix server test` runs local HTTP and mock-provider tests without using
the account. `npm --prefix server run test:java` makes **four real remote Java
submissions**: valid output, missing semicolon, division by zero, infinite loop.
It prints the returned streams/status/classification, checks the expected
scenario behavior, and exits nonzero on failure. It does not print credentials
or submission tokens. An absent key fails before any submission.

Live verification completed after the key was saved. Environment loading returned
`keyLoaded: true`; Git ignores `server/.env.local` and does not track it. All four
real submissions passed the smoke-script assertions (exit code 0). None of the
outputs were truncated. The 11 local tests also pass; these include HTTP-route
tests with mocked authentication/provider services. The live smoke script tests
the actual execution service/provider, not a signed-in browser session.

| Scenario | stdout | stderr | compile_output | Original status | Reported time |
| --- | --- | --- | --- | --- | --- |
| Valid program | `Ready Player One.\nHello Dunia.\n` | `null` | `null` | 3 — Accepted | 0.9425 s |
| Missing semicolon | `null` | Compiler diagnostic below | `null` | 11 — Runtime Error (NZEC) | 0.7851 s |
| Division by zero | `null` | Exception and stack trace below | `null` | 11 — Runtime Error (NZEC) | 0.9699 s |
| Infinite loop | `null` | `null` | `null` | 5 — Time Limit Exceeded | 6.0279 s |

The syntax-error `stderr` was:

```text
Main.java:1: error: ';' expected
public class Main { public static void main(String[] args) { System.out.println("Hello Dunia.") } }
                                                                                               ^
1 error
error: compilation failed
```

The runtime-exception `stderr` was:

```text
Exception in thread "main" java.lang.ArithmeticException: / by zero
	at Main.main(Main.java:1)
```

The `message` fields were `null` for success, `Exited with error status 1` for
both error cases, and `Time limit exceeded` for the infinite loop. A 5-second
limit was sent; the provider reported about 6 seconds for Java, consistent with
its documented startup allowance. Both status-11 results retained
`errorClassification.phase: "unknown"` and `certainty: "uncertain"`. The known
test sources explain which was a syntax error and which was a runtime error;
the backend does not infer that distinction from the shared status code.

## L1P2 frontend connection

The `/activities/L1P2` route now mounts Monaco and the Phase 2 workspace. It loads
starter code, Learn/Your Task content and hints through the existing Supabase
lesson service. Run sends the current editor value and Supabase session token
to `/api/executions`; Vite proxies the request to the native backend on port 3001.
The browser has no execution-provider key. Code execution and output display are
connected; activity grading/progress writes remain a separate follow-up, and
Next stays disabled. Root `npm run dev` starts both the frontend and backend;
`npm run dev:client` / `npm run dev:server` remain available for separate terminals.

L2P2 uses a separate controlled Variables endpoint and typed visual bridge,
documented in [L2P2_VISUAL_BRIDGE.md](L2P2_VISUAL_BRIDGE.md). It does not parse
learner stdout markers or change the generic L1P2 execution contract.

The connection follows these boundaries:

1. Read code from the existing Monaco instance and obtain the current Supabase
   access token. Send the request above through a same-origin `/api` proxy.
2. Disable Run while a request is in flight, handle HTTP errors separately, and
   show stdout, stderr and compile_output in their existing output/problem areas.
   Retain uncertain classifications and render diagnostic strings as text.
3. Pass the execution result to the separate Hello Dunia activity-validation
   layer, which owns expected outputs, scoring and progress persistence. Never
   unlock Next just because the provider returned Accepted. Truncated output
   must not be graded as a complete result.
4. Keep optional Dunia Assist explanations in its own service; it does not compile
   Java, determine execution status or replace deterministic activity validation.

References: [OnlineCompiler Judge0 API](https://onlinecompiler.io/docs/judge0),
[provider limits](https://onlinecompiler.io/docs/limits),
[Supabase Auth REST specification](https://github.com/supabase/auth/blob/master/openapi.yaml).
