# World 1 coordinates and avatars

L2P2 starts at `(80, 0)` and shows a labelled grid in this activity only. Coordinates refer to the avatar's feet, with the origin at the lower left, X increasing right and Y increasing upward. Bounds remain X 0–480 and Y 0–240. Grid intervals are 40 units. L2P2 uses a coordinate grid without an added background fill or the platformer sky, clouds or ground; the grid is enlarged and its labels use a larger font. The avatar remains so learners can observe their variable assignments.

The starter declares and prints only avatarX. Partial Java programs can update declared properties; missing properties use the starting defaults (80, 0, Dunia, 0.0, true). These defaults never count towards completion. The backend requires all five correctly typed target declarations and references to those variables in println expressions. Literal console text does not count. The complete task still uses avatarY = 240 so the upward change is visible. Movement by keyboard is disabled in this coordinate lesson.

The matching activity content and configuration are applied to Supabase by `supabase/sql/l2p2-coordinate-grid.sql`. Existing saved completion remains preserved.

L3P1 has a vertical four-item checklist below its input. All existing conversion objectives remain required.

The shared L3P2/L4P2 scene now prepares the supplied avatar texture before creating its image. Previously the image was created first, leaving Phaser's missing-texture placeholder even after the texture became available. L2 uses the same supplied avatar family.

Validation includes real javac/java runs for starter, partial coordinates and complete printed declarations, backend completion and diagnostics checks, client tests, lint/build, and browser checks of the actual three game canvases and checklist.
