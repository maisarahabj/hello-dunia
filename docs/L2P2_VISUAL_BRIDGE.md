# Variables: real Java → typed state → Phaser

Open `/activities/L2P2` while signed in. The existing Phase 2 page/editor is reused;
its right-hand preview follows the supplied layout. L1P2 remains the normal full
Java editor/console. Run `npm run dev` from the repository root to start both the
frontend and backend together. Keep that terminal running while using Run.

Inside `main()`, enter:

```java
int avatarX = 80;
int avatarY = 240;
String avatarName = "Hello Dunia";
double moveSpeed = 3.5;
boolean isVisible = true;
```

Run applies the initial position, label, movement speed and visibility. Click or
Tab into the game canvas, then use left/right arrows. Speed is logical pixels per
60 Hz frame, adjusted for frame time. Stop pauses movement; a successful Run
starts it again. Arrow keys used in Monaco never move the avatar. Avatar origin
is its feet, coordinates increase right/down; ground is y=240. The preview has a
480 × 264 logical world fitted uniformly inside the supplied canvas frame.

## Minimal implementation changes

- Reuse `Phase2PreviewPage`, `Phase2Workspace`, `JavaEditor`, `ActivityPanel`,
  `LearnerLayout` and `PhaserCanvas`; select the Variables bridge only for L2P2.
- `shared/variablesContract.mjs` owns the fixed Main shell, safe starter fallback
  and rendering-state schema. The Supabase starter body is used only when its
  shell matches the controlled contract. Header/footer edits in Monaco are
  rejected. The backend accepts only the body, not arbitrary complete classes.
- Add one authenticated native HTTP route:
  `POST /api/activities/L2P2/executions` with `{"mainBody":"..."}`. Existing auth,
  origin, input/body limits, timeout and rate/concurrency limits apply. API keys
  stay exclusively on the server. The existing `/api/executions` is unchanged.
- `server/src/activities/variablesSource.js` tokenizes every source byte and parses
  the activity's constrained Java grammar. `variablesHarness.js` builds a new
  known Main class around that verified body, executes real Java through the
  existing provider, and captures the actual values in scope after declarations.
- `variablesExecution.js` decodes and validates the protocol and typed state.
  `validators/variablesActivity.js` separately checks the five required types and
  task values. No learner-progress or Dunia Assist service is called.
- `VariablesCanvas` / `Phase2Scene.js` preload the existing assets and create one
  Hello Dunia-owned sprite and text label. A validated result is applied as one
  state update; compilation/runtime/schema/protocol failures leave it unchanged.

## Controlled language and trust boundary

This is a declarations activity, not arbitrary-Java instrumentation. The parser
accepts exactly one declaration for each required variable, in any order, plus
optional `System.out.println()` statements. Expressions support the five names,
string/number/boolean literals, parentheses, arithmetic, comparisons and Boolean
operators. Java itself evaluates expressions and enforces its type rules; the
server does not simulate Java in JavaScript. Missing semicolons or unsupported
syntax get a separate `sourceDiagnostic`; valid grammar with Java type errors
still reaches the real compiler. Loops, imports, extra classes/methods, reflection,
files, arbitrary calls, assignments and unknown identifiers are not accepted in
this activity. L1P2 still supports full Java source.

The tokenizer understands strings, escapes and comments; it cannot mistake a
variable name printed in a string or comment for a declaration. CR/CRLF are
canonicalized before both parsing and compilation. Java source Unicode escapes
are rejected, including inside comments, to prevent pre-lexing escape attacks.
The grammar rejects class/method closing braces and all references to internal
helper identifiers. Source is never inserted using regex searches for a main
method or the last closing brace. Lexer regular expressions recognize individual
tokens only; a recursive expression/statement parser consumes the whole stream.

## Private wire protocol

The harness saves the original output stream in a private helper and redirects
the learner's `System.out.println()` to a captured console buffer. Only the
harness can access the original stream. After success it captures all five typed
locals directly. A `finally` block also returns console text when an exception
occurs, without making failed execution state eligible for application.

