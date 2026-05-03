import { CubeOrientation, Direction } from '../core/types';
import { DEFAULT_ORIENTATION, rollOrientation } from './orientation';

export type LocalInput = 'up' | 'down' | 'left' | 'right';

export interface IntVector3 {
  x: number;
  y: number;
  z: number;
}

export interface FloatVector3 {
  x: number;
  y: number;
  z: number;
}

export interface WorldCubeState {
  faceNormal: IntVector3;
  faceRight: IntVector3;
  faceForward: IntVector3;
  tileU: number;
  tileV: number;
  cubeOrientation: CubeOrientation;
}

export interface EdgeTransition {
  crossedEdge: boolean;
  rotationAxis: IntVector3;
  rotationDegrees: 90;
  pivotPoint: FloatVector3;
  nextUpVector: IntVector3;
}

export interface MoveResult {
  state: WorldCubeState;
  worldPosition: FloatVector3;
  downVector: FloatVector3;
  transition?: EdgeTransition;
}

export class WorldCubeMovementController {
  readonly worldSize: number;
  readonly tileSize: number;
  readonly playerCubeSize: number;
  private state: WorldCubeState;

  constructor(options?: {
    worldSize?: number;
    tileSize?: number;
    playerCubeSize?: number;
    initialState?: Partial<WorldCubeState>;
  }) {
    this.worldSize = options?.worldSize ?? 4;
    this.tileSize = options?.tileSize ?? 1;
    this.playerCubeSize = options?.playerCubeSize ?? 1;

    if (this.worldSize < 2) {
      throw new Error('worldSize must be at least 2.');
    }

    const start = options?.initialState;
    this.state = {
      faceNormal: start?.faceNormal ?? { x: 0, y: 1, z: 0 },
      faceRight: start?.faceRight ?? { x: 1, y: 0, z: 0 },
      faceForward: start?.faceForward ?? { x: 0, y: 0, z: -1 },
      tileU: clampToGrid(start?.tileU ?? Math.floor(this.worldSize / 2), this.worldSize),
      tileV: clampToGrid(start?.tileV ?? Math.floor(this.worldSize / 2), this.worldSize),
      cubeOrientation: start?.cubeOrientation ?? { ...DEFAULT_ORIENTATION }
    };

    this.orthonormalizeFrame();
  }

  getState(): WorldCubeState {
    return cloneState(this.state);
  }

  getWorldPosition(state: WorldCubeState = this.state): FloatVector3 {
    return this.calculatePlayerCenter(state);
  }

  getDownVector(state: WorldCubeState = this.state): FloatVector3 {
    const worldPosition = this.calculatePlayerCenter(state);
    const toCenter = negate(worldPosition);
    return normalize(toCenter);
  }

  move(input: LocalInput): MoveResult {
    const start = cloneState(this.state);
    const { deltaU, deltaV } = inputToGridDelta(input);
    const attemptedU = start.tileU + deltaU;
    const attemptedV = start.tileV + deltaV;
    const crossesEdge =
      attemptedU < 0 ||
      attemptedU >= this.worldSize ||
      attemptedV < 0 ||
      attemptedV >= this.worldSize;

    if (!crossesEdge) {
      this.state.tileU = attemptedU;
      this.state.tileV = attemptedV;
      this.state.cubeOrientation = rollOrientation(
        this.state.cubeOrientation,
        inputToLocalRollDirection(input)
      );

      return {
        state: cloneState(this.state),
        worldPosition: this.calculatePlayerCenter(this.state),
        downVector: this.getDownVector(this.state)
      };
    }

    const moveWorld = inputToWorldTangent(start, input);
    const edgeAxis = normalizeInt(cross(start.faceNormal, moveWorld));
    const nextNormal = rotate90(start.faceNormal, edgeAxis);
    const nextRight = rotate90(start.faceRight, edgeAxis);
    const nextForward = rotate90(start.faceForward, edgeAxis);
    const wrappedTile = projectWrappedTile(start, input, {
      faceNormal: nextNormal,
      faceRight: nextRight,
      faceForward: nextForward
    }, this.worldSize, this.tileSize);

    this.state.faceNormal = nextNormal;
    this.state.faceRight = nextRight;
    this.state.faceForward = nextForward;
    this.state.tileU = wrappedTile.u;
    this.state.tileV = wrappedTile.v;
    this.state.cubeOrientation = rollOrientation(
      this.state.cubeOrientation,
      inputToLocalRollDirection(input)
    );

    const transition: EdgeTransition = {
      crossedEdge: true,
      rotationAxis: edgeAxis,
      rotationDegrees: 90,
      pivotPoint: this.calculateEdgePivot(start, input),
      nextUpVector: nextNormal
    };

    return {
      state: cloneState(this.state),
      worldPosition: this.calculatePlayerCenter(this.state),
      downVector: this.getDownVector(this.state),
      transition
    };
  }

