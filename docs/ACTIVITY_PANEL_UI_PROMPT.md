# Hello Dunia Activity Panel — reusable UI prompt

Copy the following prompt into a future UI request and replace the final placeholder.

```text
Update the Hello Dunia Activity Panel: the tabbed lesson information container containing Your Task, Learn, and Dunia Assist.

Inspect the current implementation before editing:
- client/src/features/learning/components/ActivityPanel.jsx
- client/src/styles/activity.css
- client/src/styles/typography.css
- client/src/styles/variables.css
- client/src/styles/phase2.css
- The containing activity page and its workspace layout styles.

Tab and React behavior:
- Keep the left-to-right order YOUR TASK, LEARN, DUNIA ASSIST.
- Select Your Task by default when ActivityPanel first mounts. Keep tab selection in React state; do not manipulate CSS classes directly to switch content.
- Preserve the shared component across activities and phases. Keep content driven by the existing activity data.
- Preserve tablist/tab/tabpanel roles, aria-selected, aria-controls, aria-labelledby, and the roving tabIndex.
- Left/Right arrows navigate tabs in visual order with wrapping; Home selects Your Task and End selects Dunia Assist. Move keyboard focus to the selected tab.
- Keep Dunia Assist input and conversation state while switching tabs. Preserve its existing connection status.

CSS and visual rules:
- Reuse the existing CSS classes, typography variables, shared Art component, and registered assets. Keep styles in the existing stylesheets and scope new rules to the Activity Panel or its layout variant.
- Use Ubuntu for headings, Ubuntu Condensed for lesson/task body text, and Ubuntu Mono for tabs, code, and assistant controls.
- Preserve existing typography: main heading 34px bold; subsection headings 20px bold; body text 20px with 1.2 line-height; tabs 20px bold monospace.
- Reuse --color-heading (#c78b00), --color-subheading (#7e5800), and --color-text (#434343).
- Preserve tab text #745100, 1px borders #cea35f, white inactive tabs, and #f2ebd9 selected tabs.
- Keep the 39px tab bar and rounded top tab corners (18px). Keep the white panel body, 1px border, rounded bottom corners (18px), and existing variant-specific padding.
- Preserve the task goal's light cream background (#fff7ec), rounded border, icon, numbered step badges, spacing, and line breaks.
- Respect existing phase and variables-layout size, position, height, and scrolling overrides; the base panel is 544px wide, but variants override geometry. Avoid a global fixed height or width that defeats those overrides.
- Keep long content readable within the available workspace. Preserve internal scrolling where defined, text wrapping, visible keyboard focus, and the surrounding stage scaling behavior.
- Preserve the header, sidebar, background, game canvas, editor, avatar, footer, and pixel assets unless the requested change explicitly concerns them.

Scope and verification:
- Keep changes focused on the requested UI behavior. Preserve activity content, retrieval, progression, validation, and database structure unless explicitly requested otherwise.
- Avoid new dependencies for routine styling or tab behavior.
- Run the existing build, lint, and test commands. Check initial selection, all three tab clicks, arrow/Home/End navigation, long content, and the existing activity/phase layout variants when a browser is available. Report any checks that could not be performed.

Requested change: [describe the UI change here]
```
