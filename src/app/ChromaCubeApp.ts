import { AudioManager } from '../audio/AudioManager';
import { GameController } from '../core/GameController';
import { ControlMode, Direction } from '../core/types';
import { LEVELS } from '../data/levels';
import { InputController } from '../input/InputController';
import { GameRenderer } from '../render/GameRenderer';
import { AppUI } from '../ui/AppUI';

export class ChromaCubeApp {
  private readonly controller = new GameController(LEVELS);
  private readonly audio = new AudioManager();
  private readonly ui: AppUI;
  private readonly renderer: GameRenderer;
  private readonly input: InputController;
  private phase: 'menu' | 'level-select' | 'playing' | 'paused' | 'won' = 'menu';
  private controlMode: ControlMode = 'camera-relative';
  private interactionLocked = false;
  private moveEpoch = 0;

  constructor(private readonly root: HTMLDivElement) {
    this.ui = new AppUI(root, {
      onStart: () => this.startPlaying(),
      onOpenLevelSelect: () => this.openLevelSelect(),
      onChooseLevel: (index) => this.chooseLevel(index),
      onResume: () => this.resume(),
      onRestart: () => this.restartLevel(),
      onUndo: () => this.undo(),
      onPause: () => this.togglePause(),
      onMenu: () => this.openMenu(),
      onNextLevel: () => this.nextLevel(),
      onToggleAudio: () => this.toggleAudio(),
      onToggleControlsMode: () => this.toggleControlsMode()
    });

    this.renderer = new GameRenderer(
      this.ui.sceneMount,
      this.controller.getCurrentLevel(),
      this.controller.getSnapshot()
    );

    this.input = new InputController({
      onDirection: (direction) => {
        void this.handleMove(
          this.renderer.resolveInputDirection(direction, this.controlMode)
        );
      },
      onRestart: () => this.restartLevel(),
      onUndo: () => this.undo(),
      onPause: () => this.togglePause(),
      onConfirm: () => this.handleConfirm()
    });
  }

  start(): void {
    this.input.connect();
    this.syncHUD();
    this.ui.showMenu(this.controller.getLevels());
    void this.audio.unlock();
  }

  private async handleMove(direction: Direction): Promise<void> {
    if (this.phase !== 'playing' || this.interactionLocked) {
      return;
    }

    this.interactionLocked = true;
    const epochAtStart = this.moveEpoch;

    try {
      const before = this.controller.getSnapshot();
      const result = this.controller.move(direction);

      if (!result.moved) {
        return;
      }

      await this.audio.play('roll');
      if (epochAtStart !== this.moveEpoch) {
        return;
      }

      await this.renderer.animateMove(before, result.snapshot, direction);
      if (epochAtStart !== this.moveEpoch) {
        return;
      }

      this.syncHUD();

      if (result.capturedTileId) {
        await this.audio.play('capture');
        if (epochAtStart !== this.moveEpoch) {
          return;
        }
      }

      if (result.snapshot.won) {
        await this.audio.play('victory');
        if (epochAtStart !== this.moveEpoch) {
          return;
        }

        this.phase = 'won';
        this.ui.showWin(this.controller.getCurrentLevel(), this.controller.hasNextLevel());
        await this.syncMusicForState();
      }
    } catch (error) {
      console.error('Move flow failed and was safely reset.', error);
    } finally {
      this.interactionLocked = false;
    }
  }

  private startPlaying(): void {
    this.phase = 'playing';
    this.ui.hideOverlay();
    void this.syncMusicForState();
  }

  private openLevelSelect(): void {
    this.phase = 'level-select';
    this.ui.showLevelSelect(this.controller.getLevels());
    void this.syncMusicForState();
  }

  private chooseLevel(index: number): void {
    this.resetInteractionState();
    this.controller.loadLevel(index);
    this.renderer.applyLevel(this.controller.getCurrentLevel(), this.controller.getSnapshot());
    this.phase = 'playing';
    this.ui.hideOverlay();
    this.syncHUD();
    void this.syncMusicForState();
  }

  private restartLevel(): void {
    if (this.phase === 'menu' || this.phase === 'level-select') {
      return;
    }

    this.resetInteractionState();
    this.controller.resetLevel();
    this.renderer.applyLevel(this.controller.getCurrentLevel(), this.controller.getSnapshot());
    this.phase = 'playing';
    this.ui.hideOverlay();
    this.syncHUD();
    void this.syncMusicForState();
  }

  private undo(): void {
    if (this.interactionLocked || this.phase !== 'playing') {
      return;
    }

    const snapshot = this.controller.undo();
    if (!snapshot) {
      return;
    }

    this.renderer.syncSnapshot(snapshot);
    this.syncHUD();
  }

  private togglePause(): void {
    if (this.phase === 'menu' || this.phase === 'level-select') {
      return;
    }

    if (this.phase === 'paused') {
      this.resume();
      return;
    }

    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.ui.showPause();
      void this.syncMusicForState();
    }
  }

  private resume(): void {
    this.phase = 'playing';
    this.ui.hideOverlay();
    void this.syncMusicForState();
  }

  private openMenu(): void {
    this.resetInteractionState();
    this.phase = 'menu';
    this.ui.showMenu(this.controller.getLevels());
    void this.syncMusicForState();
  }

  private nextLevel(): void {
    if (!this.controller.hasNextLevel()) {
      this.openMenu();
      return;
    }

    this.resetInteractionState();
    this.controller.loadNextLevel();
    this.renderer.applyLevel(this.controller.getCurrentLevel(), this.controller.getSnapshot());
    this.phase = 'playing';
    this.ui.hideOverlay();
    this.syncHUD();
    void this.syncMusicForState();
  }

  private toggleAudio(): void {
    this.audio.setEnabled(!this.audio.isEnabled());
    this.ui.setAudioEnabled(this.audio.isEnabled());
    void this.audio.unlock();
    void this.syncMusicForState();
  }

  private toggleControlsMode(): void {
    this.controlMode =
      this.controlMode === 'camera-relative'
        ? 'board-relative'
        : 'camera-relative';
    this.ui.setControlMode(this.controlMode);
  }

  private handleConfirm(): void {
    if (this.phase === 'menu') {
      this.startPlaying();
      return;
    }

    if (this.phase === 'paused') {
      this.resume();
      return;
    }

    if (this.phase === 'won') {
      this.nextLevel();
    }
  }

  private syncHUD(): void {
    this.ui.renderHUD(
      this.controller.getCurrentLevel(),
      this.controller.getSnapshot(),
      this.controller.canUndo()
    );
    this.ui.setAudioEnabled(this.audio.isEnabled());
    this.ui.setControlMode(this.controlMode);
  }

  private resetInteractionState(): void {
    this.moveEpoch += 1;
    this.interactionLocked = false;
    this.renderer.cancelActiveAnimations();
  }

  private async syncMusicForState(): Promise<void> {
    if (this.phase === 'menu' || this.phase === 'level-select') {
      await this.audio.syncMusic('melody-of-rain');
      return;
    }

    if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'won') {
      const level = this.controller.getCurrentLevel();
      await this.audio.syncMusic(level.musicTrackId ?? 'meditative');
      return;
    }

    this.audio.stopMusic();
  }
}
