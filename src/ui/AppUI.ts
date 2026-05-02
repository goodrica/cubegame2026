import { ControlMode, FaceColorMap, GameSnapshot, LevelData } from '../core/types';

export type ScreenState = 'menu' | 'level-select' | 'playing' | 'paused' | 'won';

export interface UIBindings {
  onStart: () => void;
  onOpenLevelSelect: () => void;
  onChooseLevel: (index: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onUndo: () => void;
  onPause: () => void;
  onMenu: () => void;
  onNextLevel: () => void;
  onToggleAudio: () => void;
  onToggleControlsMode: () => void;
}

export class AppUI {
  readonly sceneMount: HTMLDivElement;
  private readonly shell: HTMLDivElement;
  private readonly overlay: HTMLDivElement;
  private readonly objectiveValue: HTMLSpanElement;
  private readonly moveValue: HTMLSpanElement;
  private readonly hintValue: HTMLParagraphElement;
  private readonly levelTitle: HTMLHeadingElement;
  private readonly orientationValues: Record<keyof FaceColorMap, HTMLSpanElement>;
  private readonly audioButton: HTMLButtonElement;
  private readonly controlModeButton: HTMLButtonElement;
  private readonly undoButton: HTMLButtonElement;
  private readonly statusChip: HTMLDivElement;
  private readonly controlsHint: HTMLDivElement;
  private readonly overlayCard: HTMLDivElement;
  private readonly overlayTitle: HTMLHeadingElement;
  private readonly overlayBody: HTMLParagraphElement;
  private readonly overlayActions: HTMLDivElement;

  constructor(root: HTMLDivElement, private readonly bindings: UIBindings) {
    root.innerHTML = '';
    root.className = 'app-shell';

    this.shell = document.createElement('div');
    this.shell.className = 'shell';
    root.appendChild(this.shell);

    this.sceneMount = document.createElement('div');
    this.sceneMount.className = 'scene-layer';
    this.shell.appendChild(this.sceneMount);

    const hud = document.createElement('div');
    hud.className = 'hud';
    this.shell.appendChild(hud);

    const leftStack = document.createElement('div');
    leftStack.className = 'hud-left';
    hud.appendChild(leftStack);

    const objectiveCard = document.createElement('div');
    objectiveCard.className = 'panel objective-card';
    leftStack.appendChild(objectiveCard);

    this.levelTitle = document.createElement('h2');
    this.levelTitle.className = 'level-title';
    objectiveCard.appendChild(this.levelTitle);

    this.statusChip = document.createElement('div');
    this.statusChip.className = 'status-chip';
    objectiveCard.appendChild(this.statusChip);

    this.objectiveValue = document.createElement('span');
    objectiveCard.appendChild(this.objectiveValue);

    this.moveValue = document.createElement('span');
    objectiveCard.appendChild(this.moveValue);

    this.hintValue = document.createElement('p');
    this.hintValue.className = 'hint-text';
    objectiveCard.appendChild(this.hintValue);

    const orientationCard = document.createElement('div');
    orientationCard.className = 'panel orientation-card';
    leftStack.appendChild(orientationCard);

    const orientationTitle = document.createElement('div');
    orientationTitle.className = 'small-label';
    orientationTitle.textContent = 'Cube Faces';
    orientationCard.appendChild(orientationTitle);

    const orientationGrid = document.createElement('div');
    orientationGrid.className = 'orientation-grid';
    orientationCard.appendChild(orientationGrid);

    this.orientationValues = {
      top: this.createFaceRow(orientationGrid, 'Top'),
      bottom: this.createFaceRow(orientationGrid, 'Bottom'),
      north: this.createFaceRow(orientationGrid, 'North'),
      south: this.createFaceRow(orientationGrid, 'South'),
      east: this.createFaceRow(orientationGrid, 'East'),
      west: this.createFaceRow(orientationGrid, 'West')
    };

    const controls = document.createElement('div');
    controls.className = 'hud-right';
    hud.appendChild(controls);

    this.undoButton = this.createButton('Undo', () => this.bindings.onUndo());
    controls.appendChild(this.undoButton);
    controls.appendChild(this.createButton('Restart', () => this.bindings.onRestart()));
    controls.appendChild(this.createButton('Pause', () => this.bindings.onPause()));
    this.audioButton = this.createButton('Sound: On', () => this.bindings.onToggleAudio());
    controls.appendChild(this.audioButton);
    this.controlModeButton = this.createButton('Controls: Camera', () =>
      this.bindings.onToggleControlsMode()
    );
    controls.appendChild(this.controlModeButton);

    this.controlsHint = document.createElement('div');
    this.controlsHint.className = 'controls-hint';
    this.controlsHint.textContent =
      'Movement mode: Camera-relative | Arrow keys / WASD | U undo | R restart';
    hud.appendChild(this.controlsHint);

    this.overlay = document.createElement('div');
    this.overlay.className = 'overlay';
    this.shell.appendChild(this.overlay);

    this.overlayCard = document.createElement('div');
    this.overlayCard.className = 'overlay-card';
    this.overlay.appendChild(this.overlayCard);

    this.overlayTitle = document.createElement('h1');
    this.overlayCard.appendChild(this.overlayTitle);

    this.overlayBody = document.createElement('p');
    this.overlayBody.className = 'overlay-body';
    this.overlayCard.appendChild(this.overlayBody);

    this.overlayActions = document.createElement('div');
    this.overlayActions.className = 'overlay-actions';
    this.overlayCard.appendChild(this.overlayActions);
  }

