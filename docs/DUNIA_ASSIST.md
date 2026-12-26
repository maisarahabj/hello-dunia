# Dunia Assist

A non-directive Java tutor in the DUNIA ASSIST tab of every activity. It replies
only when asked, never edits or runs code, and cannot change progress. Activities
work normally without it.

## Run it locally

Add to `server/.env.local`, then restart the server:

- Free practice replies: `DUNIA_ASSIST_PROVIDER=mock`
- Real AI: `DUNIA_ASSIST_PROVIDER=openai` and `OPENAI_API_KEY=...`

Other settings and their defaults are in `server/.env.example`. Keys belong only
in the server environment. The default model is a low-cost one; set
`DUNIA_ASSIST_MODEL` to change it.

## How a message is handled

| Step | Module in `server/src/assist/` |
|---|---|
| Sign-in, size, per-minute and daily limits | `assistService.js` |
| Fresh activity, attempts, progress, hints and history | `context.js`, `attemptHistory.js` |
| Request type; Phase 2 debugging needs a run first | `eligibility.js` |
| Help level 1-3 for the current problem | `scaffolding.js` |
| Tutor rules and reply format | `instructions.js` |
| OpenAI Responses API, or the mock | `provider.js` |
| Answer check, one retry, then a lesson hint | `answerProfile.js`, `responseGuard.js` |
| Conversation and evaluation log | `conversationStore.js` |

Expected answers are used only by the server's reply check. They are not part of
the AI context. The check is rule based: it recognises activity statements in code
or words, answers split over replies, renamed copies and required visual inputs.
It cannot recognise every possible paraphrase, so test with real learners' questions.

## Database

Apply in order, after `supabase/sql/phase1-progress.sql`:

1. `supabase/migrations/20261223090000_execution_diagnostics.sql`
2. `supabase/migrations/20261223091000_dunia_assist.sql`

Learners can read only their own rows and cannot write. Saving uses a signed
request, as progress does. Until the tables exist, conversations and recent runs
are kept in server memory and disappear on restart.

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
