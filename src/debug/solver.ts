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

export function findSolution(
  level: LevelData,
  maxStates = 50000
): Direction[] | null {
  const start = createInitialSnapshot(level);
  const queue: Array<{ snapshot: GameSnapshot; path: Direction[] }> = [
    { snapshot: start, path: [] }
  ];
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
      queue.push({
        snapshot: result.snapshot,
        path: [...current.path, direction]
      });
    }
  }

  return null;
}
