# Asset guide

The supplied artwork lives in `client/public/assets/`. Import the central
manifest from `client/src/lib/assets.js` rather than repeating filenames in UI
components or Phaser scenes:

```jsx
import { ASSETS } from '../lib/assets.js'

<img src={ASSETS.shared.backgrounds.greenhouse} alt="Greenhouse" />
<img src={ASSETS.shared.characters.avatar.front} alt="" />
```

The manifest prefixes URLs with Vite's `BASE_URL`, including when the application
is built for a subdirectory. It includes all 84 unique supplied images and font
files. Original filenames, dimensions, colours, and transparency are preserved.
No assets have been moved, renamed, or deleted.

The homepage implementation adds four official Ubuntu Mono/Condensed font files
and three Figma-exported UI assets (`shared/ui/`). The manifest now contains 91
entries. The walking revision adds eight generated sheets and the supplied
`incomplete.svg` reference, bringing the runtime manifest to 100 entries. APNG
sources remain untouched; their original filename mappings and frame metadata
are in `src/game/homepage/walkFrames.json`, with a regeneration helper at
`client/scripts/build-avatar-walk.py`.
L1P1 adds five supplied talk-pose references (front, front-left, front-right, left,
and right), bringing the runtime manifest to 105 entries. Back-facing poses have
no visible mouth and retain their existing standing texture while printing.
Font licenses accompany both added font families. The original inventory
and duplicate mappings below describe the initially supplied artwork.

## Available assets

| Manifest group | Contents |
|---|---|
| `shared.branding` | Header logos and navigation initials |
| `shared.backgrounds` | Grid background and greenhouse illustration |
| `shared.characters.avatar` | Eight facing directions |
| `shared.fonts.ubuntu` | Light, regular, medium, bold, and their italic styles |
| `shared.icons` | Navigation, homepage, skills, progress, world, and character icons |
| `worlds.shared` | Green progress dot |
| `worlds.world1.level2.shared` | Sky, platform tile, idle avatar, and movement frames |
| `worlds.world1.level2.phase1` | Matching board and four shape pieces |

The Ubuntu font license remains at
`client/public/assets/shared/fonts/ubuntu/UFL.txt`. Referencing a font URL does
not install the font in the UI; the shared UI stage will add the appropriate
`@font-face` declarations.

## Shared originals and semantic names

The inventory contains 61 PNGs, 44 SVGs, and eight TTFs. Hash comparison identifies
29 redundant copies. The manifest references one original for each unique asset:

| Duplicate files retained on disk | Manifest source |
|---|---|
| `shared/icons/homepage/avatar/*.png` | `shared/characters/avatar/*.png` |
| `worlds/world-1/level-2/phase-2/avatar/*.png` | `worlds/world-1/level-2/shared/avatar/*.png` |
| `shared/icons/navigation/nav_bottom/world_1.svg` through `world_3.svg` | Matching `shared/icons/sidebar/world_*.svg` |

`shared.icons.homepage.world1` is a different image from
`shared.icons.worlds.world1`, so both remain in the manifest. Similarly,
navigation and sidebar skills icons have separate entries.

Keys clarify ambiguous filenames without changing them: `skills.boolean`
references `bolean.svg`; `level2.shared.platformTile` references
`lselect_level.png`; `backgrounds.greenhouse` references `hp_bg.png`.

## Readiness and remaining assets

The shared UI and homepage have their main supplied assets. World 1 Level 1 has
no dedicated artwork yet, but its greenhouse and character can reference the
shared assets. World 2 and World 3 have no activity artwork yet.

Level 2's left-facing frames are labelled `L1`–`L4` and `L6`–`L9`; no `L5.png`
was supplied. The manifest preserves these labels and does not guess an animation
sequence. Only Ubuntu fonts are supplied; any additional typeface should be
identified from the design before adding it.

## Adding assets

Place application-wide images in `shared/`, world-wide images in
`worlds/world-1/shared/`, and assets used by both phases of a level in its
`shared/` folder. Put activity-only images in that activity's `phase-1/` or
`phase-2/` folder, then add a semantic manifest entry.

Use transparent PNGs for movable objects. Preserve crisp pixel edges in the
rendering code and keep scene behaviour in JavaScript, outside asset folders.
