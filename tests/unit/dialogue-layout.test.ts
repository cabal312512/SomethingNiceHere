import { describe, expect, it } from 'vitest';
import {
  bindSpeechBubble,
  paintSpeechBubble,
  placeDialogue,
  type ActorBox,
} from '../../apps/web/src/features/companions/dialogue-layout';

const speaker: ActorBox = { x: 160, y: 125, w: 48, h: 48, angle: 0 };

describe('stable companion speech layout', () => {
  it('keeps a clear direction through small movements instead of repeatedly choosing the shorter side', () => {
    const obstacle = { x: 160, y: 65, w: 160, h: 45, angle: 0 };
    let layout = placeDialogue(speaker, [speaker, obstacle], 100, 30, 320, 260);
    expect(layout.side).toBe('below');
    for (let n = 0; n < 180; n++) {
      const moving = {
        ...speaker,
        y: speaker.y + Math.sin(n) * 0.6,
        angle: Math.sin(n * 0.7) * 0.03,
      };
      layout = placeDialogue(moving, [moving], 100, 30, 320, 260, layout);
      expect(layout.side).toBe('below');
      expect(layout.overlap).toBe(0);
    }
  });
  it('still follows the speaker rather than pinning the bubble to a fixed screen position', () => {
    const before = placeDialogue(speaker, [speaker], 100, 30, 500, 400);
    const moving = { ...speaker, x: speaker.x + 35, y: speaker.y + 24 };
    const after = placeDialogue(moving, [moving], 100, 30, 500, 400, before);
    expect(after.x - before.x).toBeCloseTo(35);
    expect(after.y - before.y).toBeCloseTo(24);
  });
  it('changes side at a real card boundary, then stays on the new safe side', () => {
    let layout = placeDialogue(speaker, [speaker], 100, 30, 320, 260);
    expect(layout.side).toBe('above');
    const high = { ...speaker, y: 39 };
    layout = placeDialogue(high, [high], 100, 30, 320, 260, layout);
    expect(layout.side).toBe('below');
    expect(layout.overlap).toBe(0);
    layout = placeDialogue(speaker, [speaker], 100, 30, 320, 260, layout);
    expect(layout.side).toBe('below');
  });
  it('finds free space around a crowded scene without covering companions or leaving the card', () => {
    const actors = [
      speaker,
      { x: 70, y: 70, w: 80, h: 70, angle: 0.2 },
      { x: 230, y: 80, w: 90, h: 70, angle: -0.2 },
      { x: 155, y: 210, w: 150, h: 55, angle: 0 },
    ];
    const layout = placeDialogue(speaker, actors, 110, 32, 320, 340);
    expect(layout.overlap).toBe(0);
    expect(layout.x - 55).toBeGreaterThanOrEqual(0);
    expect(layout.x + 55).toBeLessThanOrEqual(320);
    expect(layout.y - 16).toBeGreaterThanOrEqual(0);
    expect(layout.y + 16).toBeLessThanOrEqual(340);
  });
  it('preserves positioning across callback ref rebinding, while remeasuring a resized bubble', () => {
    let width = 100;
    const node = {
      style: { setProperty() {}, visibility: '' },
      dataset: {},
      get offsetWidth() {
        return width;
      },
      offsetHeight: 30,
    } as unknown as HTMLElement;
    const binding = bindSpeechBubble(node, 1, 320);
    paintSpeechBubble(binding, speaker, [speaker], 320, 260, 0);
    expect(bindSpeechBubble(node, 1, 320)).toBe(binding);
    expect(binding.layout).toBeDefined();
    width = 120;
    expect(bindSpeechBubble(node, 1, 320)).not.toBe(binding);
    expect(bindSpeechBubble(node, 1, 320).w).toBe(120);
  });
  it('does not flicker when occlusion briefly changes at the visibility boundary', () => {
    const node = {
      style: { setProperty() {}, visibility: '' },
      dataset: {},
      offsetWidth: 100,
      offsetHeight: 30,
    } as unknown as HTMLElement;
    const binding = bindSpeechBubble(node, 1, 320),
      cover = { x: 160, y: 130, w: 700, h: 700, angle: 0 };
    const paint = (at: number, covered: boolean) =>
      paintSpeechBubble(
        binding,
        speaker,
        covered ? [speaker, cover] : [speaker],
        320,
        260,
        at,
      );
    paint(0, false);
    paint(20, true);
    paint(70, true);
    expect(node.style.visibility).toBe('visible');
    paint(200, true);
    expect(node.style.visibility).toBe('hidden');
    paint(220, false);
    paint(250, true);
    paint(300, false);
    expect(node.style.visibility).toBe('hidden');
    paint(420, false);
    expect(node.style.visibility).toBe('visible');
  });
});