  renderHUD(level: LevelData, snapshot: GameSnapshot, canUndo: boolean): void {
    const requiredCount = snapshot.tiles.filter((tile) => tile.required).length;
    const capturedCount = snapshot.tiles.filter(
      (tile) => tile.required && tile.captured
    ).length;

    this.levelTitle.textContent = `Level ${level.index} - ${level.name}`;
    this.statusChip.textContent = level.subtitle;
    this.objectiveValue.textContent = `Captured ${capturedCount} / ${requiredCount} required tiles`;
    this.moveValue.textContent = `Moves ${snapshot.moveCount}`;
    this.hintValue.textContent = level.hint;
    this.undoButton.disabled = !canUndo;

    (Object.keys(this.orientationValues) as Array<keyof FaceColorMap>).forEach((key) => {
      const colorId = level.cubeFaceColors[snapshot.cube.orientation[key]];
      const value = this.orientationValues[key];
      value.textContent = colorId;
      value.style.setProperty('--face-color', `var(--tone-${colorId}, ${colorId})`);
    });
  }

  setAudioEnabled(enabled: boolean): void {
    this.audioButton.textContent = `Sound: ${enabled ? 'On' : 'Off'}`;
  }

  setControlMode(mode: ControlMode): void {
    const modeLabel = mode === 'camera-relative' ? 'Camera' : 'Board';
    this.controlModeButton.textContent = `Controls: ${modeLabel}`;
    this.controlsHint.textContent =
      `Movement mode: ${modeLabel}-relative | Arrow keys / WASD | U undo | R restart`;
  }

  showMenu(levels: LevelData[]): void {
    this.setScreenState('menu');
    this.overlayTitle.textContent = 'Chroma Cube';
    this.overlayBody.textContent =
      'A calm 3D puzzle prototype about rolling a color-faced cube into thoughtful alignment.';
    this.setActions([
      { label: 'Begin', action: () => this.bindings.onStart(), primary: true },
      { label: 'Level Select', action: () => this.bindings.onOpenLevelSelect() }
    ]);
  }

  showLevelSelect(levels: LevelData[]): void {
    this.setScreenState('level-select');
    this.overlayTitle.textContent = 'Select A Puzzle';
    this.overlayBody.textContent = `${levels.length} handcrafted prototype levels, each teaching a little more about orientation and route planning.`;
    this.setActions(
      levels.map((level, index) => ({
        label: `${level.index}. ${level.name}`,
        action: () => this.bindings.onChooseLevel(index)
      })),
      { compact: true, includeBack: true, onBack: () => this.bindings.onMenu() }
    );
  }

  showPause(): void {
    this.setScreenState('paused');
    this.overlayTitle.textContent = 'Paused';
    this.overlayBody.textContent = 'Take a breath. The board is waiting.';
    this.setActions([
      { label: 'Resume', action: () => this.bindings.onResume(), primary: true },
      { label: 'Restart', action: () => this.bindings.onRestart() },
      { label: 'Menu', action: () => this.bindings.onMenu() }
    ]);
  }

  showWin(level: LevelData, hasNextLevel: boolean): void {
    this.setScreenState('won');
    this.overlayTitle.textContent = `${level.name} Complete`;
    this.overlayBody.textContent =
      'Every required tile is captured. The color logic is working, and the next puzzle is ready when you are.';
    const actions = [
      hasNextLevel
        ? { label: 'Next Puzzle', action: () => this.bindings.onNextLevel(), primary: true }
        : { label: 'Back To Menu', action: () => this.bindings.onMenu(), primary: true },
      { label: 'Replay', action: () => this.bindings.onRestart() },
      { label: 'Level Select', action: () => this.bindings.onOpenLevelSelect() }
    ];
    this.setActions(actions);
  }

  hideOverlay(): void {
    this.overlay.dataset.visible = 'false';
  }

  setScreenState(state: ScreenState): void {
    this.overlay.dataset.visible = state === 'playing' ? 'false' : 'true';
  }

  private createFaceRow(parent: HTMLElement, label: string): HTMLSpanElement {
    const row = document.createElement('div');
    row.className = 'face-row';
    parent.appendChild(row);

    const title = document.createElement('span');
    title.className = 'face-label';
    title.textContent = label;
    row.appendChild(title);

    const value = document.createElement('span');
    value.className = 'face-value';
    row.appendChild(value);
    return value;
  }

  private createButton(label: string, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button';
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  private setActions(
    actions: Array<{ label: string; action: () => void; primary?: boolean }>,
    options?: { compact?: boolean; includeBack?: boolean; onBack?: () => void }
  ): void {
    this.overlayActions.innerHTML = '';
    this.overlayActions.classList.toggle('compact-actions', Boolean(options?.compact));

    for (const action of actions) {
      const button = this.createButton(action.label, action.action);
      button.classList.toggle('primary', Boolean(action.primary));
      this.overlayActions.appendChild(button);
    }

    if (options?.includeBack && options.onBack) {
      const backButton = this.createButton('Back', options.onBack);
      this.overlayActions.appendChild(backButton);
    }
  }
}
