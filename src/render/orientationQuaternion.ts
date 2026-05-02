import { Quaternion, Vector3 } from 'three';

import { DIRECTIONS } from '../core/constants';
import { CubeOrientation, Direction } from '../core/types';
import {
  DEFAULT_ORIENTATION,
  orientationKey,
  rollOrientation
} from '../simulation/orientation';

const ORIENTATION_QUATERNIONS = buildOrientationLookup();

export function getQuaternionForOrientation(
  orientation: CubeOrientation
): Quaternion {
  const key = orientationKey(orientation);
  return ORIENTATION_QUATERNIONS.get(key)?.clone() ?? new Quaternion();
}

function buildOrientationLookup(): Map<string, Quaternion> {
  const lookup = new Map<string, Quaternion>();
  const queue: Array<{ orientation: CubeOrientation; quaternion: Quaternion }> = [
    {
      orientation: DEFAULT_ORIENTATION,
      quaternion: new Quaternion()
    }
  ];

  while (queue.length > 0) {
    const current = queue.shift();

    if (!current) {
      break;
    }

    const key = orientationKey(current.orientation);
    if (lookup.has(key)) {
      continue;
    }

    lookup.set(key, current.quaternion.clone());

    for (const direction of DIRECTIONS) {
      const nextOrientation = rollOrientation(current.orientation, direction);
      const nextKey = orientationKey(nextOrientation);

      if (lookup.has(nextKey)) {
        continue;
      }

      const nextQuaternion = current.quaternion.clone();
      nextQuaternion.premultiply(directionQuaternion(direction));

      queue.push({
        orientation: nextOrientation,
        quaternion: nextQuaternion
      });
    }
  }

  return lookup;
}

function directionQuaternion(direction: Direction): Quaternion {
  switch (direction) {
    case 'north':
      return new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
    case 'south':
      return new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    case 'east':
      return new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);
    case 'west':
      return new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  }
}
