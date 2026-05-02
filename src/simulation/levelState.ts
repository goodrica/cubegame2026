import {
  CubeOrientation,
  Direction,
  GameSnapshot,
  GridPosition,
  LevelData,
  MoveResult,
  TileState
} from '../core/types';
import { DEFAULT_ORIENTATION, rollOrientation } from './orientation';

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
    won: snapshot.won
  };
}

export function createInitialSnapshot(level: LevelData): GameSnapshot {
  const snapshot: GameSnapshot = {
    levelId: level.id,
    moveCount: 0,
    cube: {
      position: clonePosition(level.start),
      orientation: cloneOrientation(DEFAULT_ORIENTATION)
    },
    tiles: level.tiles.map((tile) => ({
      ...tile,
      required: tile.required ?? true,
      type: tile.type ?? 'normal',
      captured: false
    })),
    won: false
  };

  return resolveLanding(snapshot, level);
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
  direction: Direction
): GridPosition {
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
}

export function canMove(
  snapshot: GameSnapshot,
  level: LevelData,
  direction: Direction
): boolean {
  const target = getNextPosition(snapshot.cube.position, direction);

  if (
    target.row < 0 ||
    target.row >= level.height ||
    target.col < 0 ||
    target.col >= level.width
  ) {
    return false;
  }

  return Boolean(getTileAt(snapshot.tiles, target));
}

export function applyMove(
  snapshot: GameSnapshot,
  level: LevelData,
  direction: Direction
): MoveResult {
  if (!canMove(snapshot, level, direction)) {
    return {
      moved: false,
      snapshot
    };
  }

  const nextSnapshot = cloneSnapshot(snapshot);
  nextSnapshot.moveCount += 1;
  nextSnapshot.cube.position = getNextPosition(snapshot.cube.position, direction);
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
