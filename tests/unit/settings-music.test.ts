import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MusicController } from '../../apps/web/src/features/settings/music-controller';
import {
  backgroundMusic,
  statementMusic,
} from '../../apps/web/src/features/settings/music-track';

class AudioStub extends EventTarget {
  volume = 1;
  loop = false;
  preload: HTMLAudioElement['preload'] = '';
  src = '';
  currentTime = 0;
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
}

describe('site music timing and statement interlude', () => {
  let player: MusicController;
  let audio: AudioStub[];
  const enabled = JSON.stringify({ enabled: true, volume: 0.4 });
  beforeEach(() => {
    vi.useFakeTimers();
    audio = [];
    player = new MusicController(
      backgroundMusic,
      () => {
        const next = new AudioStub();
        audio.push(next);
        return next;
      },
      undefined,
      {
        interlude: statementMusic,
        startDelayMs: 15000,
        initialFadeMs: 4500,
      },
    );
  });
  afterEach(() => {
    player.dispose();
    vi.useRealTimers();
  });
  const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
  async function start() {
    player.restore(enabled);
    await advance(19500);
    return audio[0]!;
  }

  it('honors an explicit disabled preference without requesting audio', async () => {
    player.restore(JSON.stringify({ enabled: false, volume: 0.35 }));
    await advance(30000);
    player.playInterlude();
    expect(player.getSnapshot().status).toBe('off');
    expect(audio).toHaveLength(0);
  });
  it('lets scenes hold music without changing preferences, and resumes after the last owner leaves', async () => {
    const background = await start();
    background.currentTime = 42;
    const releaseFirst = player.hold(),
      releaseSecond = player.hold();
    expect(background.pause).toHaveBeenCalled();
    const plays = background.play.mock.calls.length;
    player.resume();
    player.playInterlude();
    await advance(30000);
    expect(background.play).toHaveBeenCalledTimes(plays);
    expect(audio).toHaveLength(1);
    expect(player.getSnapshot()).toMatchObject({ enabled: true, volume: 0.4 });
    releaseFirst();
    await advance();
    expect(background.play).toHaveBeenCalledTimes(plays);
    releaseSecond();
    await advance();
    expect(background.play).toHaveBeenCalledTimes(plays + 1);
    expect(background.currentTime).toBe(42);
  });
  it('preserves a disabled preference when a scene releases its hold', async () => {
    player.restore(JSON.stringify({ enabled: false, volume: 0.35 }));
    const release = player.hold();
    await advance(30000);
    release();
    await advance();
    expect(player.getSnapshot()).toMatchObject({
      enabled: false,
      status: 'off',
    });
    expect(audio).toHaveLength(0);
  });

  it('defaults on but retains the initial delay and fade', async () => {
    player.restore(null);
    expect(player.getSnapshot().enabled).toBe(true);
    await advance(14999);
    expect(audio).toHaveLength(0);
    await advance(4501);
    expect(audio[0]!.volume).toBe(0.35);
    expect(audio[0]!.pause).not.toHaveBeenCalled();
  });

  it('waits 15 seconds, fades in once, and keeps the gain when changing the master volume', async () => {
    player.restore(enabled);
    await advance(14999);
    expect(audio).toHaveLength(0);
    expect(player.getSnapshot().status).toBe('scheduled');
    await advance(1);
    const background = audio[0]!;
    expect(background.loop).toBe(true);
    expect(background.volume).toBe(0);
    await advance(2250);
    expect(background.volume).toBeCloseTo(0.2, 2);
    player.setPreferences({ volume: 0.8 });
    expect(background.volume).toBeCloseTo(0.4, 2);
    await advance(2250);
    expect(background.volume).toBe(0.8);
    await advance();
    expect(background.volume).toBe(0.8);
    expect(audio).toHaveLength(1);
  });

  it('silently primes on an early gesture and stays inaudible until the deadline', async () => {
    player.restore(enabled);
    player.resume();
    expect(audio[0]!.volume).toBe(0);
    await advance();
    expect(audio[0]!.pause).toHaveBeenCalledOnce();
    await advance(14999);
    expect(audio[0]!.volume).toBe(0);
    expect(audio[0]!.play).toHaveBeenCalledOnce();
    await advance(4501);
    expect(audio[0]!.volume).toBe(0.4);
  });

  it('does not restart the delay or interrupt a fade when storage changes volume', async () => {
    player.restore(enabled);
    await advance(17000);
    const background = audio[0]!,
      before = background.volume;
    player.restore(JSON.stringify({ enabled: true, volume: 0.8 }));
    expect(background.volume).toBeCloseTo(before * 2);
    await advance(2500);
    expect(background.volume).toBe(0.8);
    expect(background.play).toHaveBeenCalledOnce();
  });

  it('fades out, plays the whole interlude once, ignores repeat requests, and resumes the original position', async () => {
    const background = await start();
    background.currentTime = 47;
    player.playInterlude();
    const interlude = audio[1]!;
    expect(interlude.play).toHaveBeenCalledOnce(); // Still in the click's activation.
    expect(interlude.loop).toBe(false);
    await advance(320);
    expect(background.volume).toBeGreaterThan(0);
    expect(background.volume).toBeLessThan(0.4);
    expect(interlude.volume).toBe(0);
    interlude.currentTime = 0.32;
    player.playInterlude();
    await advance(340);
    expect(background.volume).toBe(0);
    expect(background.pause).toHaveBeenCalled();
    expect(interlude.currentTime).toBe(0);
    expect(interlude.volume).toBe(0.4);
    interlude.currentTime = 22;
    player.playInterlude();
    expect(interlude.currentTime).toBe(22);
    expect(interlude.play).toHaveBeenCalledOnce();
    interlude.dispatchEvent(new Event('ended'));
    await advance();
    expect(background.currentTime).toBe(47);
    expect(background.volume).toBe(0.4);
    expect(background.play).toHaveBeenCalledTimes(2);
    player.playInterlude();
    expect(interlude.currentTime).toBe(0);
    await advance(660);
    expect(interlude.play).toHaveBeenCalledTimes(2);
    expect(audio).toHaveLength(2);
  });

  it('does not restart an early interlude when the startup timer expires', async () => {
    player.restore(enabled);
    await advance(1000);
    player.playInterlude();
    await advance();
    const interlude = audio[0]!;
    interlude.currentTime = 14;
    await advance(14000);
    expect(interlude.currentTime).toBe(14);
    expect(interlude.play).toHaveBeenCalledOnce();
    interlude.dispatchEvent(new Event('ended'));
    await advance();
    expect(audio[1]!.src).toBe(backgroundMusic.src);
    expect(audio[1]!.volume).toBe(0.4);
  });

  it('pauses both channels during a switch and resumes the interlude without rewinding after it has started', async () => {
    await start();
    player.playInterlude();
    await advance(200);
    player.setPreferences({ enabled: false });
    await advance(1000);
    expect(player.getSnapshot().status).toBe('off');
    expect(audio[1]!.volume).toBe(0);
    player.setPreferences({ enabled: true });
    await advance(660);
    audio[1]!.currentTime = 12;
    await advance();
    expect(audio[1]!.currentTime).toBe(12);
    expect(audio[1]!.volume).toBe(0.4);
  });

  it('restores the background if the interlude fails and releases all scheduled work on dispose', async () => {
    const background = await start();
    player.playInterlude();
    await advance(200);
    audio[1]!.dispatchEvent(new Event('error'));
    await advance(1000);
    expect(player.getSnapshot().status).toBe('playing');
    expect(background.volume).toBe(0.4);
    player.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.every((item) => item.src === '')).toBe(true);
    await advance(30000);
    expect(audio).toHaveLength(2);
  });

  it('starts a fresh delay and fade after teardown, without a late prime reviving the old element', async () => {
    player.dispose();
    const old = new AudioStub(),
      fresh = new AudioStub();
    let resolve!: () => void;
    old.play.mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    let created = 0;
    player = new MusicController(
      backgroundMusic,
      () => (++created === 1 ? old : fresh),
      undefined,
      { startDelayMs: 15000, initialFadeMs: 4500 },
    );
    player.restore(enabled);
    player.resume();
    player.dispose();
    player.restore(enabled);
    await advance(14999);
    expect(created).toBe(1);
    await advance(1);
    expect(fresh.volume).toBe(0);
    await advance(4500);
    expect(fresh.volume).toBe(0.4);
    expect(old.src).toBe('');
    resolve();
    await advance();
    expect(old.pause).toHaveBeenCalledTimes(2);
    expect(fresh.pause).not.toHaveBeenCalled();
    expect(fresh.volume).toBe(0.4);
  });
});
