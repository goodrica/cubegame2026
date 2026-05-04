import { DIRECTIONS } from '../core/constants';
import { Direction, GameSnapshot, LevelData } from '../core/types';
import { applyMove, createInitialSnapshot } from '../simulation/levelState';

function snapshotKey(snapshot: GameSnapshot): string {
  const cube = snapshot.cube;
  const orientation = [
    cube.orientation.top,
    cube.orientation.bottom,
    cube.orientation.north,
    cube.orientation.south,
    cube.orientation.east,
    cube.orientation.west
  ].join(',');
  const captured = snapshot.tiles.map((tile) => (tile.captured ? '1' : '0')).join('');
  return `${cube.position.row},${cube.position.col}|${orientation}|${captured}`;
}

function countCapturedRequired(snapshot: GameSnapshot): number {
  return snapshot.tiles.filter((tile) => tile.required && tile.captured).length;
}

export function findSolution(
  level: LevelData,
  maxStates = 250000
): Direction[] | null {
  const start = createInitialSnapshot(level);
  const queue: Array<{
    snapshot: GameSnapshot;
    path: Direction[];
    capturedRequired: number;
  }> = [{ snapshot: start, path: [], capturedRequired: countCapturedRequired(start) }];
  const seen = new Set<string>([snapshotKey(start)]);

  while (queue.length > 0 && seen.size <= maxStates) {
    const current = queue.shift();

    if (!current) {
      break;
    }

    if (current.snapshot.won) {
      return current.path;
    }

    for (const direction of DIRECTIONS) {
      const result = applyMove(current.snapshot, level, direction);

      if (!result.moved) {
        continue;
      }

      const key = snapshotKey(result.snapshot);
      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      const next = {
        snapshot: result.snapshot,
        path: [...current.path, direction],
        capturedRequired: countCapturedRequired(result.snapshot)
      };

      if (next.capturedRequired > current.capturedRequired) {
        queue.unshift(next);
      } else {
        queue.push(next);
      }
    }
  }

  return null;
}
