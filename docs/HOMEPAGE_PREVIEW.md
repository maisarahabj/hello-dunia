# Homepage and authentication

The homepage at `/` uses the four approved frames from the [Figma file](https://www.figma.com/design/7jFpFFsesiAesy44Ny3v6V/for-codex): signed in (`1:6`), signed out (`1:326`), sign in (`1:650`) and registration (`1:977`). `/activity/test1` remains an alias of the same homepage.

Signed-in learners see their profile name and completion of active activities, excluding inactive historical phases from the denominator. XP and sample learner data are removed. Continue Learning opens the latest attempted activity when it is still available; without an execution attempt, it uses the most recently accessed available activity, then the first available unfinished lesson. New learners can open L1P1 without an existing progress row, matching the backend's existing first-lesson access rule.

Guests see public curriculum descriptions, Sign In and Register controls, and the same playable preview. Guest rendering never queries profiles, attempts or learner progress. World cards invite sign-in instead of displaying fictitious completion. Protected activity and world routes continue to require authentication.

The welcome card switches to `/login` or `/register` without removing the rest of the homepage. In registration, SIGN IN switches back to login and REGISTER submits the form. Registration supports both email-confirmation and immediate-session responses from Supabase. Logout returns to the public homepage. `/forgot-password` and `/reset-password` provide the password recovery flow shown by the sign-in link, including matching-password validation. Email confirmation and recovery delivery use the project's existing Supabase configuration and redirect settings.

The game preview retains its maximum 688 × 376 scene size, arrow-key movement, Spacebar firing, click-to-enable focus and STOP behavior. The ammo HUD follows the demo's actual ammo. No learner progress is saved by playing this preview. GET STARTED and HOW IT WORKS provide the homepage guidance.

## Artwork

Existing project branding, background, assistant, heart, coin, world and instruction artwork is reused. The following supplied Figma assets are stored locally in `client/public/assets/homepage/figma`; there are no temporary Figma URLs in application code.

| Local asset | Figma slot | Use |
| --- | --- | --- |
| `4b742713b455fad4.png` | `1:19` | Welcome avatar, 91 × 155 design slot |
| `f58211168946643b.png` | `1:18` | Welcome tile, 156 × 135 design slot |
| `8a1c537ee146f37e.svg` | `1:184` | Sidebar back button, original 41 × 41 root dimensions |
| `20f30bf04eed9865.png` | `1:139`, `1:143`, `1:147` | Keyboard key backgrounds |
| `8779264dfec2666f.png` | `1:126` onward | Ammo HUD |

Responsive styles preserve the desktop composition and stack the content on small screens. Mobile auth navigation brings the form into view. Visible assets were checked for successful loading and their rendered placement against the design frames.

## Validation

Frontend tests cover active-activity completion, new-learner access, last-attempt routing and unavailable destinations. Browser verification uses the real application with isolated mocked Supabase responses: guest rendering, both registration modes, sign-in errors/success, password recovery/update, logout, resume routing, and desktop/mobile fitting. These checks do not create live accounts or send emails. Existing Supabase per-learner SELECT policies and account provisioning trigger were inspected; this change does not alter database schema, grants, RLS or authentication settings.
