import { Matrix4, Quaternion, Vector3 } from 'three';
import { GridPosition, LevelData } from '../core/types';

export const TILE_SIZE = 1;
export const TILE_GAP = 0.12;
export const TILE_HEIGHT = 0.08;
export const CUBE_SIZE = 0.9;
export const TILE_STEP = TILE_SIZE + TILE_GAP;
export const CUBE_SURFACE_OFFSET = 0.03;

const WORLD_UP = new Vector3(0, 1, 0);

export interface SurfaceTransform {
  position: Vector3;
  normal: Vector3;
  quaternion: Quaternion;
}

export function gridToWorld(level: LevelData, position: GridPosition): {
  x: number;
  z: number;
} {
  const originX = ((level.width - 1) * TILE_STEP) / 2;
  const originZ = ((level.height - 1) * TILE_STEP) / 2;

  return {
    x: position.col * TILE_STEP - originX,
    z: position.row * TILE_STEP - originZ
  };
}

export function cubeCenterFor(level: LevelData, position: GridPosition): {
  x: number;
  y: number;
  z: number;
} {
  const surface = getTileSurfaceTransform(level, position);
  const offset = TILE_HEIGHT / 2 + CUBE_SIZE / 2 + CUBE_SURFACE_OFFSET;
  const center = surface.position
    .clone()
    .add(surface.normal.clone().multiplyScalar(offset));

  return { x: center.x, y: center.y, z: center.z };
}

export function getTileSurfaceTransform(
  level: LevelData,
  position: GridPosition
): SurfaceTransform {
  if (level.topology !== 'torus') {
    const world = gridToWorld(level, position);
    return {
      position: new Vector3(world.x, TILE_HEIGHT / 2, world.z),
      normal: WORLD_UP.clone(),
      quaternion: new Quaternion()
    };
  }

  const index = position.row * Math.max(level.width, 1) + position.col;
  const cell = getCubeShellCell(level, index);
  const { normal, east, south } = getFlatFaceFrame(cell.normal);
  const basis = new Matrix4().makeBasis(east, normal, south);
  const quaternion = new Quaternion().setFromRotationMatrix(basis);

  return {
    position: cell.position,
    normal,
    quaternion
  };
}

export function getPlanetRadius(level: LevelData): number {
  if (level.topology !== 'torus') {
    const boardWidth = Math.max(1, (level.width - 1) * TILE_SIZE + 1);
    const boardHeight = Math.max(1, (level.height - 1) * TILE_SIZE + 1);
    const footprint = Math.max(boardWidth, boardHeight);
    return Math.max(2.4, footprint * 0.92);
  }

  const count = Math.max(1, level.width * level.height);
  const side = getCubeShellSideLength(count);
  const halfSpan = ((side - 1) * TILE_SIZE) / 2 + TILE_SIZE * 0.55;
  return Math.max(1.9, halfSpan * 1.2);
}

function getFlatFaceFrame(normal: Vector3): {
  normal: Vector3;
  east: Vector3;
  south: Vector3;
} {
  const absX = Math.abs(normal.x);
  const absY = Math.abs(normal.y);
  const absZ = Math.abs(normal.z);

  if (absY >= absX && absY >= absZ) {
    if (normal.y >= 0) {
      return {
        normal: new Vector3(0, 1, 0),
        east: new Vector3(1, 0, 0),
        south: new Vector3(0, 0, 1)
      };
    }

    return {
      normal: new Vector3(0, -1, 0),
      east: new Vector3(1, 0, 0),
      south: new Vector3(0, 0, -1)
    };
  }

  if (absX >= absZ) {
    if (normal.x >= 0) {
      return {
        normal: new Vector3(1, 0, 0),
        east: new Vector3(0, 0, 1),
        south: new Vector3(0, 1, 0)
      };
    }

    return {
      normal: new Vector3(-1, 0, 0),
      east: new Vector3(0, 0, -1),
      south: new Vector3(0, 1, 0)
    };
  }

  if (normal.z >= 0) {
    return {
      normal: new Vector3(0, 0, 1),
      east: new Vector3(1, 0, 0),
      south: new Vector3(0, -1, 0)
    };
  }

  return {
    normal: new Vector3(0, 0, -1),
    east: new Vector3(-1, 0, 0),
    south: new Vector3(0, -1, 0)
  };
}

function getCubeShellSideLength(tileCount: number): number {
  let side = 2;

  while (side * side * side - Math.max(0, side - 2) ** 3 < tileCount) {
    side += 1;
  }

  return side;
}

function getCubeShellCell(level: LevelData, index: number): {
  position: Vector3;
  normal: Vector3;
} {
  const count = Math.max(1, level.width * level.height);
  const side = getCubeShellSideLength(count);
  const half = (side - 1) / 2;
  const shell: Array<{ position: Vector3; normal: Vector3 }> = [];

  for (let y = side - 1; y >= 0; y -= 1) {
    for (let z = 0; z < side; z += 1) {
      for (let x = 0; x < side; x += 1) {
        const isBoundary =
          x === 0 ||
          y === 0 ||
          z === 0 ||
          x === side - 1 ||
          y === side - 1 ||
          z === side - 1;

        if (!isBoundary) {
          continue;
        }

        const position = new Vector3(
          (x - half) * TILE_SIZE,
          (y - half) * TILE_SIZE,
          (z - half) * TILE_SIZE
        );
        const normal = dominantAxisNormal(position);
        shell.push({ position, normal });
      }
    }
  }

  const boundedIndex = ((index % shell.length) + shell.length) % shell.length;
  return shell[boundedIndex];
}

function dominantAxisNormal(position: Vector3): Vector3 {
  const absX = Math.abs(position.x);
  const absY = Math.abs(position.y);
  const absZ = Math.abs(position.z);

  if (absY >= absX && absY >= absZ) {
    return new Vector3(0, Math.sign(position.y) || 1, 0);
  }

  if (absX >= absZ) {
    return new Vector3(Math.sign(position.x) || 1, 0, 0);
  }

  return new Vector3(0, 0, Math.sign(position.z) || 1);
}
