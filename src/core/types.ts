export type Direction = 'north' | 'south' | 'east' | 'west';
export type ControlMode = 'camera-relative' | 'board-relative';

export type FaceKey =
  | 'top'
  | 'bottom'
  | 'north'
  | 'south'
  | 'east'
  | 'west';

export type TileType = 'normal' | 'inactive';
export type MusicTrackId =
  | 'melody-of-rain'
  | 'meditative'
  | 'lofi-short'
  | 'cinematic-cut'
  | 'hz-528'
  | 'afternoon-coffee-full'
  | 'afternoon-coffee-short'
  | 'afternoon-coffee-short-01'
  | 'afternoon-coffee-short-03-61sec'
  | 'lovely-luxury-main'
  | 'lovely-luxury-short-01'
  | 'birds'
  | 'top-flow-main-full'
  | 'top-flow-short-60sec'
  | 'top-flow-short-30sec';

export interface GridPosition {
  row: number;
  col: number;
}

export interface GridVector3 {
  x: number;
  y: number;
  z: number;
}

export interface CubeOrientation {
  top: FaceKey;
  bottom: FaceKey;
  north: FaceKey;
  south: FaceKey;
  east: FaceKey;
  west: FaceKey;
}

export type FaceColorMap = Record<FaceKey, string>;

export interface CubeState {
  position: GridPosition;
  orientation: CubeOrientation;
}

export interface TileDefinition extends GridPosition {
  id: string;
  colorId: string;
  required?: boolean;
  type?: TileType;
}

export interface TileState extends TileDefinition {
  captured: boolean;
}

export interface LevelData {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  hint: string;
  width: number;
  height: number;
  start: GridPosition;
  cubeFaceColors: FaceColorMap;
  tiles: TileDefinition[];
  musicTrackId?: MusicTrackId;
  backgroundOverlays?: string[];
  topology?: 'plane' | 'torus';
  visualStyle?: 'default' | 'trippy-planet';
  mechanicsMode?: 'classic' | 'world-cube';
}

export interface WorldCubeRuntimeState {
  faceNormal: GridVector3;
  faceRight: GridVector3;
  faceForward: GridVector3;
  tileU: number;
  tileV: number;
  cubeOrientation: CubeOrientation;
}

export interface GameSnapshot {
  levelId: string;
  moveCount: number;
  cube: CubeState;
  tiles: TileState[];
  won: boolean;
  worldCubeState?: WorldCubeRuntimeState;
}

export interface MoveResult {
  moved: boolean;
  snapshot: GameSnapshot;
  capturedTileId?: string;
}
