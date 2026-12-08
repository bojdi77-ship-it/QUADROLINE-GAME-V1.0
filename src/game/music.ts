export interface MusicTrack {
  id: string;
  title: string;
  src: string;
}

export const SOUNDTRACK_PLAYLIST: readonly MusicTrack[] = [
  {
    id: 'flutey_funk',
    title: 'Flutey Funk',
    src: '/assets/aistudio/Flutey_20Funk_1549b6cb.mp3',
  },
  {
    id: 'enter_the_party',
    title: 'Enter the Party',
    src: '/assets/aistudio/Enter_20the_20Party_a89614fd.mp3',
  },
  {
    id: 'c_funk',
    title: 'C-Funk',
    src: '/assets/aistudio/C-Funk_986a66e4.mp3',
  },
  {
    id: 'aces_high',
    title: 'Aces High',
    src: '/assets/aistudio/Aces_20High_5448082a.mp3',
  },
];

/**
 * Pure helper computing an alternating cycle order across all tracks so songs
 * never repeat consecutively and cycle evenly before repeating.
 */
export function buildAlternatingOrder(trackCount: number, seed: number): number[] {
  const order = Array.from({ length: trackCount }, (_, i) => i);
  if (trackCount <= 1) return order;
  let state = (seed >>> 0) || 1;
  for (let i = trackCount - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

export function getNextOrderPosition(currentPos: number, orderLength: number): number {
  if (orderLength <= 0) return 0;
  return (currentPos + 1) % orderLength;
}

type MusicListener = () => void;

class MusicPlayer {
  private audio: HTMLAudioElement | null = null;
  private order: number[] = [0, 1, 2, 3];
  private orderPos = 0;
  private _muted = false;
  private _playing = false;
  private _unlockedByGesture = false;
  private listeners = new Set<MusicListener>();
  private errorStreak = 0;

  constructor() {
    this.order = buildAlternatingOrder(SOUNDTRACK_PLAYLIST.length, 20130601);
  }

  public subscribe(fn: MusicListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  public getCurrentTrack(): MusicTrack {
    const idx = this.order[this.orderPos] ?? 0;
    return SOUNDTRACK_PLAYLIST[idx] ?? SOUNDTRACK_PLAYLIST[0];
  }

  public isMuted(): boolean {
    return this._muted;
  }

  public isPlaying(): boolean {
    return this._playing;
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.preload = 'none';
      el.volume = 0.26;
      el.loop = false;
      el.addEventListener('ended', () => {
        this.errorStreak = 0;
        this.nextTrack(true);
      });
      el.addEventListener('error', () => {
        // Skip broken/unavailable track safely without infinite loop
        this.errorStreak += 1;
        if (this.errorStreak < SOUNDTRACK_PLAYLIST.length) {
          this.nextTrack(this._playing);
        } else {
          this._playing = false;
          this.emit();
        }
      });
      el.addEventListener('play', () => {
        this._playing = true;
        this.emit();
      });
      el.addEventListener('pause', () => {
        if (!this._muted) {
          this._playing = false;
          this.emit();
        }
      });
      this.audio = el;
    }
    return this.audio;
  }

  public startOnGesture(): void {
    this._unlockedByGesture = true;
    if (this._muted) return;
    if (!this._playing) {
      this.playCurrent();
    }
  }

  public playCurrent(): void {
    if (this._muted) return;
    const el = this.ensureAudio();
    if (!el) return;
    const track = this.getCurrentTrack();
    if (!el.src || !el.src.endsWith(track.src)) {
      el.src = track.src;
    }
    el.muted = this._muted;
    el.volume = 0.26;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Autoplay blocked until gesture; ignore silently
      });
    }
    this.emit();
  }

  public nextTrack(forcePlay = true): void {
    this.orderPos = getNextOrderPosition(this.orderPos, this.order.length);
    const el = this.ensureAudio();
    const track = this.getCurrentTrack();
    if (el) {
      el.src = track.src;
      el.currentTime = 0;
      if (forcePlay && !this._muted && this._unlockedByGesture) {
        this.playCurrent();
      } else if (forcePlay && !this._muted) {
        this._unlockedByGesture = true;
        this.playCurrent();
      }
    }
    this.emit();
  }

  public setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.audio) {
      this.audio.muted = muted;
      if (muted) {
        this.audio.pause();
        this._playing = false;
      } else if (this._unlockedByGesture) {
        this.playCurrent();
      }
    }
    this.emit();
  }

  public togglePlayPause(): void {
    this._unlockedByGesture = true;
    if (this._muted) {
      this.setMuted(false);
      this.playCurrent();
      return;
    }
    const el = this.ensureAudio();
    if (!el) return;
    if (this._playing) {
      el.pause();
      this._playing = false;
      this.emit();
    } else {
      this.playCurrent();
    }
  }
}

export const musicPlayer = new MusicPlayer();