  private calculatePlayerCenter(state: WorldCubeState): FloatVector3 {
    const halfWorld = (this.worldSize * this.tileSize) / 2;
    const faceCenter = scale(state.faceNormal, halfWorld);
    const uOffset = (state.tileU - (this.worldSize - 1) / 2) * this.tileSize;
    const vOffset = (state.tileV - (this.worldSize - 1) / 2) * this.tileSize;
    const surfacePoint = add(
      add(faceCenter, scale(state.faceRight, uOffset)),
      scale(state.faceForward, vOffset)
    );
    const cubeLift = this.playerCubeSize / 2;
    const center = add(surfacePoint, scale(state.faceNormal, cubeLift));
    return toFloat(center);
  }

  private calculateEdgePivot(state: WorldCubeState, input: LocalInput): FloatVector3 {
    const halfWorld = (this.worldSize * this.tileSize) / 2;
    const faceCenter = scale(state.faceNormal, halfWorld);
    const uOffset = (state.tileU - (this.worldSize - 1) / 2) * this.tileSize;
    const vOffset = (state.tileV - (this.worldSize - 1) / 2) * this.tileSize;
    const currentSurface = add(
      add(faceCenter, scale(state.faceRight, uOffset)),
      scale(state.faceForward, vOffset)
    );
    const halfTile = this.tileSize / 2;

    switch (input) {
      case 'up':
        return toFloat(add(currentSurface, scale(state.faceForward, halfTile)));
      case 'down':
        return toFloat(add(currentSurface, scale(state.faceForward, -halfTile)));
      case 'right':
        return toFloat(add(currentSurface, scale(state.faceRight, halfTile)));
      case 'left':
        return toFloat(add(currentSurface, scale(state.faceRight, -halfTile)));
    }
  }

  private orthonormalizeFrame(): void {
    this.state.faceNormal = normalizeInt(this.state.faceNormal);
    this.state.faceRight = normalizeInt(this.state.faceRight);
    this.state.faceForward = normalizeInt(cross(this.state.faceNormal, this.state.faceRight));

    if (lengthSq(this.state.faceForward) === 0) {
      this.state.faceForward = { x: 0, y: 0, z: -1 };
    }
  }
}

function inputToLocalRollDirection(input: LocalInput): Direction {
  switch (input) {
    case 'up':
      return 'north';
    case 'down':
      return 'south';
    case 'right':
      return 'east';
    case 'left':
      return 'west';
  }
}

function inputToGridDelta(input: LocalInput): { deltaU: number; deltaV: number } {
  switch (input) {
    case 'up':
      return { deltaU: 0, deltaV: 1 };
    case 'down':
      return { deltaU: 0, deltaV: -1 };
    case 'right':
      return { deltaU: 1, deltaV: 0 };
    case 'left':
      return { deltaU: -1, deltaV: 0 };
  }
}

function inputToWorldTangent(state: WorldCubeState, input: LocalInput): IntVector3 {
  switch (input) {
    case 'up':
      return state.faceForward;
    case 'down':
      return negate(state.faceForward);
    case 'right':
      return state.faceRight;
    case 'left':
      return negate(state.faceRight);
  }
}

function rotate90(vector: IntVector3, axis: IntVector3): IntVector3 {
  // +90 degrees around axis using Rodrigues formula with cos=0, sin=1.
  const crossTerm = cross(axis, vector);
  const dotTerm = scale(axis, dot(axis, vector));
  return normalizeInt(add(crossTerm, dotTerm));
}

