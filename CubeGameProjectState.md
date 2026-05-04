# CubeGame Project State Checkpoint

Last updated: May 4, 2026

## 1) Project Goal

Build a polished, playable prototype of a relaxing 3D puzzle game (`Chroma Cube`) where:
- The player rolls a cube one tile at a time on a grid.
- Cube orientation is physically correct and tracked logically.
- A tile is captured when the **cube's bottom/touching face color** matches the tile color.
- Levels are handcrafted and progressively teach planning/orientation.
- Visual tone is calm, minimal, atmospheric, and readable.

Current version marker: `1.2.0` web/Three.js build. Keep this version line distinct from the separate Unity build.

---

## 2) Architecture Decisions

### Engine / Stack
- Web stack: `TypeScript + Vite + Three.js`
- Rationale: fast solo iteration, deterministic puzzle logic, and clean data-driven levels.

### Core Architecture
- **Simulation-first**:
  - Rules, orientation, move legality, capture, and win checks are pure logic modules.
  - Renderer visualizes simulation state and animates transitions.
- **Data-driven levels**:
  - Levels authored in `src/data/levels/levels.json`.
- **DOM UI + Three.js scene split**:
  - HUD/menus in DOM, board/cube in WebGL.
- **Verification workflow**:
  - `npm run test` validates orientation, capture/reset behavior, and solvability.

### Rule Clarification (Current)
- Capture uses **bottom face** (touching face), not top face.

---

## 3) Key Files And What They Do

### Core game state and rules
- `src/core/types.ts`
  - Shared types (directions, control mode, level data, snapshots).
- `src/core/GameController.ts`
  - Runtime state manager for load/reset/move/undo/next-level flow.
- `src/simulation/orientation.ts`
  - Deterministic face remapping per move direction.
- `src/simulation/levelState.ts`
  - Move application, landing resolution, capture checks, win checks.

### Rendering and visuals
- `src/render/GameRenderer.ts`
  - Three.js scene, camera, lights, floating platform, star/overlay background.
  - Mouse drag yaw rotation (left/right only).
  - Camera-relative input direction resolution.
  - Animation cancellation support for safe restart/state transitions.
- `src/render/CubeView.ts`
  - Cube mesh + per-face materials.
- `src/render/BoardView.ts`
  - Tile meshes and captured-state visual updates.
- `src/render/orientationQuaternion.ts`
  - Logical orientation to render quaternion mapping.

### Input, UI, audio
- `src/input/InputController.ts`
  - Keyboard input mapping.
- `src/ui/AppUI.ts`
  - HUD/menu overlays and control-mode toggle.
- `src/audio/AudioManager.ts`
  - Procedural SFX + per-level ambient music with clip-loop playback.

### Data and verification
- `src/data/levels/levels.json`
  - Current classic handcrafted levels.
- `src/debug/solver.ts`
  - Solvability search utility.
- `scripts/runChecks.ts`
  - Verification script (`npm run test`).

---

## 4) Current Progress

### Implemented gameplay
- Correct one-tile rolling in four cardinal directions.
- Orientation tracking and render consistency are implemented/tested.
- Bottom-face capture logic is implemented.
- Undo, restart, pause, level select, and next-level flow are implemented.

### Level/content status
- The playable campaign is built out through Level 35, with a runtime-injected world-cube level at Level 26.
- Latest additions:
  - Levels 27-35 add two floor tiles per level, from 16 to 32.
  - Level 35: `Twelvefold Terrace`, with 12 required captures.
- `npm run test` verifies the current playable campaign.

### Visual/audio status
- Floating platform look implemented.
- Space background includes subtle star motion plus downloaded golden-star overlays.
- Mouse drag rotates puzzle in yaw only.
- Control mode toggle available:
  - `camera-relative` (default)
  - `board-relative`
- Music integrated from downloaded local assets:
  - `melody-of-rain.mp3`
  - `meditative.wav`
  - `lofi-short.mp3`
  - `cinematic-cut.wav`
  - `hz-528.wav`

### Validation status
- `npm run test` passes.
- `npm run build` passes.

---

## 5) Known Bugs / Issues / Risks

1. Build warning (non-blocking):
   - Vite chunk warning still appears (>500 kB minified JS).
2. Required vs non-required tile clarity:
   - Visual distinction could be stronger.
3. Rotation input on touch:
   - Mouse yaw rotation exists; touch yaw not implemented yet.

---

## 6) Next Steps (Recommended Order)

1. Improve required tile readability:
   - Stronger target border/glow/pattern treatment.
2. Add touch support for yaw rotation.
3. Add optional reset-view action (snap yaw to default).
4. Continue expanding the level set with solver checks.
5. Optional bundle/chunk optimization pass.

---

## 7) Important Constraints / Assumptions

1. Capture rule is intentionally:
   - `capture if cube.bottom color == tile color`.
2. Render orientation must stay consistent with simulation orientation.
3. Rotation interaction remains yaw-only (no pitch).
4. Visual motion should stay subtle and not reduce puzzle readability.
5. `npm run test` is required before shipping rules/levels/control changes.

---

## 8) Quick Restart Commands

First setup only:

```bash
npm install
```

Daily workflow:

```bash
npm run test
npm run dev
```

Build check:

```bash
npm run build
```

Note: `npm install` is **not** required every time you restart the game.
