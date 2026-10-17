export type MusicTrack = {
  src: string;
  title: string;
  artist: string;
  source: string;
  license: string;
  licenseUrl: string;
  attribution?: string;
};
export type MusicSnapshot = {
  enabled: boolean;
  volume: number;
  status: 'unavailable' | 'off' | 'playing' | 'waiting' | 'error';
};
type AudioPort = Pick<
  HTMLAudioElement,
  | 'play'
  | 'pause'
  | 'volume'
  | 'loop'
  | 'preload'
  | 'src'
  | 'addEventListener'
  | 'removeEventListener'
  | 'load'
>;
export const musicStorageKey = 'snh:background-music:v1';

/** One player for the entire site; scene changes never recreate the audio. */
export class MusicController {
  private audio?: AudioPort;
  private revision = 0;
  private visible = true;
  private disposed = false;
  private listeners = new Set<() => void>();
  private snapshot: MusicSnapshot;
  constructor(
    readonly track: MusicTrack | null,
    private createAudio: () => AudioPort = () => new Audio(),
    private persist: (value: string) => void = () => {},
  ) {
    this.snapshot = {
      enabled: false,
      volume: 0.35,
      status: track ? 'off' : 'unavailable',
    };
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(next: Partial<MusicSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener();
  }
  restore(value: string | null) {
    this.disposed = false;
    try {
      const data = JSON.parse(value ?? 'null');
      if (
        data &&
        typeof data.enabled === 'boolean' &&
        typeof data.volume === 'number' &&
        Number.isFinite(data.volume)
      )
        this.publish({
          enabled: data.enabled,
          volume: Math.max(0, Math.min(1, data.volume)),
        });
    } catch {
      /* Broken or unavailable storage must not block the site. */
    }
    void this.sync();
  }
  setPreferences(next: Partial<Pick<MusicSnapshot, 'enabled' | 'volume'>>) {
    this.publish({
      enabled: next.enabled ?? this.snapshot.enabled,
      volume: Number.isFinite(next.volume)
        ? Math.max(0, Math.min(1, next.volume!))
        : this.snapshot.volume,
    });
    try {
      this.persist(
        JSON.stringify({
          enabled: this.snapshot.enabled,
          volume: this.snapshot.volume,
        }),
      );
    } catch {
      /* Private browsing. */
    }
    void this.sync();
  }
  setVisible(visible: boolean) {
    this.visible = visible;
    void this.sync();
  }
  resume = () => {
    if (this.snapshot.status === 'waiting') void this.sync();
  };
  private failed = () => {
    if (!this.disposed && this.snapshot.enabled)
      this.publish({ status: 'error' });
  };
  private async sync() {
    const revision = ++this.revision;
    if (this.disposed) return;
    if (!this.track) {
      this.publish({ status: 'unavailable' });
      return;
    }
    if (!this.snapshot.enabled || !this.visible) {
      this.audio?.pause();
      this.publish({ status: this.snapshot.enabled ? 'waiting' : 'off' });
      return;
    }
    if (!this.audio) {
      this.audio = this.createAudio();
      this.audio.loop = true;
      this.audio.preload = 'none';
      this.audio.src = this.track.src;
      this.audio.addEventListener('error', this.failed);
    }
    const audio = this.audio;
    audio.volume = this.snapshot.volume;
    try {
      await audio.play();
      if (
        this.disposed ||
        audio !== this.audio ||
        !this.visible ||
        !this.snapshot.enabled
      )
        audio.pause();
      else if (revision === this.revision) this.publish({ status: 'playing' });
    } catch (error) {
      if (revision === this.revision && !this.disposed)
        this.publish({
          status:
            error instanceof Error && error.name === 'NotAllowedError'
              ? 'waiting'
              : 'error',
        });
    }
  }
  dispose() {
    this.disposed = true;
    this.revision++;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeEventListener('error', this.failed);
      this.audio.src = '';
      this.audio.load();
      this.audio = undefined;
    }
    this.listeners.clear();
  }
}
