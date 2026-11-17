# Login and learner homepage

The homepage follows Figma file `bQ3pJ2VHhwuvwBMV0gtHPe`, frame `214:30`,
at 1512 × 982. The expanded world tray is the frame's hidden `217:152` group.
The stage fits both viewport dimensions inside a `100dvh` container. Its virtual
width/height expand to fill the available screen, while panels stay anchored to
the header, right edge, and bottom. World cards use a fluid grid. This preserves
the desktop design without page scrolling, including shorter/wider screens.

## Code locations

- `pages/LoginPage.jsx`: email/password form, submitting state, API errors.
- `features/auth/useAuthSession.js`: initial session and authentication events.
- `app/App.jsx`: protects pages and redirects after sign-in/sign-out.
- `pages/HomePage.jsx`: data loading, header/sidebar, welcome panel, Skills menu.
- `components/home/`: greenhouse, instruction tabs, expandable world cards, and Skills panel.
- `game/homepage/`: floor tile coordinates, eight-direction selection, Phaser scene.
- `services/dashboardService.js`: read-only dashboard data aggregation.
- `features/progress/dashboardProgress.js`: level summaries with explicit activity availability.
- `styles/typography.css`: Ubuntu, Ubuntu Condensed, and Ubuntu Mono roles.
- `styles/homepage.css`: Figma layout and temporary login styling.

The greenhouse remains one supplied PNG. The avatar is a separate texture,
anchored at its feet. Clicks inside the floor diamond snap to one of 25 tile
centres. Movement uses the matching eight-direction artwork. Wall/flower clicks
are ignored. New clicks replace the current destination; arrow keys work when
the canvas is focused. Reduced-motion preferences disable tweened travel.
The greenhouse is rendered 4% smaller to leave space above the world tray.
Directional APNG files in `shared/characters/avatar/walk/` now supply actual
walking frames. Phaser plays the appropriate four-frame animation only during
travel, then restores the matching standing texture. Reduced motion skips both
travel animation and the walk cycle.

`client/scripts/build-avatar-walk.py` (Python 3 + Pillow) extracts lossless sprite
sheets under `walk/generated/` and records frame metadata in `walkFrames.json`.
It skips APNG fallback/default images and preserves every original file. The
source spelling `font_right_walk.png` maps to `frontRight`; `back.png` maps to
`back`. All 32 extracted animation frames were compared with their sources.

The unused navigation chevron is removed. Skills opens from the second navigation
icon and extends from the bottom of the header to the bottom of the screen,
overlapping the world tray. Its three curriculum groups fit without scrolling.
It uses the supplied lesson/world icons and `completed.svg`, `incomplete.svg`,
and `lock.svg`. Completion is read from progress; incomplete marks an unfinished
level within an entered world, while a world with no progress/access shows locks.
An icon never grants access to an inactive lesson.

Both help tabs use wrapped text and content-sized cards rather than a fixed
panel height. The journey bar already reads `learnerprogress` completion and
the activity catalogue through `dashboardService.js`. Saving newly earned
completion still depends on the future validated activity flow.

## Data and remaining scope

Names and activity completion come from the signed-in learner. The Figma example
contains Level 4 and 620/1000 XP, but the database has no XP/learner-level fields
or scoring rule. The same panel therefore shows real completed/total activities.
Synthetic completion may appear in summaries, but inactive phases remain
unavailable. No frontend progress writes were introduced.

World cards now open world-level selection pages; completion badges are independent
of activity implementation, so completed dummy progress remains visible in every
world. L1P1 is implemented and opens directly from Intro & Output in Skills.
L1P2 currently has a preview page; the Java editor and L2 workspaces are next.
See `docs/L1P1.md` for current-attempt versus stored completion behaviour.
Achievements and Settings show explicit coming-soon dialogs. The Skills drawer
lists the current curriculum. The legacy `/worlds` and `/dev/scene` routes still
use their existing preview pages.

Figma's Starter MCP quota blocked further reads after the main and expanded
layouts were obtained, including the requested sidebar frame `228:942`. The
sidebar revision follows the supplied PDF page 4 and explicit user dimensions
(below header to screen bottom); the new frame's exact measurements remain
unverified. The alternate help-tab copy follows PDF page 2; its first
illustration still uses the available activities icon until the exact tile icon
can be obtained. The remaining main-frame assets match supplied local artwork.

Ubuntu Mono and Condensed files plus their Ubuntu Font Licenses were downloaded
from `google/fonts` (`ufl/ubuntumono` and `ufl/ubuntucondensed`). The Figma-exported
tray shapes and profile source are saved locally under `shared/ui/`. No temporary
Figma URLs are used at runtime. Original supplied images were not modified.

## Verification

Run `npm test`, `npm run lint`, and `npm run build`.
The model, movement, and availability suite contains ten tests.

An isolated headless Chrome session uses a fixture Supabase API to exercise
invalid/valid login, protected redirects, session reload, logout, tabs, world
expansion, unavailable activity locks, Skills, and Phaser movement/wall rejection.
The viewport/animation revision also verifies 1512×982, 1440×900, 1366×768,
1920×1080, 1024×720, and 390×844: no document scrolling, full-height Skills without
internal overflow, all three status icons using mixed fixture progress, wrapped
help contents, and walk-cycle frame changes followed by idle on arrival.
Browser fixtures are confined to the test profile; production has no mock login
or preview bypass. Authenticated reads against the actual project still need a
real test-account password entered into the login form locally.
