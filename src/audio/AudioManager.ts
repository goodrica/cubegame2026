import type { MusicTrackId } from '../core/types';

type AudioCue = 'roll' | 'capture' | 'victory';

interface MusicTrackConfig {
  src: string;
  volume: number;
  clipStart?: number;
  clipEnd?: number;
}

const MUSIC_TRACKS: Record<MusicTrackId, MusicTrackConfig> = {
  'melody-of-rain': {
    src: '/audio/melody-of-rain.mp3',
    volume: 0.3,
    clipStart: 10,
    clipEnd: 86
  },
  meditative: {
    src: '/audio/meditative.wav',
    volume: 0.2,
    clipStart: 24,
    clipEnd: 160
  },
  'lofi-short': {
    src: '/audio/lofi-short.mp3',
    volume: 0.3,
    clipStart: 2,
    clipEnd: 26
  },
  'cinematic-cut': {
    src: '/audio/cinematic-cut.wav',
    volume: 0.26,
    clipStart: 5,
    clipEnd: 42
  },
  'hz-528': {
    src: '/audio/hz-528.wav',
    volume: 0.16,
    clipStart: 30,
    clipEnd: 170
  },
  'afternoon-coffee-full': {
    src: '/audio/afternoon-coffee-full.mp3',
    volume: 0.24
  },
  'afternoon-coffee-short': {
    src: '/audio/afternoon-coffee-short.mp3',
    volume: 0.24
  },
  'afternoon-coffee-short-01': {
    src: '/audio/afternoon-coffee-short-01.wav',
    volume: 0.22
  },
  'afternoon-coffee-short-03-61sec': {
    src: '/audio/afternoon-coffee-short-03-61sec.wav',
    volume: 0.22
  },
  'lovely-luxury-main': {
    src: '/audio/lovely-luxury-main.wav',
    volume: 0.24
  },
  'lovely-luxury-short-01': {
    src: '/audio/lovely-luxury-short-01.wav',
    volume: 0.24
  },
  birds: {
    src: '/audio/birds.wav',
    volume: 0.22
  },
  'top-flow-main-full': {
    src: '/audio/top-flow-main-full.mp3',
    volume: 0.24
  },
  'top-flow-short-60sec': {
    src: '/audio/top-flow-short-60sec.mp3',
    volume: 0.24
  },
  'top-flow-short-30sec': {
    src: '/audio/top-flow-short-30sec.mp3',
    volume: 0.24
  }
};

export class AudioManager {
  private context: AudioContext | null = null;
  private enabled = true;
  private readonly musicElements = new Map<MusicTrackId, HTMLAudioElement>();
  private activeMusic: MusicTrackId | null = null;
  private readonly captureElement = new Audio('/audio/score-point.mp3');

  constructor() {
    this.captureElement.preload = 'auto';
    this.captureElement.volume = 0.55;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;

    if (!enabled) {
      this.pauseMusic();
      return;
    }

    if (this.activeMusic) {
      void this.playMusic(this.activeMusic);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async unlock(): Promise<void> {
    if (!this.enabled) {
      return;
    }

    if (!this.context) {
      const Context = window.AudioContext || (window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }).webkitAudioContext;

      if (!Context) {
        return;
      }

      this.context = new Context();
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  async play(cue: AudioCue): Promise<void> {
    if (!this.enabled) {
      return;
    }

    await this.unlock();

    if (!this.context) {
      return;
    }

    switch (cue) {
      case 'roll':
        this.playTone(220, 0.05, 'triangle', 0.04);
        this.playTone(165, 0.08, 'sine', 0.02, 0.02);
        return;
      case 'capture':
        this.captureElement.currentTime = 0;
        void this.captureElement.play().catch(() => {
          // Ignore autoplay restriction edge cases.
        });
        return;
      case 'victory':
        this.playTone(392, 0.2, 'triangle', 0.06);
        this.playTone(523.25, 0.24, 'sine', 0.05, 0.08);
        this.playTone(659.25, 0.28, 'sine', 0.04, 0.16);
        return;
    }
  }

  async syncMusic(trackId: MusicTrackId | null): Promise<void> {
    if (!trackId) {
      this.stopMusic();
      return;
    }

    if (this.activeMusic === trackId) {
      if (this.enabled) {
        const current = this.getMusicElement(trackId);

        if (current.paused) {
          try {
            await current.play();
          } catch {
            return;
          }
        }
      }

      return;
    }

    await this.playMusic(trackId);
  }

  stopMusic(): void {
    this.activeMusic = null;
    this.pauseMusic();
  }

  private async playMusic(trackId: MusicTrackId): Promise<void> {
    this.activeMusic = trackId;

    if (!this.enabled) {
      return;
    }

    const config = MUSIC_TRACKS[trackId];
    const nextTrack = this.getMusicElement(trackId);

    for (const [id, element] of this.musicElements.entries()) {
      if (id === trackId) {
        continue;
      }

      element.pause();
      element.currentTime = MUSIC_TRACKS[id].clipStart ?? 0;
    }

    nextTrack.volume = config.volume;
    nextTrack.currentTime = this.getClipStartTime(nextTrack, trackId);

    try {
      await nextTrack.play();
    } catch {
      // Browsers may block autoplay until the next user gesture.
    }
  }

  private pauseMusic(): void {
    for (const element of this.musicElements.values()) {
      element.pause();
    }
  }

  private getMusicElement(trackId: MusicTrackId): HTMLAudioElement {
    const existing = this.musicElements.get(trackId);

    if (existing) {
      return existing;
    }

    const config = MUSIC_TRACKS[trackId];
    const element = new Audio(config.src);
    element.loop = !this.hasClipWindow(trackId);
    element.preload = 'auto';
    element.volume = config.volume;
    this.applyClipLoop(trackId, element);
    this.musicElements.set(trackId, element);
    return element;
  }

  private hasClipWindow(trackId: MusicTrackId): boolean {
    const config = MUSIC_TRACKS[trackId];
    return typeof config.clipStart === 'number' || typeof config.clipEnd === 'number';
  }

  private applyClipLoop(trackId: MusicTrackId, element: HTMLAudioElement): void {
    if (!this.hasClipWindow(trackId)) {
      return;
    }

    const rewindToClipStart = (): void => {
      element.currentTime = this.getClipStartTime(element, trackId);

      if (!element.paused) {
        void element.play().catch(() => {
          // Ignore autoplay restriction edge cases.
        });
      }
    };

    element.addEventListener('timeupdate', () => {
      const clipEnd = this.getClipEndTime(element, trackId);

      if (clipEnd === null) {
        return;
      }

      if (element.currentTime >= clipEnd) {
        rewindToClipStart();
      }
    });

    element.addEventListener('ended', rewindToClipStart);
  }

  private getClipStartTime(element: HTMLAudioElement, trackId: MusicTrackId): number {
    const configuredStart = MUSIC_TRACKS[trackId].clipStart ?? 0;

    if (!Number.isFinite(element.duration) || element.duration <= 0) {
      return configuredStart;
    }

    return Math.min(configuredStart, Math.max(0, element.duration - 0.05));
  }

  private getClipEndTime(element: HTMLAudioElement, trackId: MusicTrackId): number | null {
    const configuredEnd = MUSIC_TRACKS[trackId].clipEnd;

    if (typeof configuredEnd !== 'number') {
      return null;
    }

    if (!Number.isFinite(element.duration) || element.duration <= 0) {
      return configuredEnd;
    }

    return Math.min(configuredEnd, Math.max(0.05, element.duration - 0.01));
  }

  private playTone(
    frequency: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.context) {
      return;
    }

    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }
}
