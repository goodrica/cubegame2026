import rawLevels from './levels.json';

import { LevelData } from '../../core/types';

const NEW_LEVEL_FIVE: LevelData = {
  id: 'level-5',
  index: 0,
  name: 'Cubewalk Core',
  subtitle: 'Roll across a full 4x4x4 world cube shell.',
  hint:
    'Local controls stay consistent as you move between faces. Use movement to rotate the cube so the right color is on the bottom.',
  width: 8,
  height: 7,
  start: {
    row: 3,
    col: 4
  },
  cubeFaceColors: {
    top: 'mint',
    bottom: 'slate',
    north: 'amber',
    south: 'ocean',
    east: 'lavender',
    west: 'coral'
  },
  musicTrackId: 'meditative',
  backgroundOverlays: ['/backgrounds/golden-stars/1.png'],
  topology: 'torus',
  visualStyle: 'trippy-planet',
  mechanicsMode: 'world-cube',
  tiles: [
    { id: 'l5-a', row: 0, col: 0, colorId: 'amber', required: true },
    { id: 'l5-b', row: 1, col: 3, colorId: 'ocean', required: true },
    { id: 'l5-c', row: 2, col: 6, colorId: 'coral', required: true },
    { id: 'l5-d', row: 4, col: 1, colorId: 'mint', required: true },
    { id: 'l5-e', row: 5, col: 4, colorId: 'lavender', required: true },
    { id: 'l5-f', row: 6, col: 7, colorId: 'amber', required: true }
  ]
};

const CAMPAIGN_CLASSIC_LEVEL_LIMIT = 35;
const WORLD_CUBE_LEVEL_INDEX = 26;

const baseLevels = rawLevels as LevelData[];
const levelsWithoutFive = baseLevels.filter(
  (level) =>
    level.index <= CAMPAIGN_CLASSIC_LEVEL_LIMIT &&
    level.index !== WORLD_CUBE_LEVEL_INDEX &&
    level.index !== 5 &&
    level.id !== 'level-5'
);
const worldCubeLevel: LevelData = {
  ...NEW_LEVEL_FIVE,
  index: WORLD_CUBE_LEVEL_INDEX
};

export const LEVELS = [...levelsWithoutFive, worldCubeLevel]
  .sort((a, b) => a.index - b.index)
  .map((level) => ({
    ...level,
    topology: level.topology ?? 'plane',
    visualStyle: level.visualStyle ?? 'default',
    mechanicsMode: level.mechanicsMode ?? 'classic'
  }));
