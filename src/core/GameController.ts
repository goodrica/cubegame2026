import { Direction, GameSnapshot, LevelData, MoveResult } from './types';
import { applyMove, cloneSnapshot, createInitialSnapshot } from '../simulation/levelState';

export type GameEvent =
  | { type: 'level-loaded'; snapshot: GameSnapshot; level: LevelData }
  | { type: 'move-applied'; snapshot: GameSnapshot; level: LevelData; move: Direction; capturedTileId?: string }
  | { type: 'level-reset'; snapshot: GameSnapshot; level: LevelData }
  | { type: 'undo'; snapshot: GameSnapshot; level: LevelData }
  | { type: 'level-complete'; snapshot: GameSnapshot; level: LevelData };

type Listener = (event: GameEvent) => void;

export class GameController {
  private readonly listeners = new Set<Listener>();
  private readonly levels: LevelData[];
  private currentLevelIndex = 0;
  private history: GameSnapshot[] = [];
  private snapshot: GameSnapshot;

  constructor(levels: LevelData[]) {
    if (levels.length === 0) {
      throw new Error('At least one level is required.');
    }

    this.levels = levels;
    this.snapshot = createInitialSnapshot(this.levels[0]);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getCurrentLevel(): LevelData {
    return this.levels[this.currentLevelIndex];
  }

  getCurrentLevelIndex(): number {
    return this.currentLevelIndex;
  }

  getLevels(): LevelData[] {
    return this.levels;
  }

  getSnapshot(): GameSnapshot {
    return cloneSnapshot(this.snapshot);
  }

  loadLevel(index: number): void {
    const boundedIndex = Math.min(Math.max(index, 0), this.levels.length - 1);
    this.currentLevelIndex = boundedIndex;
    this.history = [];
    this.snapshot = createInitialSnapshot(this.getCurrentLevel());
    this.emit({
      type: 'level-loaded',
      snapshot: this.getSnapshot(),
      level: this.getCurrentLevel()
    });
  }

  resetLevel(): void {
    this.history = [];
    this.snapshot = createInitialSnapshot(this.getCurrentLevel());
    this.emit({
      type: 'level-reset',
      snapshot: this.getSnapshot(),
      level: this.getCurrentLevel()
    });
  }

  move(direction: Direction): MoveResult {
    const result = applyMove(this.snapshot, this.getCurrentLevel(), direction);

    if (!result.moved) {
      return result;
    }

    this.history.push(this.getSnapshot());
    this.snapshot = result.snapshot;

    this.emit({
      type: 'move-applied',
      snapshot: this.getSnapshot(),
      level: this.getCurrentLevel(),
      move: direction,
      capturedTileId: result.capturedTileId
    });

    if (this.snapshot.won) {
      this.emit({
        type: 'level-complete',
        snapshot: this.getSnapshot(),
        level: this.getCurrentLevel()
      });
    }

    return result;
  }

  canUndo(): boolean {
    return this.history.length > 0;
  }

  undo(): GameSnapshot | null {
    const previous = this.history.pop();

    if (!previous) {
      return null;
    }

    this.snapshot = previous;
    this.emit({
      type: 'undo',
      snapshot: this.getSnapshot(),
      level: this.getCurrentLevel()
    });
    return this.getSnapshot();
  }

  hasNextLevel(): boolean {
    return this.currentLevelIndex < this.levels.length - 1;
  }

  loadNextLevel(): void {
    if (this.hasNextLevel()) {
      this.loadLevel(this.currentLevelIndex + 1);
    }
  }

  private emit(event: GameEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}
