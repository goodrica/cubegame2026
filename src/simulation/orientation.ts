import { CubeOrientation, Direction } from '../core/types';

export const DEFAULT_ORIENTATION: CubeOrientation = {
  top: 'top',
  bottom: 'bottom',
  north: 'north',
  south: 'south',
  east: 'east',
  west: 'west'
};

export function rollOrientation(
  orientation: CubeOrientation,
  direction: Direction
): CubeOrientation {
  switch (direction) {
    case 'north':
      return {
        top: orientation.south,
        bottom: orientation.north,
        north: orientation.top,
        south: orientation.bottom,
        east: orientation.east,
        west: orientation.west
      };
    case 'south':
      return {
        top: orientation.north,
        bottom: orientation.south,
        north: orientation.bottom,
        south: orientation.top,
        east: orientation.east,
        west: orientation.west
      };
    case 'east':
      return {
        top: orientation.west,
        bottom: orientation.east,
        north: orientation.north,
        south: orientation.south,
        east: orientation.top,
        west: orientation.bottom
      };
    case 'west':
      return {
        top: orientation.east,
        bottom: orientation.west,
        north: orientation.north,
        south: orientation.south,
        east: orientation.bottom,
        west: orientation.top
      };
  }
}

export function orientationKey(orientation: CubeOrientation): string {
  return [
    orientation.top,
    orientation.bottom,
    orientation.north,
    orientation.south,
    orientation.east,
    orientation.west
  ].join('|');
}