The original stream carries exactly one base64-encoded binary envelope:

1. Big-endian version integer and a per-request random 128-bit nonce.
2. Length-prefixed UTF-8 console output, capped at 16 KiB, and a truncation flag.
3. A state-present flag, followed by int32 x/y, length-prefixed UTF-8 name,
   IEEE-754 double speed, and one-byte Boolean visibility.

The decoder checks canonical base64, version, nonce, lengths, strict UTF-8,
Boolean bytes and exact end-of-buffer. No stdout markers are searched. The
capability restriction in the source grammar is essential: a nonce alone would
not secure a harness executing unrestricted malicious Java. Printed fake markers
or JSON remain nested console data and cannot replace the captured typed values.
Never relax that grammar without replacing this boundary with equivalent
compiler/AST isolation or a provider-supported isolated output channel.

API responses return normal `stdout`, unchanged `stderr`, `compile_output`,
provider `status`, `gameState`, `bridgeError`, `sourceDiagnostic`, and independent
`activityValidation`. Internal frame bytes never reach the learner console.
`diagnosticLineOffset: 2` explains the two added harness lines; original compiler
messages are retained, including OnlineCompiler's ambiguous Java status 11.

## Rendering safety versus task validation

Before application, both server and browser require exactly five keys, integer
coordinates in x=0..480 / y=0..240, a nonempty one-line name of at most 64 Unicode
characters, finite speed 0..10 and actual Boolean visibility. Declared Java types
are also checked against the parsed declarations. Unsafe values return no state.
The Phaser adapter validates again and uses a text object, never HTML or eval.

Safe alternative values are allowed for experimentation and affect the scene;
the separate validator still reports whether they match 80, 240, "Hello Dunia",
3.5 and true with the required declared types. A passing current-session attempt
enables Next, which returns to the Dunia 1 level list. That local completion stays
available while experimenting, but no score, attempt or progress row is written.
Reloading resets the local completion state. Persistent progress is separate work.

## Assets and Supabase content

The misnamed `shared/icons/l1_p1` folder was moved to
`shared/icons/levels/l2_p1`. The asset manifest now points to its board/pieces.
L2P2 uses the supplied `shared/icons/levels/l2_p2/sky.png` and
`lselect_level.png`, plus the existing Level 2 avatar idle/walk images. No image
content, fonts or shared palette were changed. Old identical world-folder board
assets remain for compatibility; runtime code uses the new canonical path.

Only L2P2's activity content/configuration was updated in Supabase: the starter no
longer includes reporting prints, bridge metadata describes the trusted protocol,
canvas/movement metadata matches the implemented behavior, and Learn explains
the focused-canvas controls. Validation metadata reflects the separate trusted
validator. No schema or learner-progress table was changed.

## Verification

- `npm --prefix server test`: protocol, parser escapes (including CR/comment
  attacks), render safety, separate grading and authenticated-route contract.
- `npm test`, `npm run lint`, `npm run build`: frontend contract and existing
  activities, lint and production build.
- `npm --prefix server run test:variables`: six real OnlineCompiler runs:
  required values, safe changed/hidden state, compiler error, runtime exception
  with prior console output, spoofed stdout markers and infinite speed rejection.
  All passed. Both Java error scenarios preserved status 11 and original stderr;
  neither supplied game state. The existing `test:java` also remains available.
- Browser end-to-end check: actual Monaco → native HTTP route → OnlineCompiler →
  Phaser, using isolated fixture authentication/public lesson data rather than a
  real learner session. Four real Java runs plus a controlled syntax diagnostic
  verified protected Main, all five mappings, movement speed, Stop, unchanged
  scene after errors, separate task validation and no horizontal overflow.
  No browser exceptions were observed. Auth verification itself has separate
  backend tests; this browser check does not claim a real-user sign-in test.

References: [Java DataOutputStream](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/DataOutputStream.html),
[Phaser Sprite](https://docs.phaser.io/phaser/concepts/gameobjects/sprite),
[OnlineCompiler Judge0 API](https://onlinecompiler.io/docs/judge0).
