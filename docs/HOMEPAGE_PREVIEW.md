# Homepage preview — /activity/test1

An isolated draft of the updated Figma homepage. Sign in normally, then visit `/activity/test1`. The existing `/` homepage remains unchanged.

The preview uses Rayam, Level 4, 620/1000 XP and sample world statuses. These are visual fixtures: the preview does not read or save learner progress. World cards navigate to the existing world pages, where normal access rules still apply.

The platformer reuses existing sky, ground, avatar, walking animations, heart/coin and bullet artwork. Click the canvas to activate W/A/D and SPACE controls. W jumps, A/D move, and holding SPACE fires. STOP, canvas/window blur and tab hiding release held controls. The visible keycaps also work as pointer controls and can be replaced with the supplied icons later.

The second tab is labelled HELLO DUNIA (HD) and uses the requested phase guidance. The existing InstructionPanel retains its original content unless its preview prop is enabled. Mobile uses a stacked layout; desktop follows the homepage frame's two-column layout.

Main implementation files:

- `client/src/pages/HomePreviewPage.jsx`: sample data and composition.
- `client/src/components/home/HomePreviewGame.jsx`: game HUD and temporary keycap controls.
- `client/src/game/homepage/HomePreviewScene.js`: isolated platformer scene.
- `client/src/styles/homePreview.css`: preview-only desktop/mobile styling.
- `client/src/components/home/InstructionPanel.jsx`: optional preview tab content.
- `client/src/app/App.jsx`: authenticated preview route.

Validation: 99 frontend tests passed; lint and production build passed. Browser checks verified assets, both tabs, world cards, movement/jumping/shooting/stop, desktop/mobile viewport fitting and absence of runtime exceptions. No packages, database records, authentication rules or existing game scenes were changed.
