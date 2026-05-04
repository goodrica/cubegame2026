# Chroma Cube

Playable prototype for a calm 3D puzzle game about rolling a color-faced cube across a grid and capturing tiles by matching the cube's bottom face (the touching face) to the tile color beneath it.

Current web build: `Version 1.2.0` (`TypeScript + Vite + Three.js`). This is the browser/WebGL version of Chroma Cube and should be tracked separately from the Unity build.

Suggested future title options:
- Prism Fold
- Hue Tumble
- Quiet Quarter

`Chroma Cube` remains the working title in the prototype.

## Why This Stack

This prototype uses `TypeScript + Vite + Three.js`.

I chose a web-based stack instead of Unity or Godot because the workspace started empty, and this path gives the fastest clean route to:
- deterministic cube orientation logic
- smooth 3D board presentation
- JSON-authored levels
- easy local running with `npm`
- maintainable separation between simulation, rendering, UI, and future content systems

It is also a strong fit for solo-iteration speed while keeping the codebase scalable enough for future tile types, accessibility options, and platform-specific input layers.

## Technical Plan

1. Keep the puzzle rules in pure simulation code that does not depend on Three.js.
2. Treat Three.js as a rendering and animation adapter over that state.
3. Use JSON level data so puzzle content can grow without scene duplication.
4. Keep the UI in DOM overlays so the playfield stays readable.
5. Verify the mechanic with scripted checks for orientation, capture, win, reset, and level solvability.

## Folder Structure

```text
.
├─ src/
│  ├─ app/            # App bootstrap and flow orchestration
│  ├─ audio/          # Placeholder sound hooks
│  ├─ core/           # Shared types, constants, controller
│  ├─ data/levels/    # Handcrafted JSON puzzle data
│  ├─ debug/          # Solver and verification helpers
│  ├─ input/          # Keyboard action mapping
│  ├─ render/         # Three.js scene, board, cube, camera
│  ├─ simulation/     # Pure move rules, orientation, capture logic
│  └─ ui/             # DOM HUD and overlays
├─ scripts/
│  └─ runChecks.ts    # Verification script
├─ index.html
├─ package.json
└─ README.md
```

## Run It

Requirements:
- Node.js 22 or newer

Commands:

```bash
npm install
npm run dev
```

Open the local Vite URL shown in the terminal.

Other useful commands:

```bash
npm run test
npm run build
```

## Controls

- `Arrow keys` or `WASD`: roll the cube
- `Controls: Camera/Board` HUD button: toggle movement mapping
  - `Camera` (default): movement follows current viewed rotation
  - `Board`: movement follows raw board axes
- `U` or `Z`: undo
- `R`: restart level
- `Esc`: pause
- `Enter` or `Space`: confirm menu actions

## Core Rules

- The cube rolls exactly one tile at a time in four cardinal directions.
- The roll animation is a physical tumble over the correct cube edge.
- When the cube lands, the color on its `bottom` face (touching the floor) is compared against the tile beneath it.
- If they match, that tile becomes captured.
- A level is complete when every required tile is captured.

## Cube Orientation Model

The cube keeps a logical orientation record with six named slots:

- `top`
- `bottom`
- `north`
- `south`
- `east`
- `west`

Each slot stores which original face currently occupies that position.

Move remaps:

- roll north: `top <- south`, `north <- top`, `bottom <- north`, `south <- bottom`
- roll south: `top <- north`, `south <- top`, `bottom <- south`, `north <- bottom`
- roll east: `top <- west`, `east <- top`, `bottom <- east`, `west <- bottom`
- roll west: `top <- east`, `west <- top`, `bottom <- west`, `east <- bottom`

The simulation applies these remaps immediately and deterministically.

The renderer keeps a lookup from logical orientations to world quaternions, so:
- reset and undo always snap to the correct visual orientation
- the animated tumble and the committed logical result stay in sync

## Level Set

The playable campaign is currently built out through Level 35, with `Cubewalk Core` as the special `world-cube` level at Level 26.

Early levels teach the mechanic gradually:

1. `Quiet Start`: basic one-move color match
2. `Turn To See`: teaches that orientation matters
3. `Soft Sequence`: short planning chain
4. `Color Weave`: multiple colors and routing decisions

Later levels broaden into larger routing puzzles. The newest milestone run covers Levels 27-35, growing from 16 to 32 floor tiles while keeping compact rectangle-style footprints. Level 35, `Twelvefold Terrace`, requires 12 captures.

The verification script confirms the current playable campaign is solvable.

## Audio Notes

The prototype uses lightweight synthesized SFX through Web Audio:
- soft roll sound
- capture chime
- victory cue

Background music now uses local track assets from the downloaded music packs, with per-level track assignment and clip looping for calmer pacing.

The star backdrop also uses layered image overlays from the downloaded graphics pack.

## Testing And Debugging

`npm run test` runs a scripted verification pass that checks:
- orientation remapping
- level 1 capture behavior
- undo behavior
- reset behavior
- solvability of all authored levels

The solver in `src/debug/solver.ts` is also useful for future level-authoring workflows.

## Restart / Dev Workflow Notes

- You only need `npm install` on first setup or when dependencies change.
- For regular iteration, use `npm run dev` and refresh/hot-reload.
- Restart flow now hard-resets in-flight animations and interaction locks, so both `R` and the Restart button should consistently return to playable state.

## Expansion Notes

Good next steps after this prototype:

1. Add tile modifiers:
   - fragile
   - one-way
   - repaint
   - portal
2. Add a subtle move history ribbon and optional solution playback
3. Add colorblind-safe patterns on cube faces and tiles
4. Add richer audio and ambient music support
5. Add save progress and puzzle completion tracking
6. Add touch input for tablet and mobile testing

## Notes On Visual Direction

The current presentation uses:
- an orthographic puzzle camera for readability
- soft lighting and restrained reflections
- minimal HUD panels that protect the board
- simple geometric assets with premium-material styling

The goal is not final art. The goal is a clean, testable, tactile prototype that proves the puzzle mechanic has depth.
