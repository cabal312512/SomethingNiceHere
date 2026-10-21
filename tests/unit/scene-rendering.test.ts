import { expect, it, vi } from 'vitest';
import {
  paintStyle,
  paintData,
  paintClass,
  resetPaintStyles,
} from '../../apps/web/src/lib/scene-dom';
import { RaftWeather } from '../../apps/web/src/features/plaza/world/raft-weather';
import type { CoreItem } from '../../apps/web/src/features/plaza/world/core-types';

function node() {
  const writes: string[] = [],
    classes = new Set<string>();
  const element = {
    style: new Proxy<Record<string, string>>(
      {},
      {
        set(target, key, value) {
          writes.push(String(key));
          target[String(key)] = value;
          return true;
        },
      },
    ),
    dataset: new Proxy<Record<string, string>>(
      {},
      {
        set(target, key, value) {
          writes.push('data-' + String(key));
          target[String(key)] = value;
          return true;
        },
      },
    ),
    classList: {
      contains: (name: string) => classes.has(name),
      toggle(name: string, active: boolean) {
        writes.push(name);
        if (active) classes.add(name);
        else classes.delete(name);
      },
    },
  } as unknown as HTMLElement;
  return { element, writes, classes };
}

it('does not write stable properties, while keeping every changing motion frame', () => {
  const { element, writes } = node();
  for (let frame = 0; frame < 120; frame++) {
    paintStyle(element, 'transform', `translateX(${frame}px)`);
    paintStyle(element, 'opacity', '1');
    paintData(element, 'arrival', 'present');
    paintClass(element, 'is-held', false);
  }
  expect(writes.filter((key) => key === 'transform')).toHaveLength(120);
  expect(writes.filter((key) => key === 'opacity')).toHaveLength(1);
  expect(writes.filter((key) => key === 'data-arrival')).toHaveLength(1);
  expect(element.style.transform).toBe('translateX(119px)');
});

it('repairs React-owned class resets and refreshes styles on rebinding, resize and replacement', () => {
  const first = node(),
    second = node();
  paintClass(first.element, 'is-hit', true);
  first.classes.clear();
  paintClass(first.element, 'is-hit', true);
  expect(first.classes.has('is-hit')).toBe(true);
  paintStyle(first.element, 'width', '48px');
  first.element.style.width = '';
  resetPaintStyles(first.element);
  paintStyle(first.element, 'width', '48px');
  expect(first.element.style.width).toBe('48px');
  paintStyle(first.element, 'width', '64px');
  paintStyle(second.element, 'width', '64px');
  expect(first.element.style.width).toBe(second.element.style.width);
  expect(second.writes).toEqual(['width']);
});

function canvas() {
  const commands: unknown[] = [];
  const ctx = new Proxy(
    {},
    {
      get(_target, name) {
        if (name === 'createLinearGradient')
          return (...args: unknown[]) => {
            commands.push([name, ...args]);
            return {
              addColorStop: (...stop: unknown[]) =>
                commands.push(['stop', ...stop]),
            };
          };
        return (...args: unknown[]) => commands.push([name, ...args]);
      },
      set(_target, name, value) {
        commands.push([name, typeof value === 'object' ? 'gradient' : value]);
        return true;
      },
    },
  ) as CanvasRenderingContext2D;
  return { ctx, commands };
}

it('rebuilds rain geometry and water samples for moved, rotated, broken and resized scenery', () => {
  const weather = new RaftWeather(650, []);
  const clouds = [
    { hp: 100, w: 190, h: 70, body: { x: 250, y: 100, angle: 0.2 } },
    { hp: 100, w: 210, h: 80, body: { x: 600, y: 170, angle: -0.1 } },
  ] as CoreItem[];
  const raft = {
    w: 450,
    h: 50,
    body: { x: 500, y: 520, angle: 0.1 },
  } as CoreItem;
  weather.update(17000);
  const cosine = vi.spyOn(Math, 'cos'),
    samples = vi.spyOn(weather.water, 'surfaceAt');
  try {
    weather.paint(canvas().ctx, 17000, 650, clouds, raft);
    expect(cosine).toHaveBeenCalledTimes(3); // One per cloud and one hull, not per rain ray/sample.
    expect(samples.mock.calls.length).toBeLessThanOrEqual(84);
  } finally {
    cosine.mockRestore();
    samples.mockRestore();
  }
  for (let n = 0; n < 4; n++) {
    clouds[0]!.body.x += 35;
    clouds[0]!.body.angle += 0.17;
    if (n === 1) clouds[1]!.hp = 0;
    raft.body.x += 17;
    raft.body.angle -= 0.11;
    const height = 650 + n * 25,
      now = 18000 + n * 1500;
    weather.resize(height);
    weather.update(now);
    const fresh = new RaftWeather(height, []);
    fresh.update(now);
    const reusedCanvas = canvas(),
      freshCanvas = canvas();
    weather.paint(reusedCanvas.ctx, now, height, clouds, raft);
    fresh.paint(freshCanvas.ctx, now, height, clouds, raft);
    expect(reusedCanvas.commands).toEqual(freshCanvas.commands);
    fresh.dispose();
  }
  weather.dispose();
});
