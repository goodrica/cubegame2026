import {
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  PlaneGeometry,
  ShadowMaterial
} from 'three';

import { GameSnapshot, LevelData, TileState } from '../core/types';
import { brighten, toColor } from './materials';
import { TILE_HEIGHT, TILE_SIZE, getTileSurfaceTransform } from './layout';

interface TileMeshEntry {
  mesh: Mesh;
  material: MeshPhysicalMaterial;
  state: TileState;
  baseColor: Color;
}

export class BoardView {
  readonly root = new Group();
  private readonly tiles = new Map<string, TileMeshEntry>();
  private readonly capturedAgeSeconds = new Map<string, number>();
  private boardShadow: Mesh | null = null;
  private static readonly CAPTURED_DARKEN_FACTOR = 0.85;
  private static readonly CAPTURED_EMISSIVE_INTENSITY = 0.95;
  private static readonly CAPTURED_FADE_DELAY_SECONDS = 4;
  private static readonly CAPTURED_FADE_DURATION_SECONDS = 3;
  private static readonly BASIC_TILE_COLOR = new Color('#d9e1ea');

  setLevel(level: LevelData, snapshot: GameSnapshot): void {
    this.clear();

    const tileFootprint = TILE_SIZE;
    const geometry = new BoxGeometry(tileFootprint, TILE_HEIGHT, tileFootprint);

    for (const tile of snapshot.tiles) {
      const color = tile.required ? toColor(tile.colorId) : toColor('#d9e1ea');
      const material = new MeshPhysicalMaterial({
        color,
        roughness: tile.required ? 0.36 : 0.55,
        metalness: 0.04,
        clearcoat: tile.required ? 0.45 : 0.1,
        clearcoatRoughness: 0.2,
        emissive: brighten(color, 0.08),
        emissiveIntensity: 0.02
      });
      const mesh = new Mesh(geometry, material);
      const surface = getTileSurfaceTransform(level, tile);
      mesh.position.copy(surface.position);
      mesh.quaternion.copy(surface.quaternion);
      mesh.scale.y = tile.captured ? 1.04 : 1;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.root.add(mesh);
      const entry = { mesh, material, state: tile, baseColor: color.clone() };
      this.tiles.set(tile.id, entry);
      if (tile.captured) {
        this.capturedAgeSeconds.set(tile.id, 0);
      }
      this.applyTileVisualState(entry, tile.captured, this.capturedAgeSeconds.get(tile.id) ?? 0);
    }

    if (level.topology !== 'torus') {
      const plane = new Mesh(
        new PlaneGeometry(level.width * 1.7, level.height * 1.7),
        new ShadowMaterial({ opacity: 0.06 })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 0.001;
      plane.receiveShadow = true;
      this.root.add(plane);
      this.boardShadow = plane;
    }
  }

  updateSnapshot(snapshot: GameSnapshot): void {
    for (const tile of snapshot.tiles) {
      const entry = this.tiles.get(tile.id);
      if (!entry) {
        continue;
      }

      const wasCaptured = entry.state.captured;
      entry.state = tile;
      entry.mesh.scale.y = tile.captured ? 1.04 : 1;

      if (tile.captured) {
        if (!wasCaptured) {
          this.capturedAgeSeconds.set(tile.id, 0);
        }
      } else {
        this.capturedAgeSeconds.delete(tile.id);
      }

      this.applyTileVisualState(entry, tile.captured, this.capturedAgeSeconds.get(tile.id) ?? 0);
    }
  }

  tick(deltaSeconds: number): void {
    for (const [tileId, entry] of this.tiles.entries()) {
      if (!entry.state.captured) {
        continue;
      }

      const nextAge = (this.capturedAgeSeconds.get(tileId) ?? 0) + deltaSeconds;
      this.capturedAgeSeconds.set(tileId, nextAge);
      this.applyTileVisualState(entry, true, nextAge);
    }
  }

  clear(): void {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
      disposeObject(child);
    }

    this.tiles.clear();
    this.capturedAgeSeconds.clear();
    this.boardShadow = null;
  }

  private applyTileVisualState(
    entry: TileMeshEntry,
    captured: boolean,
    capturedAgeSeconds: number
  ): void {
    if (!captured) {
      entry.material.color.copy(entry.baseColor);
      entry.material.emissive.copy(brighten(entry.baseColor, 0.08));
      entry.material.emissiveIntensity = 0.02;
      return;
    }

    const fadeProgress = Math.min(
      1,
      Math.max(
        0,
        (capturedAgeSeconds - BoardView.CAPTURED_FADE_DELAY_SECONDS) /
          BoardView.CAPTURED_FADE_DURATION_SECONDS
      )
    );

    const capturedColor = entry.baseColor
      .clone()
      .multiplyScalar(BoardView.CAPTURED_DARKEN_FACTOR);
    const fadedColor = BoardView.BASIC_TILE_COLOR.clone();
    entry.material.color.copy(capturedColor.lerp(fadedColor, fadeProgress));

    const capturedEmissive = brighten(entry.baseColor, 0.32);
    const fadedEmissive = brighten(BoardView.BASIC_TILE_COLOR, 0.05);
    entry.material.emissive.copy(capturedEmissive.lerp(fadedEmissive, fadeProgress));
    entry.material.emissiveIntensity =
      BoardView.CAPTURED_EMISSIVE_INTENSITY * (1 - fadeProgress) + 0.03 * fadeProgress;
  }
}

function disposeObject(object: Object3D): void {
  const mesh = object as Mesh;
  if (mesh.geometry) {
    mesh.geometry.dispose();
  }

  const material = mesh.material;
  if (Array.isArray(material)) {
    material.forEach((entry) => entry.dispose());
  } else if (material) {
    material.dispose();
  }

  for (const child of object.children) {
    disposeObject(child);
  }
}
