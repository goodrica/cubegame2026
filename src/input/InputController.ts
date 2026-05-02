import { Direction } from '../core/types';

export interface InputBindings {
  onDirection: (direction: Direction) => void;
  onRestart: () => void;
  onUndo: () => void;
  onPause: () => void;
  onConfirm: () => void;
}

export class InputController {
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) {
      return;
    }

    switch (event.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        event.preventDefault();
        this.bindings.onDirection('north');
        return;
      case 'ArrowDown':
      case 's':
      case 'S':
        event.preventDefault();
        this.bindings.onDirection('south');
        return;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        event.preventDefault();
        this.bindings.onDirection('west');
        return;
      case 'ArrowRight':
      case 'd':
      case 'D':
        event.preventDefault();
        this.bindings.onDirection('east');
        return;
      case 'r':
      case 'R':
        event.preventDefault();
        this.bindings.onRestart();
        return;
      case 'u':
      case 'U':
      case 'z':
      case 'Z':
        event.preventDefault();
        this.bindings.onUndo();
        return;
      case 'Escape':
        event.preventDefault();
        this.bindings.onPause();
        return;
      case 'Enter':
      case ' ':
        this.bindings.onConfirm();
        return;
    }
  };

  constructor(private readonly bindings: InputBindings) {}

  connect(): void {
    window.addEventListener('keydown', this.onKeyDown);
  }

  disconnect(): void {
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
