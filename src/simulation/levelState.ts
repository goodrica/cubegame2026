import {
  CubeOrientation,
  Direction,
  GameSnapshot,
  GridPosition,
  LevelData,
  MoveResult,
  TileState,
  WorldCubeRuntimeState
} from '../core/types';
import { DEFAULT_ORIENTATION, rollOrientation } from './orientation';
import {
  LocalInput,
  WorldCubeMovementController,
  WorldCubeState
} from './worldCubeMovementController';

const WORLD_CUBE_SIZE = 4;

function clonePosition(position: GridPosition): GridPosition {
  return {
    row: position.row,
    col: position.col
  };
}

function cloneOrientation(orientation: CubeOrientation): CubeOrientation {
  return { ...orientation };
}

function cloneTiles(tiles: TileState[]): TileState[] {
  return tiles.map((tile) => ({ ...tile }));
}

export function cloneSnapshot(snapshot: GameSnapshot): GameSnapshot {
  return {
    levelId: snapshot.levelId,
    moveCount: snapshot.moveCount,
    cube: {
      position: clonePosition(snapshot.cube.position),
      orientation: cloneOrientation(snapshot.cube.orientation)
    },
    tiles: cloneTiles(snapshot.tiles),
    won: snapshot.won,
    worldCubeState: snapshot.worldCubeState
      ? cloneWorldCubeState(snapshot.worldCubeState)
      : undefined
  };
}

export function createInitialSnapshot(level: LevelData): GameSnapshot {
  const authoredTiles = level.tiles.map((tile) => ({
    ...tile,
    required: tile.required ?? true,
    type: tile.type ?? 'normal',
    captured: false
  }));
  const tiles =
    level.topology === 'torus'
      ? fillMissingTorusTiles(level, authoredTiles)
      : authoredTiles;

  const worldCubeController = isWorldCubeLevel(level)
    ? new WorldCubeMovementController({ worldSize: WORLD_CUBE_SIZE })
    : null;
  const worldCubeState = worldCubeController?.getState();
  const startPosition =
    worldCubeState && isWorldCubeLevel(level)
      ? worldCubeStateToGridPosition(level, worldCubeState, WORLD_CUBE_SIZE)
      : clonePosition(level.start);

  const snapshot: GameSnapshot = {
    levelId: level.id,
    moveCount: 0,
    cube: {
      position: startPosition,
      orientation: cloneOrientation(
        worldCubeState?.cubeOrientation ?? DEFAULT_ORIENTATION
      )
    },
    tiles,
    won: false,
    worldCubeState: worldCubeState
      ? cloneWorldCubeState(worldCubeState)
      : undefined
  };

  return resolveLanding(snapshot, level);
}

function fillMissingTorusTiles(level: LevelData, tiles: TileState[]): TileState[] {
  const byPosition = new Set(tiles.map((tile) => `${tile.row},${tile.col}`));
  const filled = [...tiles];

  for (let row = 0; row < level.height; row += 1) {
    for (let col = 0; col < level.width; col += 1) {
      const key = `${row},${col}`;
      if (byPosition.has(key)) {
        continue;
      }

      filled.push({
        id: `${level.id}-passive-${row}-${col}`,
        row,
        col,
        colorId: 'stone',
        required: false,
        type: 'normal',
        captured: false
      });
    }
  }

  return filled;
}

export function getTileAt(
  tiles: TileState[],
  position: GridPosition
): TileState | undefined {
  return tiles.find(
    (tile) =>
      tile.row === position.row &&
      tile.col === position.col &&
      tile.type !== 'inactive'
  );
}

export function getNextPosition(
  position: GridPosition,
  direction: Direction,
  level: LevelData
): GridPosition {
  const moved = (() => {
    switch (direction) {
      case 'north':
        return { row: position.row - 1, col: position.col };
      case 'south':
        return { row: position.row + 1, col: position.col };
      case 'east':
        return { row: position.row, col: position.col + 1 };
      case 'west':
        return { row: position.row, col: position.col - 1 };
    }
  })();

  if (level.topology !== 'torus') {
    return moved;
  }

  return {
    row: ((moved.row % level.height) + level.height) % level.height,
    col: ((moved.col % level.width) + level.width) % level.width
  };
}

function isInsideBounds(position: GridPosition, level: LevelData): boolean {
  return (
    position.row >= 0 &&
    position.row < level.height &&
    position.col >= 0 &&
    position.col < level.width
  );
}

function getTargetPosition(
  position: GridPosition,
  direction: Direction,
  level: LevelData
): GridPosition | null {
  const target = getNextPosition(position, direction, level);

  if (level.topology === 'torus') {
    return target;
  }

  if (!isInsideBounds(target, level)) {
    return null;
  }

  return target;
}

export function canMove(
  snapshot: GameSnapshot,
  level: LevelData,
  direction: Direction
): boolean {
  if (isWorldCubeLevel(level)) {
    return true;
  }

  const target = getTargetPosition(snapshot.cube.position, direction, level);

  if (!target) {
    return false;
  }

  return Boolean(getTileAt(snapshot.tiles, target));
}

