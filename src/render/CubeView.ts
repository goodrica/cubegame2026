import {
  BoxGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial
} from 'three';

import { FaceColorMap, LevelData } from '../core/types';
import { toColor } from './materials';

export class CubeView {
  readonly root = new Group();
  readonly mesh: Mesh;
  private readonly edgeLines: LineSegments;
  private faceColors: FaceColorMap;

  constructor(level: LevelData) {
    this.faceColors = level.cubeFaceColors;

    const geometry = new BoxGeometry(0.9, 0.9, 0.9);
    const materials = this.createMaterials(this.faceColors);
    this.mesh = new Mesh(geometry, materials);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 20;
    this.root.add(this.mesh);

    this.edgeLines = new LineSegments(
      new EdgesGeometry(geometry),
      new LineBasicMaterial({
        color: '#f8fbff',
        transparent: true,
        opacity: 0.42
      })
    );
    this.edgeLines.renderOrder = 21;
    this.root.add(this.edgeLines);
  }

  applyLevel(level: LevelData): void {
    const previous = this.mesh.material;
    this.faceColors = level.cubeFaceColors;
    this.mesh.material = this.createMaterials(this.faceColors);

    if (Array.isArray(previous)) {
      previous.forEach((material) => material.dispose());
    }
  }

  private createMaterials(faceColors: FaceColorMap): MeshPhysicalMaterial[] {
    return [
      faceColors.east,
      faceColors.west,
      faceColors.top,
      faceColors.bottom,
      faceColors.south,
      faceColors.north
    ].map(
      (colorId) =>
        new MeshPhysicalMaterial({
          color: toColor(colorId),
          roughness: 0.32,
          metalness: 0.04,
          clearcoat: 0.6,
          clearcoatRoughness: 0.2
        })
    );
  }
}
