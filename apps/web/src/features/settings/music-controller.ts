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
  status: 'unavailable' | 'off' | 'scheduled' | 'playing' | 'waiting' | 'error';
};
type AudioPort = Pick<
  HTMLAudioElement,
  | 'play'
  | 'pause'
  | 'volume'
  | 'loop'
  | 'preload'
  | 'src'
  | 'currentTime'
  | 'addEventListener'
  | 'removeEventListener'
  | 'load'
>;
export const musicStorageKey = 'snh:background-music:v1';

type MusicOptions = {
  interlude?: MusicTrack;
  startDelayMs?: number;
  initialFadeMs?: number;
  switchFadeMs?: number;
};
type Channel = { audio: AudioPort; gain: number };

/** One transport for the site. The paused background keeps its position during an interlude. */
export class MusicController {
  private background?: Channel;
  private interlude?: Channel;
  private interludeActive = false;
  private switching = false;
  private initialFadePending = true;
  private primed = false;
  private readyAt?: number;
  private startTimer?: ReturnType<typeof setTimeout>;
  private cancelFade?: () => void;
  private revision = 0;
  private disposed = false;
  private listeners = new Set<() => void>();
  private holds = new Set<symbol>();
  private snapshot: MusicSnapshot;
  constructor(
    readonly track: MusicTrack | null,
    private createAudio: () => AudioPort = () => new Audio(),
    private persist: (value: string) => void = () => {},
    private options: MusicOptions = {},
  ) {
    this.snapshot = {
      enabled: true,
      volume: 0.35,
      status: track ? 'scheduled' : 'unavailable',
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
    const needsSync = this.readyAt === undefined || this.disposed;
    const wasEnabled = this.snapshot.enabled;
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
    this.scheduleStart();
    this.applyVolume();
    if (needsSync || wasEnabled !== this.snapshot.enabled) void this.sync();
  }
  setPreferences(next: Partial<Pick<MusicSnapshot, 'enabled' | 'volume'>>) {
    const wasEnabled = this.snapshot.enabled;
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
    this.applyVolume();
    if (wasEnabled !== this.snapshot.enabled || this.readyAt === undefined) {
      void this.sync();
      if (this.snapshot.status === 'scheduled') this.resume();
    }
  }
  resume = () => {
    if (this.holds.size) return;
    if (this.snapshot.status === 'waiting') void this.sync();
    else if (
      this.snapshot.status === 'scheduled' &&
      !this.primed &&
      this.track
    ) {
      // A real gesture can unlock this element silently before the 15-second deadline.
      const channel = this.getChannel(false);
      this.primed = true;
      channel.audio.volume = 0;
      void channel.audio.play().then(
        () => {
          if (
            this.disposed ||
            channel !== this.background ||
            this.interludeActive ||
            this.snapshot.status !== 'playing'
          )
            channel.audio.pause();
          this.applyVolume();
        },
        () => {
          if (channel === this.background) this.primed = false;
        },
      );
    }
  };
  playInterlude = () => {
    if (
      this.holds.size ||
      this.disposed ||
      !this.snapshot.enabled ||
      !this.options.interlude ||
      this.interludeActive
    )
      return;
    this.cancelFade?.();
    this.initialFadePending = false;
    this.interludeActive = true;
    this.switching = true;
    const channel = this.getChannel(true);
    channel.audio.currentTime = 0;
    channel.gain = 0;
    // sync calls play synchronously, while the statement click still grants activation.
    void this.sync();
  };
  private interludeEnded = () => {
    if (!this.interludeActive || this.disposed) return;
    this.interludeActive = false;
    this.switching = false;
    this.interlude?.audio.pause();
    if (this.background) this.background.gain = 1;
    void this.sync();
  };
  private scheduleStart() {
    if (this.readyAt !== undefined) return;
    const delay = this.options.startDelayMs ?? 0;
    this.readyAt = Date.now() + delay;
    if (delay > 0)
      this.startTimer = setTimeout(() => {
        this.startTimer = undefined;
        if (!this.interludeActive) void this.sync();
      }, delay);
  }
  private getChannel(interlude: boolean): Channel {
    const existing = interlude ? this.interlude : this.background;
    if (existing) return existing;
    const audio = this.createAudio();
    audio.loop = !interlude;
    audio.preload = 'none';
    audio.src = (interlude ? this.options.interlude! : this.track!).src;
    audio.addEventListener(
      'error',
      interlude ? this.interludeFailed : this.failed,
    );
    if (interlude) audio.addEventListener('ended', this.interludeEnded);
    const channel = {
      audio,
      gain:
        interlude || (this.initialFadePending && this.options.initialFadeMs)
          ? 0
          : 1,
    };
    if (interlude) this.interlude = channel;
    else this.background = channel;
    return channel;
  }
  private applyVolume() {
    for (const channel of [this.background, this.interlude])
      if (channel) channel.audio.volume = this.snapshot.volume * channel.gain;
  }
  private fade(
    channel: Channel,
    to: number,
    duration: number,
  ): Promise<boolean> {
    this.cancelFade?.();
    if (duration <= 0) {
      channel.gain = to;
      this.applyVolume();
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const from = channel.gain,
        start = Date.now();
      let timer: ReturnType<typeof setTimeout>;
      const cancel = () => {
        clearTimeout(timer);
        if (this.cancelFade === cancel) this.cancelFade = undefined;
        resolve(false);
      };
      this.cancelFade = cancel;
      const tick = () => {
        const progress = Math.min(1, (Date.now() - start) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        channel.gain = from + (to - from) * eased;
        this.applyVolume();
        if (progress < 1) timer = setTimeout(tick, 20);
        else {
          this.cancelFade = undefined;
          resolve(true);
        }
      };
      tick();
    });
  }
  private failed = () => {
    if (!this.disposed && this.snapshot.enabled && !this.interludeActive)
      this.publish({ status: 'error' });
  };
  private interludeFailed = () => {
    // An unavailable alternate track must not strand the background at zero gain.
    if (this.interludeActive) this.interludeEnded();
  };
  private async sync() {
    const revision = ++this.revision;
    this.cancelFade?.();
    if (this.disposed) return;
    if (!this.track) {
      this.publish({ status: 'unavailable' });
      return;
    }
    if (!this.snapshot.enabled || this.holds.size) {
      this.background?.audio.pause();
      this.interlude?.audio.pause();
      if (this.background && !this.initialFadePending) this.background.gain = 1;
      this.publish({ status: this.snapshot.enabled ? 'waiting' : 'off' });
      return;
    }
    this.scheduleStart();
    if (!this.interludeActive && Date.now() < this.readyAt!) {
      this.publish({ status: 'scheduled' });
      return;
    }
    const isInterlude = this.interludeActive;
    const channel = this.getChannel(isInterlude),
      audio = channel.audio;
    this.applyVolume();
    try {
      await audio.play();
      if (
        this.disposed ||
        channel !== (isInterlude ? this.interlude : this.background) ||
        isInterlude !== this.interludeActive ||
        !this.snapshot.enabled ||
        this.holds.size
      )
        audio.pause();
      else if (revision === this.revision) {
        this.publish({ status: 'playing' });
        if (isInterlude && this.switching) {
          if (this.background) {
            const finished = await this.fade(
              this.background,
              0,
              this.options.switchFadeMs ?? 650,
            );
            if (!finished || revision !== this.revision) return;
            this.background.audio.pause();
          }
          // The incoming element was unlocked at zero gain during the fade.
          // Rewind here so its introduction is heard in full.
          audio.currentTime = 0;
          channel.gain = 1;
          this.switching = false;
          this.applyVolume();
        } else if (!isInterlude && this.initialFadePending) {
          this.initialFadePending = false;
          await this.fade(channel, 1, this.options.initialFadeMs ?? 0);
        } else {
          channel.gain = 1;
          this.applyVolume();
        }
      }
    } catch (error) {
      if (revision === this.revision && !this.disposed) {
        if (
          isInterlude &&
          !(error instanceof Error && error.name === 'NotAllowedError')
        ) {
          this.interludeFailed();
          return;
        }
        this.publish({
          status:
            error instanceof Error && error.name === 'NotAllowedError'
              ? 'waiting'
              : 'error',
        });
      }
    }
  }
  /** A scene owns a temporary pause; leaving it restores the user's existing preferences. */
  hold = () => {
    const token = Symbol('scene-music-hold');
    this.holds.add(token);
    void this.sync();
    return () => {
      if (this.holds.delete(token) && !this.holds.size && !this.disposed)
        void this.sync();
    };
  };
  dispose() {
    this.disposed = true;
    this.revision++;
    clearTimeout(this.startTimer);
    this.startTimer = undefined;
    this.readyAt = undefined;
    this.cancelFade?.();
    for (const channel of [this.background, this.interlude]) {
      if (!channel) continue;
      channel.audio.pause();
      channel.audio.removeEventListener('error', this.failed);
      channel.audio.removeEventListener('error', this.interludeFailed);
      channel.audio.removeEventListener('ended', this.interludeEnded);
      channel.audio.src = '';
      channel.audio.load();
    }
    this.background = this.interlude = undefined;
    this.interludeActive = this.switching = this.primed = false;
    this.initialFadePending = true;
    this.listeners.clear();
  }
}