export function applyMove(
  snapshot: GameSnapshot,
  level: LevelData,
  direction: Direction
): MoveResult {
  if (isWorldCubeLevel(level)) {
    const controller = new WorldCubeMovementController({
      worldSize: WORLD_CUBE_SIZE,
      initialState: snapshot.worldCubeState
        ? cloneWorldCubeState(snapshot.worldCubeState)
        : undefined
    });
    const worldMove = controller.move(directionToLocalInput(direction));

    const nextSnapshot = cloneSnapshot(snapshot);
    nextSnapshot.moveCount += 1;
    nextSnapshot.worldCubeState = cloneWorldCubeState(worldMove.state);
    nextSnapshot.cube.orientation = cloneOrientation(worldMove.state.cubeOrientation);
    nextSnapshot.cube.position = worldCubeStateToGridPosition(
      level,
      worldMove.state,
      WORLD_CUBE_SIZE
    );

    const resolved = resolveLanding(nextSnapshot, level);
    const landedTile = getTileAt(resolved.tiles, resolved.cube.position);
    const capturedTileId =
      landedTile &&
      landedTile.captured &&
      !getTileAt(snapshot.tiles, resolved.cube.position)?.captured
        ? landedTile.id
        : undefined;

    return {
      moved: true,
      snapshot: resolved,
      capturedTileId
    };
  }

  const target = getTargetPosition(snapshot.cube.position, direction, level);

  if (!target || !canMove(snapshot, level, direction)) {
    return {
      moved: false,
      snapshot
    };
  }

  const nextSnapshot = cloneSnapshot(snapshot);
  nextSnapshot.moveCount += 1;
  nextSnapshot.cube.position = target;
  nextSnapshot.cube.orientation = rollOrientation(
    snapshot.cube.orientation,
    direction
  );

  const resolved = resolveLanding(nextSnapshot, level);
  const landedTile = getTileAt(resolved.tiles, resolved.cube.position);
  const capturedTileId =
    landedTile &&
    landedTile.captured &&
    !getTileAt(snapshot.tiles, resolved.cube.position)?.captured
      ? landedTile.id
      : undefined;

  return {
    moved: true,
    snapshot: resolved,
    capturedTileId
  };
}

export function resolveLanding(
  snapshot: GameSnapshot,
  level: LevelData
): GameSnapshot {
  const nextSnapshot = cloneSnapshot(snapshot);
  const tile = getTileAt(nextSnapshot.tiles, nextSnapshot.cube.position);

  if (tile) {
    const bottomFaceKey = nextSnapshot.cube.orientation.bottom;
    const bottomColor = level.cubeFaceColors[bottomFaceKey];

    if (bottomColor === tile.colorId) {
      tile.captured = true;
    }
  }

  nextSnapshot.won = nextSnapshot.tiles
    .filter((tile) => tile.required && tile.type !== 'inactive')
    .every((tile) => tile.captured);

  return nextSnapshot;
}

function isWorldCubeLevel(level: LevelData): boolean {
  return level.mechanicsMode === 'world-cube';
}

function directionToLocalInput(direction: Direction): LocalInput {
  switch (direction) {
    case 'north':
      return 'up';
    case 'south':
      return 'down';
    case 'east':
      return 'right';
    case 'west':
      return 'left';
  }
}

function worldCubeStateToGridPosition(
  level: LevelData,
  state: WorldCubeState,
  worldSize: number
): GridPosition {
  const shellIndex = worldCubeStateToShellIndex(state, worldSize);

  return {
    row: Math.floor(shellIndex / level.width),
    col: shellIndex % level.width
  };
}

function worldCubeStateToShellIndex(state: WorldCubeState, worldSize: number): number {
  const half = (worldSize - 1) / 2;
  const surface = {
    x:
      state.faceNormal.x * half +
      state.faceRight.x * (state.tileU - half) +
      state.faceForward.x * (state.tileV - half),
    y:
      state.faceNormal.y * half +
      state.faceRight.y * (state.tileU - half) +
      state.faceForward.y * (state.tileV - half),
    z:
      state.faceNormal.z * half +
      state.faceRight.z * (state.tileU - half) +
      state.faceForward.z * (state.tileV - half)
  };

  const xIndex = Math.round(surface.x + half);
  const yIndex = Math.round(surface.y + half);
  const zIndex = Math.round(surface.z + half);
  let currentIndex = 0;

  for (let y = worldSize - 1; y >= 0; y -= 1) {
    for (let z = 0; z < worldSize; z += 1) {
      for (let x = 0; x < worldSize; x += 1) {
        const isBoundary =
          x === 0 ||
          y === 0 ||
          z === 0 ||
          x === worldSize - 1 ||
          y === worldSize - 1 ||
          z === worldSize - 1;

        if (!isBoundary) {
          continue;
        }

        if (x === xIndex && y === yIndex && z === zIndex) {
          return currentIndex;
        }

        currentIndex += 1;
      }
    }
  }

  return 0;
}

function cloneWorldCubeState(state: WorldCubeRuntimeState): WorldCubeRuntimeState {
  return {
    faceNormal: { ...state.faceNormal },
    faceRight: { ...state.faceRight },
    faceForward: { ...state.faceForward },
    tileU: state.tileU,
    tileV: state.tileV,
    cubeOrientation: { ...state.cubeOrientation }
  };
}
