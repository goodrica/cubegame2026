# TASKS

Last updated: May 4, 2026

## In Progress

1. Improve play clarity for bottom-face matching (UX messaging + visual cues).
2. Tune camera-relative controls feel under smooth yaw rotation.

## Next

1. Add stronger required-tile emphasis:
   - Distinct border/glow/pattern for required targets.
   - Make optional tiles visibly secondary.
2. Add a "Reset View" control:
   - Keyboard shortcut and/or UI button to snap yaw to default.
3. Add touch rotation support:
   - One-finger drag for left/right board yaw.
4. Tune atmosphere by display profile:
   - Offer presets (subtle / balanced / vivid stars).

## Backlog

1. More handcrafted levels focused on bottom-face planning and late-game route readability.
2. Accessibility layer:
   - Colorblind-safe patterns on cube faces and tiles.
3. Performance pass:
   - Optional code splitting or chunking strategy to reduce build warning.
4. Advanced mechanics exploration:
   - Special tile types (one-way, fragile, recolor, portal).

## Completed (Recent)

1. Switched capture logic from top-face to bottom-face matching.
2. Fixed orientation/render consistency so face colors stay physically attached.
3. Added Level 6 with more than 15 active squares.
4. Replaced auto board spin with mouse drag yaw control.
5. Added floating-platform space look and improved star visibility.
6. Integrated ambient audio tracks into game-state/level flow.
7. Added per-level music tracks with clip-loop playback from downloaded music assets.
8. Added downloaded golden-star graphics as layered background overlays.
9. Added Level 7 (`Star Drift`) to the handcrafted puzzle set.
10. Added control mode toggle (`camera-relative` default, `board-relative` option).
11. Fixed restart reliability by canceling active animations and resetting interaction lock state.
12. Added Level 8 (`Moon Garden`) and Level 9 (`Aurora Loop`) with solver verification.
13. Built the playable campaign out through Level 35, with Levels 27-35 adding two floor tiles per level and Level 35 requiring 12 captures.
