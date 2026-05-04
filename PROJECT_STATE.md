# PROJECT_STATE

Last updated: May 4, 2026

## Project Goal

`Chroma Cube` is a relaxing but thoughtful 3D puzzle prototype where a cube rolls one tile at a time and captures tiles when the **bottom/touching face color** matches the tile color.

## Current Snapshot

- Version: `1.2.0` web/Three.js build, separate from the Unity build
- Stack: `TypeScript + Vite + Three.js`
- Core rule: capture uses cube **bottom** face
- Levels: playable campaign built through Level 35, with a runtime-injected world-cube Level 26
- Visual style: floating puzzle platform in space, subtle starfield motion with layered graphic overlays
- Camera interaction: mouse drag rotates puzzle left/right (yaw only)
- Movement mapping: player-selectable control mode (`camera-relative` default, `board-relative` optional)
- Audio: per-level ambient tracks integrated with clip-loop playback from downloaded music assets
- Latest level additions: Levels 27-35, ending with `Twelvefold Terrace`

## What Works Now

- Correct orientation tracking and logical move application
- Consistent face-color mapping between simulation and renderer
- Undo/restart/pause/level flow
- Restart reliability improved with animation-cancel + interaction-reset flow
- Level capture/win conditions and reset behavior
- Build/test pipeline (`npm run test`, `npm run build`)

## Known Issues / Risks

1. Vite bundle-size warning (>500 kB) is non-blocking but present.
2. Required vs optional tile distinction could be clearer in UX.
3. Touch controls are not implemented for board yaw rotation.

## Restart Commands

```bash
npm run test
npm run dev
```

Production check:

```bash
npm run build
```
