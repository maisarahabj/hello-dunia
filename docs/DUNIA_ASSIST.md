# Dunia Assist

A non-directive Java tutor in the DUNIA ASSIST tab of every activity. It replies
only when asked, never edits or runs code, and cannot change progress. Activities
work normally without it.

## Run it locally

Add to `server/.env.local`, then restart the server:

- Free practice replies: `DUNIA_ASSIST_PROVIDER=mock`
- OpenAI: `DUNIA_ASSIST_PROVIDER=openai` and `OPENAI_API_KEY=...`
- Groq: `DUNIA_ASSIST_PROVIDER=groq` and `GROQ_API_KEY=...`

Other settings and their defaults are in `server/.env.example`. Keys belong only
in the server environment. `DUNIA_ASSIST_MODEL` selects the OpenAI model.

### Groq configuration

Use these settings in `server/.env.local` or the deployment environment:

```dotenv
DUNIA_ASSIST_PROVIDER=groq
GROQ_API_KEY=your-server-side-key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_BASE_URL=https://api.groq.com/openai/v1
```

The last two values are defaults and may be omitted. Choose a text model available
to your Groq account. Groq never reuses `OPENAI_API_KEY`, `DUNIA_ASSIST_API_KEY`,
`DUNIA_ASSIST_MODEL` or OpenAI reasoning parameters. Existing mock and OpenAI
configurations remain supported. The local `.env.local` is not rewritten or
switched away from mock without an actual Groq credential.

The adapter uses the installed OpenAI SDK's Chat Completions API with Groq's
[OpenAI-compatible endpoint](https://console.groq.com/docs/openai). It uses
[JSON Object Mode](https://console.groq.com/docs/structured-outputs#json-object-mode)
so configured text models do not need strict-schema support; the server validates
the same reply schema before applying the unchanged answer guard. Model reasoning
fields, tool calls, malformed output and truncated replies are never returned to
the learner. No tools are supplied. The unsupported Chat Completions `store`
parameter is omitted; OpenAI Responses requests continue to use `store: false`.

All existing timeout, output-token, request and daily limits apply. SDK retries
are disabled so provider errors do not multiply requests; answer regeneration
remains bounded by the existing guard. Groq SDK logging is disabled, and upstream
error text/headers are replaced with safe reason codes. HTTPS is required for
remote custom base URLs; credential-bearing URLs, query strings and fragments
are rejected. HTTP is allowed only on loopback for local verification.

Missing keys use the existing `not_configured` fallback. Invalid credentials,
rate limits, missing/decommissioned/blocked models, timeouts and other failures
use approved lesson hints with sanitized fallback codes such as
`provider_credentials`, `provider_limit`, `model_unavailable` and `timeout`.
Conversation history, progressive scaffolding, activity context, run-first
requirements, solution rejection and learner/activity isolation use the same
service as the other providers. No Java execution, activity validation, Supabase
schema changes are required for provider selection.

Verification includes a local Groq-compatible HTTP stub using the installed SDK,
configuration isolation, provider errors, malformed output, history/scaffolding,
blocked instructions and answer regeneration. Tests use synthetic credentials and
never contact Groq or read local secrets.

## How a message is handled

| Step | Module in `server/src/assist/` |
|---|---|
| Sign-in, size, per-minute and daily limits | `assistService.js` |
| Fresh activity, attempts, progress, hints and history | `context.js`, `attemptHistory.js` |
| Request type; Phase 2 debugging needs a run first | `eligibility.js` |
| Help level 1-3 for the current problem | `scaffolding.js` |
| Tutor rules and reply format | `instructions.js` |
| OpenAI Responses API, Groq Chat Completions, or the mock | `provider.js` |
| Answer check, one retry, then a lesson hint | `answerProfile.js`, `responseGuard.js` |
| Conversation and evaluation log | `conversationStore.js` |

Expected answers are used only by the server's reply check. They are not part of
the AI context. The check is rule based: it recognises activity statements in code
or words, answers split over replies, renamed copies and required visual inputs.
It cannot recognise every possible paraphrase, so test with real learners' questions.

Conceptual help is available in both phases, including after completion, without
opening predefined hints. Specific Phase 2 code debugging requires an execution
attempt. The current editor and visible Phase 1 interaction are sampled only when
the learner sends a message; this never executes code or changes the activity.
Context includes public objectives, Task and structured Learn content, the latest
two attempts and errors, viewed hints, progress and conversation history. Runtime
credentials are redacted before provider requests, history storage and replies.

Help progresses from conceptual to focused to targeted for repeated difficulty,
using attempts and previous assistance. A different difficulty resets specificity.
At the maximum level the tutor changes its explanation rather than supplying an
answer. Server checks also reject direct answers in ordinary prose and cumulative
answer fragments, while allowing unrelated Java examples and conceptual pseudocode.
Provider failures retain access to predefined hints. The tab refreshes its AI or
practice status after each reply.

Replies use a direct opening, short paragraphs, optional bold section labels,
lists where useful, comparison tables, and inline Java code. Each section uses
a Learn-style container, and tables scroll within the chat on smaller screens.
No emojis or unnecessary technical
details are requested. The chat renders these elements as safe React content;
raw HTML is never interpreted. A compact header and a padded bottom status line
leave more room for the conversation.

## Database

Apply in order, after `supabase/sql/phase1-progress.sql`:

1. `supabase/migrations/20261223090000_execution_diagnostics.sql`
2. `supabase/migrations/20261223091000_dunia_assist.sql`

Learners can read only their own rows and cannot write. Saving uses a signed
request, as progress does. Until the tables exist, conversations and recent runs
are kept in server memory and disappear on restart.

The inspected database currently lacks the Assist tables and detailed execution
columns. No migrations were applied during the contextual Groq integration;
session-memory fallback remains active. Older attempts without detailed errors
are explicitly identified as such rather than inventing compiler diagnostics.

## Evaluation data

`assistevents` has one row per reply or opened hint: phase, request type, help
level, error type, attempt, latency, tokens, check result, blocked requests and
fallback. It contains no messages or code. As the database owner:

```sql
select activity_id, request_category, assistance_level, count(*) as replies,
 count(*) filter (where blocked_solution_request) as answer_requests,
 count(*) filter (where fallback is not null) as fallbacks,
 round(avg(latency_ms)) as average_ms, sum(input_tokens + output_tokens) as tokens
from assistevents where kind = 'reply' group by 1, 2, 3 order by 1, 2, 3;
```

## Game-based beginner replies

The tutor connects explanations to the current lesson's game mechanic, with
Phase 1 visual interactions and Phase 2 code-to-game behaviour. Normal replies
target approximately 50–100 words, with shorter follow-ups. Drafts above 130
whitespace-separated words are rejected through the existing bounded retry and
lesson-hint fallback. Preferred sections
are Game connection, What's happening?, How does Java help?, and Your next move;
debugging uses What's wrong?, Why does this happen?, and Your next move. Simple
questions need fewer sections and every reply should end with one safe next step.

Saved attempts establish execution facts. Current code and learner-reported
screen feedback do not establish verified outcomes. The policy forbids inventing
values, objects or implementation details. This is model guidance, not a formal
factuality guarantee; the existing server solution guard remains in place.

Rendering supports bold headings (including trailing colons), emphasis, lists,
inline code, fenced examples and comparison tables without interpreting HTML.
Long replies reveal their opening, code scrolls within its container, and the
input remains outside the scrolling transcript. No new generated statistic,
state, array-slot or iteration widgets were added; visual explanations continue
to use existing text containers, tables and code. Thus no new component schema,
assets, game-state values or database changes are required.
