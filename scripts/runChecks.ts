import { GameController } from '../src/core/GameController';
import { DIRECTIONS } from '../src/core/constants';
import { CubeOrientation, Direction, FaceKey } from '../src/core/types';
import { LEVELS } from '../src/data/levels';
import { findSolution } from '../src/debug/solver';
import { getQuaternionForOrientation } from '../src/render/orientationQuaternion';
import { applyMove, createInitialSnapshot } from '../src/simulation/levelState';
import {
  DEFAULT_ORIENTATION,
  orientationKey,
  rollOrientation
} from '../src/simulation/orientation';
import { Vector3 } from 'three';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function verifyOrientation(): void {
  const north = rollOrientation(
    {
      top: 'top',
      bottom: 'bottom',
      north: 'north',
      south: 'south',
      east: 'east',
      west: 'west'
    },
    'north'
  );

  assert(north.top === 'south', 'North roll should move the south face to the top.');
  assert(north.north === 'top', 'North roll should move the top face to the north side.');
  assert(
    JSON.stringify(
      rollOrientation(
        rollOrientation(
          {
            top: 'top',
            bottom: 'bottom',
            north: 'north',
            south: 'south',
            east: 'east',
            west: 'west'
          },
          'east'
        ),
        'west'
      )
    ) ===
      JSON.stringify({
        top: 'top',
        bottom: 'bottom',
        north: 'north',
        south: 'south',
        east: 'east',
        west: 'west'
      }),
    'Rolling east then west should restore the original orientation.'
  );
}

function verifyRenderOrientationConsistency(): void {
  const states = enumerateOrientations();
  const localNormals: Record<FaceKey, Vector3> = {
    top: new Vector3(0, 1, 0),
    bottom: new Vector3(0, -1, 0),
    north: new Vector3(0, 0, -1),
    south: new Vector3(0, 0, 1),
    east: new Vector3(1, 0, 0),
    west: new Vector3(-1, 0, 0)
  };

  for (const orientation of states) {
    const quaternion = getQuaternionForOrientation(orientation);
    const expectedByOriginalFace = invertOrientation(orientation);

    for (const originalFace of Object.keys(localNormals) as FaceKey[]) {
      const worldNormal = localNormals[originalFace].clone().applyQuaternion(quaternion);
      const renderedSlot = axisToFaceSlot(worldNormal);
      const expectedSlot = expectedByOriginalFace[originalFace];

      assert(
        renderedSlot === expectedSlot,
        `Render mismatch: face ${originalFace} rendered as ${renderedSlot}, expected ${expectedSlot}.`
      );
    }
  }
}

function verifyCaptureAndReset(): void {
  const level = LEVELS[0];
  const initial = createInitialSnapshot(level);
  const moved = applyMove(initial, level, 'east');

  assert(moved.moved, 'Level 1 should allow an east move.');
  assert(
    moved.snapshot.tiles.find((tile) => tile.id === 'l1-goal')?.captured === true,
    'Landing on the matching tile should capture it.'
  );
  assert(moved.snapshot.won, 'Level 1 should be winnable in a single move.');

  const controller = new GameController(LEVELS);
  controller.loadLevel(0);
  controller.move('east');
  controller.undo();
  assert(
    controller.getSnapshot().moveCount === 0,
    'Undo should restore the previous move count.'
  );

  controller.move('east');
  controller.resetLevel();
  assert(
    controller.getSnapshot().moveCount === 0 && !controller.getSnapshot().won,
    'Reset should restore the opening snapshot.'
  );
}

function verifyLevelsSolvable(): void {
  for (const level of LEVELS) {
    const solution = findSolution(level);
    assert(solution !== null, `Expected ${level.name} to be solvable.`);
    console.log(`${level.index}. ${level.name}: ${(solution ?? []).length} moves`);
  }
}

function enumerateOrientations(): CubeOrientation[] {
  const queue: CubeOrientation[] = [{ ...DEFAULT_ORIENTATION }];
  const seen = new Set<string>();
  const results: CubeOrientation[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    const key = orientationKey(current);
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    results.push(current);

    for (const direction of DIRECTIONS) {
      queue.push(rollOrientation(current, direction as Direction));
    }
  }

  return results;
}

function invertOrientation(orientation: CubeOrientation): Record<FaceKey, FaceKey> {
  return {
    [orientation.top]: 'top',
    [orientation.bottom]: 'bottom',
    [orientation.north]: 'north',
    [orientation.south]: 'south',
    [orientation.east]: 'east',
    [orientation.west]: 'west'
  };
}

function axisToFaceSlot(normal: Vector3): FaceKey {
  const axisDots: Array<{ slot: FaceKey; dot: number }> = [
    { slot: 'top', dot: normal.dot(new Vector3(0, 1, 0)) },
    { slot: 'bottom', dot: normal.dot(new Vector3(0, -1, 0)) },
    { slot: 'north', dot: normal.dot(new Vector3(0, 0, -1)) },
    { slot: 'south', dot: normal.dot(new Vector3(0, 0, 1)) },
    { slot: 'east', dot: normal.dot(new Vector3(1, 0, 0)) },
    { slot: 'west', dot: normal.dot(new Vector3(-1, 0, 0)) }
  ];

  axisDots.sort((a, b) => b.dot - a.dot);
  return axisDots[0].slot;
}

verifyOrientation();
verifyRenderOrientationConsistency();
verifyCaptureAndReset();
verifyLevelsSolvable();
console.log('All Chroma Cube verification checks passed.');
