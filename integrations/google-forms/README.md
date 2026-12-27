# Connect Hello Dunia feedback to Google Forms

The app renders `/feedback` with native Hello Dunia controls. Questions and sections are fetched on each opening from the configured Google Form through this Apps Script web app. No iframe, scraping, undocumented form endpoints, or hardcoded questionnaire content is used.

## One-time Google setup (owner action)

1. Open [Google Apps Script](https://script.google.com/) using the account that owns or can edit the existing form. Create a standalone project named `Hello Dunia Feedback`. This creates a script project, **not another Google Form**.
2. Replace `Code.gs` with the complete contents of [Code.gs](./Code.gs).
3. In Project Settings, enable **Show appsscript.json manifest file in editor**. Replace its contents with [appsscript.json](./appsscript.json).
4. In Project Settings → Script Properties, add:

   | Property | Value |
   | --- | --- |
   | `GOOGLE_FORM_ID` | `14qN8ABDxm64AD71a63vn1YkZ2MOqt-B_tJ-ahZTme5A` |
   | `GOOGLE_FORMS_SHARED_SECRET` | Copy the existing value of that name from local `server/.env.local`; keep it private |
   | `VALIDATION_AUDIT_CONFIRMED` | `true`, **after** checking the compatibility notes below |

5. Select `authoriseHelloDunia` in the editor and run it. Approve Forms access with the owning account. This function reads only the form title; it neither reads participant answers nor submits a response.
6. Deploy → New deployment → Web app. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and copy the URL ending in `/exec`. Public access lets the backend reach it; every useful request still requires a timestamped HMAC signature. If your Workspace administrator prohibits this deployment mode, the integration needs an approved alternative and cannot be enabled as written.
7. Put that URL in `server/.env.local` as `GOOGLE_FORMS_SCRIPT_URL`. The form ID and a private shared secret have already been prepared locally. Never put the shared secret in a `VITE_` variable or paste it into chat.
8. Restart the local backend. For Render, add the three backend variables below and deploy/restart the backend. No new frontend environment variable is needed.

```env
GOOGLE_FORM_ID=14qN8ABDxm64AD71a63vn1YkZ2MOqt-B_tJ-ahZTme5A
GOOGLE_FORMS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_FORMS_SHARED_SECRET=USE_THE_EXISTING_PRIVATE_LOCAL_VALUE
```

The backend also needs its existing `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` (or legacy service-role alternative) to authenticate the learner and save the boolean. Keep Render's `EXECUTION_ALLOWED_ORIGINS` set to the actual frontend origin; these endpoints reuse existing CORS handling. Vercel continues to use the existing `VITE_API_BASE_URL`.

**Questionnaire edits need no redeployment.** The page fetches fresh content and submissions revalidate it twice, in Node and Apps Script. If the Apps Script source itself changes, deploy a new **version** through Manage deployments, retaining its URL where possible.

## Supported configuration

Supported: short answer, paragraph, multiple choice, checkboxes, dropdown/list, linear scale, section headers and sequential page-break sections, help text and required flags. Five-point Likert choices including N/A are displayed exactly as configured. Scale values remain numeric and boundaries/labels come from Forms. Answers are mapped by stable item IDs.

Not supported: grids, checkbox grids, file uploads, date/time/duration, images/videos as questionnaire items, rating items, quizzes, conditional question/section branching, built-in Other options, automatic email collection, Google-account-only access, or one-response-per-Google-account restrictions. Unsupported serialised items/settings are shown explicitly and block submission; they are never silently skipped. Hello Dunia itself restricts submission to registered learners and deduplicates each account without forwarding their identity.

**Custom validation limitation:** FormApp exposes setters but not getters for all text/paragraph/checkbox validation rules. Therefore this integration cannot automatically discover every custom validation edit. Remove custom response-validation rules from the supported questions before setting `VALIDATION_AUDIT_CONFIRMED=true`. Re-audit if the owner changes those settings. Leave the property unset/false to block submission pending review. The backend still enforces required fields, option membership, unique checkbox selections, scale bounds and a 10,000-character limit per text answer. Do not claim arbitrary Google validation rules are mirrored automatically.

The form must be published/available for its intended respondents and accepting responses. Closing it is reflected on the next page load and checked again on submission. This integration does not change any form settings automatically.

## Privacy, completion and reminders

- Existing anonymous responses submitted outside this integration cannot be matched to learner accounts automatically. They are not read or modified.
- Only the learner's explicit questionnaire answers are submitted to Google Forms. No email, display name, Supabase ID, code or AI chat history is attached automatically. Google may retain its normal service/owner metadata.
- A server-generated opaque HMAC receipt token is kept only in Script Properties for retry protection. It is not a questionnaire answer and contains no raw identity. Do not add it as a hidden survey question.
- Apps Script stores the Google response receipt and submission state, **not copies of the answers**. It never returns existing participant responses or edit-response URLs to the app.
- Supabase stores only `public.profiles.feedback_submitted boolean not null default false`. The authenticated browser has SELECT-only access under the existing ownership RLS. Only the backend sets true after Google confirms acceptance. The migration is in `supabase/migrations/20261227183320_learner_feedback_status.sql`; it was applied and verified against the existing project with the owner's approval. No survey-response table was created.
- If Google accepts a response but saving the flag fails, the app shows genuine acceptance and offers **SYNC STATUS**. This recovers the same receipt and updates the flag without another response.
- The learner sidebar replaces Settings with Feedback. Guests and admins receive no feedback invitation. Admin Settings remains unchanged.
- The first invitation occurs six minutes after entering a learner view; each window lasts fifteen seconds and starts every six minutes. Its clock survives route changes in the same tab. Logout clears it. The pointer floats vertically; reduced-motion preferences disable that movement.
- The reminder reads the completion flag on mount, focus and every six minutes, so completion on another device is reflected on the next check. It never treats an unavailable status as permission to nag.
- Draft answers are kept in sessionStorage for the current account and tab, retained through section changes, schema updates and recoverable failures. They are not saved to Supabase. After a schema change, compatible values remain but the participant must review the updated questionnaire before submitting. Clearing browser storage removes the local draft.

## Retry and operational limits

The same account and configured form always use the same opaque receipt token. Apps Script serialises submissions with a script lock and persists an intent before calling `FormResponse.submit()`. Accepted retries return the existing receipt. If execution stops between Google's acceptance and receipt persistence, it holds the submission as pending instead of risking a duplicate. The owner must reconcile that pending entry against Forms Responses; never delete a pending receipt and retry blindly. No automated response deletion/reconciliation is included.

Do not rotate the shared secret while unresolved submissions exist: it changes both the signature and receipt-token derivation. Reconcile pending submissions before rotating. Script Properties, Apps Script runtime and Forms usage quotas apply. This small UAT integration is not an unlimited response-processing service. If the properties store fills, new submissions fail before being sent rather than bypassing duplicate protection. Cache-based nonce replay protection is best effort; durable receipts provide the submission deduplication.

The Node API rate-limits separately from Java execution. Failed requests never mark feedback complete. All upstream errors are sanitised, no keys/answers are logged, and redirects can reach only Google's content host. Existing Java compilation, activity validation and progression are untouched.

## Test without contaminating research responses

1. Create a **separate test Google Form** with dummy versions of the supported question types and multiple sections. Do not use the actual research questionnaire for fabricated submissions.
2. Deploy a separate test script using that test Form ID, its own secret and validation-audit setting. Temporarily point only the local backend at those test values.
3. Use a dedicated learner account. Submit a genuine test response and confirm it appears in **that test Form's Responses tab**, and in its linked Google Sheet if one exists. The integration uses `FormResponse.submit()` rather than writing directly to Sheets.
4. Change titles/options, add/remove/reorder questions and sections, and reopen `/feedback`. Confirm the new version appears without building the frontend.
5. Check required fields, N/A, checkbox arrays, section navigation and retained answers. Edit the form while filling it; verify review is requested before submission.
6. Close the test form, add an unsupported item/branch, and simulate network failures. Verify no false success and no duplicate response on retry.
7. Verify the profile flag becomes true only after acceptance. Use a new dedicated account for independent tests rather than resetting real learners' completion flags. Test and research deployments share the current boolean completion feature, so never use a real research participant's account for a dummy submission.
8. Restore local settings to the research Form ID, research script URL and matching secret. Production should only receive voluntary participant feedback, never these fixtures.

Automated coverage lives in `client/tests/review.test.js`, `server/tests/review.test.js`, and `server/tests/googleFormsScript.test.js`. The Apps Script tests use an in-memory FormApp mock and perform no network calls or real submissions.

Official references: [FormResponse submission](https://developers.google.com/apps-script/reference/forms/form-response), [Apps Script web apps](https://developers.google.com/apps-script/guides/web), [TextItem validation API](https://developers.google.com/apps-script/reference/forms/text-item).
