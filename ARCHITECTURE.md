# ARCHITECTURE

## High-Level Design

The project is simulation-first:
- **Simulation layer** is source of truth for game logic.
- **Render layer** visualizes state and animates transitions.
- **UI layer** handles menus/HUD/controls outside the 3D scene.
- **Data layer** stores handcrafted level definitions in JSON.

This keeps puzzle correctness testable and independent from visual effects.

## Module Boundaries

### 1) Simulation and Core State

- `src/simulation/orientation.ts`
  - Defines deterministic face remapping per move direction.
- `src/simulation/levelState.ts`
  - Applies moves, landing resolution, capture checks, win checks.
- `src/core/GameController.ts`
  - Runtime orchestrator for level load/reset/undo/next-level flow.

Rule (current):
- Capture tile if `cube.bottom face color == tile color`.

### 2) Rendering

- `src/render/GameRenderer.ts`
  - Scene, camera, lights, starfield, floating platform, animation loop.
  - Board yaw interaction via mouse drag (left/right only).
  - Camera-relative direction resolution based on live stage yaw.
  - Animation cancellation hooks used by restart/level transitions.
- `src/render/CubeView.ts`
  - Cube geometry and per-face materials.
- `src/render/BoardView.ts`
  - Tile meshes and captured-state visual update.
- `src/render/orientationQuaternion.ts`
  - Maps logical orientation states to exact render quaternions.
  - Critical to keep visible face colors consistent with logic.

### 3) Input/UI/Audio

- `src/input/InputController.ts`
  - Keyboard controls for movement and game actions.
- `src/ui/AppUI.ts`
  - DOM-based overlays, menus, HUD state presentation.
  - Player-toggleable control mode (`camera-relative` default, `board-relative` optional).
- `src/audio/AudioManager.ts`
  - SFX cues + ambient music track playback/switching.

### 4) Data and Verification

- `src/data/levels/levels.json`
  - Hand-authored level content.
- `src/debug/solver.ts`
  - Solvability search utility for level validation.
- `scripts/runChecks.ts`
  - Verification script for orientation, capture/reset, and solvability.

## Design Constraints

1. Puzzle readability over visual noise.
2. Subtle ambient motion only; never obscure tile/cube state.
3. Left/right board rotation only (no up/down tilt).
4. Keep logic deterministic and test-first for level iteration.
5. Restart/resume paths must clear interaction lock and in-flight animation state.

## Operational Assumption

Any rule, orientation, or level change should be followed by:

```bash
npm run test
npm run build
```