function cloneState(state: WorldCubeState): WorldCubeState {
  return {
    faceNormal: { ...state.faceNormal },
    faceRight: { ...state.faceRight },
    faceForward: { ...state.faceForward },
    tileU: state.tileU,
    tileV: state.tileV,
    cubeOrientation: { ...state.cubeOrientation }
  };
}

function clampToGrid(value: number, worldSize: number): number {
  return Math.max(0, Math.min(worldSize - 1, value));
}

function add(a: IntVector3, b: IntVector3): IntVector3 {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z
  };
}

function scale(vector: IntVector3, amount: number): IntVector3 {
  return {
    x: vector.x * amount,
    y: vector.y * amount,
    z: vector.z * amount
  };
}

function negate(vector: IntVector3): IntVector3 {
  return scale(vector, -1);
}

function dot(a: IntVector3, b: IntVector3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: IntVector3, b: IntVector3): IntVector3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function lengthSq(vector: IntVector3): number {
  return dot(vector, vector);
}

function normalizeInt(vector: IntVector3): IntVector3 {
  const length = Math.sqrt(lengthSq(vector));
  if (length < 1e-6) {
    return { x: 0, y: 0, z: 0 };
  }

  return {
    x: snapAxis(vector.x / length),
    y: snapAxis(vector.y / length),
    z: snapAxis(vector.z / length)
  };
}

function snapAxis(value: number): number {
  if (Math.abs(value) < 1e-6) {
    return 0;
  }

  return value > 0 ? 1 : -1;
}

function toFloat(vector: IntVector3): FloatVector3 {
  return {
    x: vector.x,
    y: vector.y,
    z: vector.z
  };
}

function projectWrappedTile(
  current: WorldCubeState,
  input: LocalInput,
  nextFrame: Pick<WorldCubeState, 'faceNormal' | 'faceRight' | 'faceForward'>,
  worldSize: number,
  tileSize: number
): { u: number; v: number } {
  const halfWorld = (worldSize * tileSize) / 2;
  const currentSurface = calculateSurfacePoint(current, worldSize, halfWorld, tileSize);
  const moveWorld = inputToWorldTangent(current, input);
  const edgePoint = add(currentSurface, scale(moveWorld, tileSize / 2));
  const edgeAxis = normalize(cross(current.faceNormal, moveWorld));
  const inwardOnNextFace = normalize(rotate90(moveWorld, edgeAxis));
  const targetSurface = add(edgePoint, scale(inwardOnNextFace, tileSize / 2));

  const nextFaceCenter = scale(nextFrame.faceNormal, halfWorld);
  const rel = subtract(targetSurface, nextFaceCenter);
  const halfGrid = (worldSize - 1) / 2;

  const rawU = dot(rel, nextFrame.faceRight) / tileSize + halfGrid;
  const rawV = dot(rel, nextFrame.faceForward) / tileSize + halfGrid;

  return {
    u: clampToGrid(Math.round(rawU), worldSize),
    v: clampToGrid(Math.round(rawV), worldSize)
  };
}

function calculateSurfacePoint(
  state: Pick<WorldCubeState, 'faceNormal' | 'faceRight' | 'faceForward' | 'tileU' | 'tileV'>,
  worldSize: number,
  halfWorld: number,
  tileSize: number
): IntVector3 {
  const faceCenter = scale(state.faceNormal, halfWorld);
  const halfGrid = (worldSize - 1) / 2;
  const uOffset = (state.tileU - halfGrid) * tileSize;
  const vOffset = (state.tileV - halfGrid) * tileSize;
  return add(add(faceCenter, scale(state.faceRight, uOffset)), scale(state.faceForward, vOffset));
}

function subtract(a: IntVector3, b: IntVector3): IntVector3 {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z
  };
}

function normalize(vector: IntVector3): FloatVector3 {
  const length = Math.sqrt(lengthSq(vector));
  if (length < 1e-6) {
    return { x: 0, y: 0, z: 0 };
  }

  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length
  };
}
