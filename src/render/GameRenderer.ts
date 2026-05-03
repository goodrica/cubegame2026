import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Clock,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer
} from 'three';

import { ControlMode, Direction, GameSnapshot, LevelData } from '../core/types';
import { BoardView } from './BoardView';
import { CubeView } from './CubeView';
import {
  CUBE_SIZE,
  TILE_STEP,
  cubeCenterFor,
  getPlanetRadius,
  getTileSurfaceTransform,
  gridToWorld
} from './layout';
import { getQuaternionForOrientation } from './orientationQuaternion';

interface Tween {
  duration: number;
  elapsed: number;
  update: (progress: number) => void;
  resolve?: () => void;
}

interface StarLayer {
  points: Points;
  spinSpeed: number;
  wobbleSpeed: number;
}

interface BackgroundOverlayLayer {
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  baseY: number;
  depthOffset: number;
  spinSpeed: number;
  driftSpeed: number;
  driftAmplitude: number;
}

const DEFAULT_LEVEL_OVERLAYS = [
  '/backgrounds/golden-stars/2.png',
  '/backgrounds/golden-stars/5.png',
  '/backgrounds/golden-stars/9.png'
];

export class GameRenderer {
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-8, 8, 8, -8, 0.1, 100);
  private readonly renderer: WebGLRenderer;
  private readonly clock = new Clock();
  private readonly boardView = new BoardView();
  private readonly cubeView: CubeView;
  private readonly tweens: Tween[] = [];
  private readonly targetCameraPosition = new Vector3();
  private readonly targetLookAt = new Vector3();
  private readonly boardGroup = new Group();
  private readonly starLayers: StarLayer[] = [];
  private readonly overlayLayers: BackgroundOverlayLayer[] = [];
  private readonly overlayTextures: Array<Texture | null> = [];
  private readonly textureLoader = new TextureLoader();
  private cameraHalfHeight = 7;
  private floatingTime = 0;
  private readonly floatingBaseY = 1.18;
  private overlayLoadVersion = 0;
  private animationRevision = 0;
  private platformMesh: Mesh | null = null;
  private platformHalo: Mesh | null = null;
  private cameraUpTarget = new Vector3(0, 1, 0);
  private userYaw = 0;
  private userYawTarget = 0;
  private draggingYaw = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private readonly dragYawSensitivity = 0.0042;
  private cameraOrbitYaw = 0;
  private cameraOrbitYawTarget = 0;
  private cameraOrbitPitch = 0.28;
  private cameraOrbitPitchTarget = 0.28;
  private readonly dragOrbitYawSensitivity = 0.006;
  private readonly dragOrbitPitchSensitivity = 0.004;

  private currentLevel: LevelData;
  private currentSnapshot: GameSnapshot;

  constructor(private readonly mount: HTMLDivElement, level: LevelData, snapshot: GameSnapshot) {
    this.currentLevel = level;
    this.currentSnapshot = snapshot;

    this.scene.background = new Color('#060c15');
    this.scene.fog = new FogExp2('#060c15', 0.018);

    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    this.mount.appendChild(this.renderer.domElement);

    this.cubeView = new CubeView(level);
    this.boardGroup.position.y = this.floatingBaseY;

    this.boardGroup.add(this.boardView.root);
    this.boardGroup.add(this.cubeView.root);
    this.scene.add(this.boardGroup);

    this.setupStarfield();
    this.setupBackgroundOverlays();
    this.setupLights();
    this.applyLevel(level, snapshot);
    this.connectDragControls();

    this.onResize();
    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.update);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.disconnectDragControls();
    this.boardView.clear();
    this.disposePlatform();
    this.disposeBackgroundOverlays();
    this.disposeStarfield();
    this.renderer.dispose();
    this.mount.removeChild(this.renderer.domElement);
  }

  applyLevel(level: LevelData, snapshot: GameSnapshot): void {
    this.currentLevel = level;
    this.currentSnapshot = snapshot;
    this.draggingYaw = false;
    this.userYaw = 0;
    this.userYawTarget = 0;
    this.cameraOrbitYaw = 0;
    this.cameraOrbitYawTarget = 0;
    this.cameraOrbitPitch = 0.28;
    this.cameraOrbitPitchTarget = 0.28;
    this.boardView.setLevel(level, snapshot);
    this.cubeView.applyLevel(level);
    this.updatePlatformForLevel(level);
    this.updateBackgroundForLevel(level);
    this.syncCube(snapshot);
    this.fitCamera(level);
  }

  syncSnapshot(snapshot: GameSnapshot): void {
    this.currentSnapshot = snapshot;
    this.boardView.updateSnapshot(snapshot);
    this.syncCube(snapshot);
  }

  cancelActiveAnimations(): void {
    this.animationRevision += 1;

    while (this.tweens.length > 0) {
      const tween = this.tweens.pop();
      tween?.resolve?.();
    }
  }

  resolveInputDirection(inputDirection: Direction, mode: ControlMode): Direction {
    if (mode === 'board-relative') {
      return inputDirection;
    }

    const intent = this.getCameraIntentVector(inputDirection);
    let bestDirection: Direction = 'north';
    let bestScore = -Infinity;

    for (const candidate of ['north', 'south', 'east', 'west'] as Direction[]) {
      const candidateVector = this.getBoardWorldVector(candidate);
      const score = intent.dot(candidateVector);

      if (score > bestScore) {
        bestScore = score;
        bestDirection = candidate;
      }
    }

    return bestDirection;
  }

  async animateMove(
    before: GameSnapshot,
    after: GameSnapshot,
    direction: Direction
  ): Promise<void> {
    const revision = this.animationRevision;
    this.currentSnapshot = after;
    this.boardView.updateSnapshot(after);

    const cubeRoot = this.cubeView.root;

    if (this.currentLevel.topology === 'torus') {
      const startSurface = getTileSurfaceTransform(this.currentLevel, before.cube.position);
      const endSurface = getTileSurfaceTransform(this.currentLevel, after.cube.position);
      const startPosition = cubeCenterFor(this.currentLevel, before.cube.position);
      const endPosition = cubeCenterFor(this.currentLevel, after.cube.position);
      const startQuaternion = startSurface.quaternion
        .clone()
        .multiply(getQuaternionForOrientation(before.cube.orientation));
      const endQuaternion = endSurface.quaternion
        .clone()
        .multiply(getQuaternionForOrientation(after.cube.orientation));

      await this.addTween(0.24, (progress) => {
        const eased = easeInOutCubic(progress);
        cubeRoot.position.set(
          lerp(startPosition.x, endPosition.x, eased),
          lerp(startPosition.y, endPosition.y, eased),
          lerp(startPosition.z, endPosition.z, eased)
        );
        cubeRoot.quaternion.copy(startQuaternion).slerp(endQuaternion, eased);
      });

      this.syncCube(after);
      return;
    }

    const start = cubeCenterFor(this.currentLevel, before.cube.position);
    const end = cubeCenterFor(this.currentLevel, after.cube.position);

    if (cubeRoot.parent !== this.boardGroup) {
      this.boardGroup.attach(cubeRoot);
    }

    cubeRoot.position.set(start.x, start.y, start.z);

    const pivot = new Group();
    const pivotPoint = this.getPivotPoint(before.cube.position, direction);
    pivot.position.copy(pivotPoint);
    this.boardGroup.add(pivot);
    pivot.attach(cubeRoot);

    const axisProperty = direction === 'north' || direction === 'south' ? 'x' : 'z';
    const targetAngle = this.getTargetAngle(direction);

    await this.addTween(0.24, (progress) => {
      const eased = easeInOutCubic(progress);
      pivot.rotation[axisProperty] = targetAngle * eased;
    });

    if (revision !== this.animationRevision) {
      if (cubeRoot.parent !== this.boardGroup) {
        this.boardGroup.attach(cubeRoot);
      }

      this.boardGroup.remove(pivot);
      return;
    }

    this.boardGroup.attach(cubeRoot);
    this.boardGroup.remove(pivot);
    cubeRoot.position.set(end.x, end.y, end.z);
    this.syncCube(after);
  }

  private syncCube(snapshot: GameSnapshot): void {
    if (this.cubeView.root.parent !== this.boardGroup) {
      this.boardGroup.attach(this.cubeView.root);
    }

    const center = cubeCenterFor(this.currentLevel, snapshot.cube.position);
    const surface = getTileSurfaceTransform(this.currentLevel, snapshot.cube.position);
    const orientation = getQuaternionForOrientation(snapshot.cube.orientation);
    const worldOrientation =
      this.currentLevel.topology === 'torus'
        ? surface.quaternion.clone().multiply(orientation)
        : orientation;

    this.cubeView.root.position.set(center.x, center.y, center.z);
    this.cubeView.root.quaternion.copy(worldOrientation);
  }

  private addTween(duration: number, update: (progress: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({
        duration,
        elapsed: 0,
        update,
        resolve
      });
    });
  }

  private setupLights(): void {
    const ambient = new AmbientLight('#9eb7d5', 1.22);
    this.scene.add(ambient);

    const keyLight = new DirectionalLight('#dceeff', 1.95);
    keyLight.position.set(8, 15, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    this.scene.add(keyLight);

    const fillLight = new AmbientLight(new Color('#4f84b9'), 0.36);
    this.scene.add(fillLight);
  }

  private fitCamera(level: LevelData): void {
    const boardWidth = Math.max(1, (level.width - 1) * TILE_STEP + 1);
    const boardHeight = Math.max(1, (level.height - 1) * TILE_STEP + 1);
    const footprint = Math.max(boardWidth, boardHeight);
    const trippy = this.isTrippyLevel();
    const distance = trippy ? 9.8 + footprint * 1.08 : 8 + footprint * 0.95;
    const center = gridToWorld(level, {
      row: (level.height - 1) / 2,
      col: (level.width - 1) / 2
    });

    this.targetLookAt.set(center.x, trippy ? 0.2 : 0.12, center.z);
    this.targetCameraPosition.set(
      center.x + distance * 0.64,
      trippy ? distance * 1.02 : distance * 1.22,
      center.z + distance * 0.84
    );
    this.camera.position.copy(this.targetCameraPosition);
    this.cameraUpTarget.set(0, 1, 0);
    this.camera.up.copy(this.cameraUpTarget);
    this.camera.lookAt(this.targetLookAt);

    this.cameraHalfHeight = trippy
      ? Math.max(6.2, footprint * 1.26)
      : Math.max(5.6, footprint * 1.18);
    this.camera.zoom = trippy ? 0.9 : 0.95;
    this.camera.updateProjectionMatrix();
  }

  private getPivotPoint(position: { row: number; col: number }, direction: Direction): Vector3 {
    const center = cubeCenterFor(this.currentLevel, position);
    const half = CUBE_SIZE / 2;
    const pivotY = center.y - half;

    switch (direction) {
      case 'north':
        return new Vector3(center.x, pivotY, center.z - half);
      case 'south':
        return new Vector3(center.x, pivotY, center.z + half);
      case 'east':
        return new Vector3(center.x + half, pivotY, center.z);
      case 'west':
        return new Vector3(center.x - half, pivotY, center.z);
    }
  }

  private getTargetAngle(direction: Direction): number {
    switch (direction) {
      case 'north':
        return -Math.PI / 2;
      case 'south':
        return Math.PI / 2;
      case 'east':
        return -Math.PI / 2;
      case 'west':
        return Math.PI / 2;
    }
  }

  private getCameraIntentVector(inputDirection: Direction): Vector3 {
    const forward = this.targetLookAt
      .clone()
      .sub(this.camera.position)
      .setY(0);

    if (forward.lengthSq() < 1e-6) {
      return this.getBoardWorldVector(inputDirection);
    }

    forward.normalize();
    const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();

    switch (inputDirection) {
      case 'north':
        return forward;
      case 'south':
        return forward.multiplyScalar(-1);
      case 'east':
        return right;
      case 'west':
        return right.multiplyScalar(-1);
    }
  }

  private getBoardWorldVector(direction: Direction): Vector3 {
    const base = directionToVector(direction);
    const boardVector = new Vector3(base.x, 0, base.z);
    return boardVector.applyAxisAngle(new Vector3(0, 1, 0), this.userYaw).normalize();
  }

  private setupStarfield(): void {
    this.starLayers.push(this.createStarLayer(1350, 28, 52, '#d7e7ff', 0.08, 0.016, 0.28, 0.72));
    this.starLayers.push(this.createStarLayer(920, 20, 40, '#a9c9f0', 0.065, -0.011, -0.2, 0.62));
    this.starLayers.push(this.createStarLayer(680, 14, 30, '#8eb8e6', 0.05, 0.009, 0.24, 0.5));
  }

  private createStarLayer(
    count: number,
    minRadius: number,
    maxRadius: number,
    color: string,
    size: number,
    spinSpeed: number,
    wobbleSpeed: number,
    opacity: number
  ): StarLayer {
    const geometry = new BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      const radius = minRadius + Math.random() * (maxRadius - minRadius);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3 + 0] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.65;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }

    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    const material = new PointsMaterial({
      color,
      size,
      sizeAttenuation: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending
    });

    const points = new Points(geometry, material);
    points.frustumCulled = false;
    this.scene.add(points);

    return {
      points,
      spinSpeed,
      wobbleSpeed
    };
  }

  private disposeStarfield(): void {
    for (const layer of this.starLayers) {
      this.scene.remove(layer.points);
      layer.points.geometry.dispose();
      (layer.points.material as PointsMaterial).dispose();
    }

    this.starLayers.length = 0;
  }

  private setupBackgroundOverlays(): void {
    const layerConfig = [
      { baseY: 7.4, depthOffset: 34, spinSpeed: 0.0055, driftSpeed: 0.08, driftAmplitude: 0.24, opacity: 0.42, width: 74, height: 48 },
      { baseY: 9.4, depthOffset: 46, spinSpeed: -0.0042, driftSpeed: 0.06, driftAmplitude: 0.28, opacity: 0.34, width: 86, height: 58 },
      { baseY: 12.1, depthOffset: 60, spinSpeed: 0.0031, driftSpeed: 0.05, driftAmplitude: 0.34, opacity: 0.28, width: 98, height: 68 }
    ];

    for (const config of layerConfig) {
      const material = new MeshBasicMaterial({
        transparent: true,
        opacity: config.opacity,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending
      });
      const geometry = new PlaneGeometry(config.width, config.height);
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);

      this.overlayLayers.push({
        mesh,
        baseY: config.baseY,
        depthOffset: config.depthOffset,
        spinSpeed: config.spinSpeed,
        driftSpeed: config.driftSpeed,
        driftAmplitude: config.driftAmplitude
      });
      this.overlayTextures.push(null);
    }
  }

  private updateBackgroundForLevel(level: LevelData): void {
    const overlayPaths =
      level.backgroundOverlays && level.backgroundOverlays.length > 0
        ? level.backgroundOverlays
        : DEFAULT_LEVEL_OVERLAYS;
    void this.setBackgroundOverlays(overlayPaths);
  }

  private async setBackgroundOverlays(paths: string[]): Promise<void> {
    const loadVersion = ++this.overlayLoadVersion;
    const selectedPaths = this.overlayLayers.map((_, index) => paths[index % paths.length]);

    try {
      const textures = await Promise.all(
        selectedPaths.map((path) => this.loadTexture(path))
      );

      if (loadVersion !== this.overlayLoadVersion) {
        for (const texture of textures) {
          texture.dispose();
        }
        return;
      }

      for (let index = 0; index < this.overlayLayers.length; index += 1) {
        const nextTexture = textures[index];
        const previousTexture = this.overlayTextures[index];
        const layer = this.overlayLayers[index];
        const material = layer.mesh.material;

        if (previousTexture && previousTexture !== nextTexture) {
          previousTexture.dispose();
        }

        this.overlayTextures[index] = nextTexture;
        material.map = nextTexture;
        material.needsUpdate = true;
      }
    } catch {
      // Keep the previous textures if any of the requested overlays fail to load.
    }
  }

  private loadTexture(path: string): Promise<Texture> {
    return new Promise((resolve, reject) => {
      this.textureLoader.load(
        path,
        (texture) => resolve(texture),
        undefined,
        (error) => reject(error)
      );
    });
  }

  private disposeBackgroundOverlays(): void {
    this.overlayLoadVersion += 1;

    for (const layer of this.overlayLayers) {
      this.scene.remove(layer.mesh);
      layer.mesh.geometry.dispose();
      layer.mesh.material.dispose();
    }

    for (const texture of this.overlayTextures) {
      texture?.dispose();
    }

    this.overlayLayers.length = 0;
    this.overlayTextures.length = 0;
  }

  private updatePlatformForLevel(level: LevelData): void {
    this.disposePlatform();
    const trippy = this.isTrippyLevel();

    if (trippy) {
      // Trippy levels are formed by tiles only; no separate base platform.
      return;
    }

    const boardWidth = Math.max(1, (level.width - 1) * TILE_STEP + 1);
    const boardHeight = Math.max(1, (level.height - 1) * TILE_STEP + 1);
    const radius = Math.max(boardWidth, boardHeight) * 0.78;

    const baseMaterial = new MeshStandardMaterial({
      color: '#141d2a',
      roughness: 0.62,
      metalness: 0.08,
      emissive: '#1f2c3f',
      emissiveIntensity: 0.18
    });
    const baseGeometry = new BoxGeometry(radius * 2.1, 0.52, radius * 2.1);
    this.platformMesh = new Mesh(baseGeometry, baseMaterial);
    this.platformMesh.position.y = -0.44;
    this.platformMesh.receiveShadow = true;
    this.platformMesh.castShadow = true;
    this.boardGroup.add(this.platformMesh);

    const haloMaterial = new MeshStandardMaterial({
      color: '#2b3748',
      roughness: 0.45,
      metalness: 0.06,
      emissive: '#364b63',
      emissiveIntensity: 0.16
    });
    const haloGeometry = new BoxGeometry(
      radius * 2.22,
      0.06,
      radius * 2.22
    );
    this.platformHalo = new Mesh(haloGeometry, haloMaterial);
    this.platformHalo.position.y = -0.12;
    this.boardGroup.add(this.platformHalo);
  }

  private disposePlatform(): void {
    if (this.platformMesh) {
      this.boardGroup.remove(this.platformMesh);
      this.platformMesh.geometry.dispose();
      (this.platformMesh.material as MeshStandardMaterial).dispose();
      this.platformMesh = null;
    }

    if (this.platformHalo) {
      this.boardGroup.remove(this.platformHalo);
      this.platformHalo.geometry.dispose();
      (this.platformHalo.material as MeshStandardMaterial).dispose();
      this.platformHalo = null;
    }
  }

  private connectDragControls(): void {
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onMouseUp);
  }

  private disconnectDragControls(): void {
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onMouseUp);
  }

  private readonly onResize = (): void => {
    const width = this.mount.clientWidth;
    const height = this.mount.clientHeight;
    const aspect = width / Math.max(height, 1);
    const size = this.cameraHalfHeight;

    this.camera.left = -size * aspect;
    this.camera.right = size * aspect;
    this.camera.top = size;
    this.camera.bottom = -size;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  };

  private readonly update = (): void => {
    const delta = this.clock.getDelta();
    this.floatingTime += delta;
    this.boardView.tick(delta);

    for (let index = this.tweens.length - 1; index >= 0; index -= 1) {
      const tween = this.tweens[index];
      tween.elapsed += delta;
      const progress = Math.min(1, tween.elapsed / tween.duration);
      tween.update(progress);

      if (progress >= 1) {
        this.tweens.splice(index, 1);
        tween.resolve?.();
      }
    }

    this.boardGroup.position.y = this.floatingBaseY + Math.sin(this.floatingTime * 0.2) * 0.055;
    this.boardGroup.rotation.x = Math.sin(this.floatingTime * 0.08) * 0.008;
    this.boardGroup.rotation.z = Math.sin(this.floatingTime * 0.11) * 0.009;
    const yawSmoothing = 1 - Math.pow(0.0005, delta);
    this.userYaw += (this.userYawTarget - this.userYaw) * yawSmoothing;
    const orbitYawSmoothing = 1 - Math.pow(0.0008, delta);
    const orbitPitchSmoothing = 1 - Math.pow(0.0008, delta);
    this.cameraOrbitYaw +=
      (this.cameraOrbitYawTarget - this.cameraOrbitYaw) * orbitYawSmoothing;
    this.cameraOrbitPitch +=
      (this.cameraOrbitPitchTarget - this.cameraOrbitPitch) * orbitPitchSmoothing;
    this.boardGroup.rotation.y = this.userYaw;

    for (const layer of this.starLayers) {
      layer.points.rotation.y += delta * layer.spinSpeed;
      layer.points.rotation.x = Math.sin(this.floatingTime * layer.wobbleSpeed) * 0.06;
    }

    for (const [index, layer] of this.overlayLayers.entries()) {
      layer.mesh.position.x = this.targetLookAt.x;
      layer.mesh.position.y =
        layer.baseY +
        Math.sin(this.floatingTime * layer.driftSpeed + index * 0.8) *
          layer.driftAmplitude;
      layer.mesh.position.z = this.targetLookAt.z - layer.depthOffset;
      layer.mesh.rotation.z += delta * layer.spinSpeed;
      layer.mesh.rotation.x = -0.19 + Math.sin(this.floatingTime * 0.04 + index) * 0.012;
    }

    this.updateCameraTargets(delta);
    this.camera.position.lerp(this.targetCameraPosition, 1 - Math.pow(0.001, delta));
    this.camera.up.lerp(this.cameraUpTarget, 1 - Math.pow(0.006, delta)).normalize();
    this.camera.lookAt(this.targetLookAt);
    this.renderer.render(this.scene, this.camera);
  };

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (event.button !== 0) {
      return;
    }

    this.draggingYaw = true;
    this.dragLastX = event.clientX;
    this.dragLastY = event.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
    event.preventDefault();
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.draggingYaw) {
      return;
    }

    const deltaX = event.clientX - this.dragLastX;
    const deltaY = event.clientY - this.dragLastY;
    this.dragLastX = event.clientX;
    this.dragLastY = event.clientY;

    if (this.isTrippyLevel()) {
      this.cameraOrbitYawTarget += deltaX * this.dragOrbitYawSensitivity;
      this.cameraOrbitPitchTarget = clamp(
        this.cameraOrbitPitchTarget - deltaY * this.dragOrbitPitchSensitivity,
        -0.32,
        0.78
      );
      return;
    }

    this.userYawTarget += deltaX * this.dragYawSensitivity;
  };

  private readonly onMouseUp = (): void => {
    if (!this.draggingYaw) {
      return;
    }

    this.draggingYaw = false;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private updateCameraTargets(delta: number): void {
    const trippy = this.isTrippyLevel();
    const center = cubeCenterFor(this.currentLevel, this.currentSnapshot.cube.position);
    const boardCenter = gridToWorld(this.currentLevel, {
      row: (this.currentLevel.height - 1) / 2,
      col: (this.currentLevel.width - 1) / 2
    });

    if (!trippy) {
      this.targetLookAt.set(
        center.x * 0.65 + boardCenter.x * 0.35,
        0.2,
        center.z * 0.65 + boardCenter.z * 0.35
      );
      return;
    }

    const radius = getPlanetRadius(this.currentLevel);
    const orbitRadius = radius * 1.24;
    const autoOrbit = this.floatingTime * 0.18;
    const orbit = autoOrbit + this.cameraOrbitYaw;
    const pitch = this.cameraOrbitPitch;
    const horizontalRadius = orbitRadius * Math.cos(pitch);
    const orbitHeight = orbitRadius * Math.sin(pitch);

    this.targetLookAt.set(center.x, center.y, center.z);
    this.targetCameraPosition.set(
      center.x + Math.cos(orbit) * horizontalRadius,
      center.y + orbitHeight,
      center.z + Math.sin(orbit) * horizontalRadius
    );
    this.cameraUpTarget.set(0, 1, 0);

    if (this.platformHalo) {
      this.platformHalo.rotation.y += delta * 0.12;
    }
  }

  private isTrippyLevel(): boolean {
    return (
      this.currentLevel.visualStyle === 'trippy-planet' ||
      this.currentLevel.topology === 'torus'
    );
  }
}

function easeInOutCubic(value: number): number {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function directionToVector(direction: Direction): { x: number; z: number } {
  switch (direction) {
    case 'north':
      return { x: 0, z: -1 };
    case 'south':
      return { x: 0, z: 1 };
    case 'east':
      return { x: 1, z: 0 };
    case 'west':
      return { x: -1, z: 0 };
  }
}

function vectorToDirection(x: number, z: number): Direction {
  if (Math.abs(x) >= Math.abs(z)) {
    return x >= 0 ? 'east' : 'west';
  }

  return z >= 0 ? 'south' : 'north';
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
