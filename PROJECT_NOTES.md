# Chroma Cube Project Notes

## Working Title

`Chroma Cube`

This is the current placeholder title for a relaxing 3D puzzle game prototype.

Current web build version: `1.2.0`. This repository state represents the browser/WebGL build using `TypeScript + Vite + Three.js`, not the Unity build.

## What We Are Trying To Build

The goal of this project is to build a thoughtful, calming, modern 3D puzzle game centered around a rolling cube.

Core idea:
- The player controls a cube on a square-grid board.
- The cube rolls exactly one tile at a time in the four cardinal directions.
- The cube must rotate physically correctly, like a real cube tumbling over an edge.
- Each face of the cube has its own color.
- Each tile on the board has a color.
- When the cube lands on a tile, that tile is captured if the color on the cube's bottom face (the touching face) matches the color of the tile beneath it.

The long-term design goal is a puzzle experience that feels:
- calm
- elegant
- tactile
- readable
- clever without being stressful

This prototype is focused on proving that the core mechanic is fun before adding larger systems.

## Current Prototype Goals

The current version is meant to provide:
- a playable 3D prototype
- correct cube orientation tracking
- visually readable tile capture rules
- a small handcrafted level set
- simple menu and level flow
- restart, pause, and undo support
- a clean foundation for future mechanics

## Current Tech Stack

This version is built as a browser game using:
- `TypeScript`
- `Vite`
- `Three.js`

This stack was chosen because it is fast to iterate on, easy to run locally, and clean for a solo prototype.

## Current Game Rules

1. The cube starts on a board tile.
2. You roll it one space at a time using directional input.
3. Every move changes which face is touching down.
4. When the cube comes to rest, the game compares:
   - the color of the cube's bottom face (touching the floor)
   - the color of the tile it landed on
5. If those colors match, the tile becomes captured.
6. A level is complete when all required tiles are captured.

## Current Player Controls

- `Arrow Keys` or `WASD`: move the cube
- `Controls: Camera/Board` button in HUD:
  - `Camera` (default): movement follows current viewed rotation
  - `Board`: movement follows fixed board axes
- `U` or `Z`: undo last move
- `R`: restart current level
- `Esc`: pause
- `Enter` or `Space`: confirm menu actions

## How To Load The Game

### Requirements

You need `Node.js` installed on the machine.

### First-Time Setup

Open a terminal in:

`C:\Users\ag\Downloads\Codex Projects\CubeGame`

Then run:

```bash
npm install
```

This installs the project dependencies.

You do not need to run `npm install` every time you restart the game. Only run it on first setup or when dependencies change.

### Start The Game Locally

Run:

```bash
npm run dev
```

Vite will print a local URL in the terminal, usually something like:

`http://localhost:5173/`

Open that address in a browser.

## How To Play

1. Launch the game in the browser.
2. On the main menu, click `Begin` or press `Enter`.
3. Use the arrow keys or `WASD` to roll the cube.
4. Watch the bottom/touching face color as the cube tumbles.
5. Land on tiles when the cube's bottom face matches the tile color.
6. Capture all required tiles to complete the puzzle.
7. Use undo and restart freely while solving.

## Current Level Structure

The playable campaign is currently built out through Level 35, with `Cubewalk Core` as the special `world-cube` level at Level 26. The early levels teach the mechanic gradually:

1. Basic first match
2. Orientation matters
3. Short planning sequence
4. Multi-color route planning
5. Compact challenge puzzle
6. Wider routing puzzle (`Open Meadow`)
7. Extended route puzzle (`Star Drift`)
8. Cross-lane setup puzzle (`Moon Garden`)
9. Broad loop sequencing puzzle (`Aurora Loop`)

Later classic levels expand into larger route-planning boards. The latest milestone additions are:
- Levels 27-35: compact rectangle-style boards that add two floor tiles per level
- Level 35: `Twelvefold Terrace`, with 32 floor tiles and 12 required captures

Level 26 is `Cubewalk Core`, which uses the `world-cube` mechanic.

New levels should be checked with the solver during authoring, then validated through the project test/build workflow.

## Current Visual Direction

The prototype is intentionally minimal and clean:
- modern 3D board
- darker background for stronger contrast
- camera pulled back to show more of the puzzle space
- cube visually kept on top of the board for better readability
- soft, premium-feeling materials instead of final art assets

## Audio Note

Tracks from the downloaded audio folders are integrated into `public/audio` and used by level progression with clip-loop playback:
- `melody-of-rain.mp3`
- `meditative.wav`
- `lofi-short.mp3`
- `cinematic-cut.wav`
- `hz-528.wav`

## Helpful Commands

Run verification checks:

```bash
npm run test
```

Create a production build:

```bash
npm run build
```

## Future Expansion Ideas

Once the core puzzle feel is solid, good next steps include:
- better audio integration
- more levels
- special tiles
- colorblind accessibility improvements
- mobile or touch controls
- progression and save data
- more polished effects and transitions

## Summary

This project is a polished early prototype for a relaxing 3D puzzle game about cube orientation, color matching, and route planning.

If someone returns to this project later, the immediate tasks are:
- run the game locally
- test the feel of the current puzzles
- refine readability and feedback
- expand mechanics carefully without losing the calm, elegant tone
