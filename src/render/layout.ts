import { GridPosition, LevelData } from '../core/types';

export const TILE_SIZE = 1;
export const TILE_GAP = 0.12;
export const TILE_HEIGHT = 0.08;
export const CUBE_SIZE = 0.9;
export const TILE_STEP = TILE_SIZE + TILE_GAP;
export const CUBE_SURFACE_OFFSET = 0.03;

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
  const world = gridToWorld(level, position);
  return {
    x: world.x,
    y: TILE_HEIGHT + CUBE_SIZE / 2 + CUBE_SURFACE_OFFSET,
    z: world.z
  };
}
