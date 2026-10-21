import type { CoreItem } from './core-types';
import type { SceneHost } from './scene-host';
import type { ShallowWater } from '../../game/core/shallow-water';
import { raftLayout } from './raft-layout';

export type SeaProp =
  'sea-fish' | 'sea-kelp' | 'sea-coral' | 'sea-rock' | 'sea-shell' | 'sea-star';
const seaProps: readonly string[] = [
  'sea-fish',
  'sea-kelp',
  'sea-coral',
  'sea-rock',
  'sea-shell',
  'sea-star',
];
export const isSeaProp = (kind: string): kind is SeaProp =>
  seaProps.includes(kind);
type SeaHost = SceneHost & { held(item: CoreItem): boolean };
/** Every visible seabed collectible is a normal world body with shared health and grab handling. */
export class SeaLife {
  constructor(private host: SeaHost) {}
  populate() {
    const h = this.host,
      p = raftLayout(h.height),
      depth = h.height - p.water;
    const add = (
      kind: SeaProp,
      id: number,
      x: number,
      y: number,
      w: number,
      height: number,
      color: string,
      variant = 0,
      fixed = true,
    ) =>
      h.add(
        {
          id: `${kind}-${id}`,
          prop: kind,
          w,
          h: height,
          color,
          variant,
          material: kind === 'sea-rock' ? 'stone' : 'ceramic',
          hp: kind === 'sea-rock' ? 1000 : kind === 'sea-fish' ? 480 : 640,
          expression: 'idle',
          tone: 0,
        },
        x,
        y,
        fixed,
      );
    [35, 117, 205, 310, 432, 563, 705, 807, 903, 970].forEach((x, n) => {
      const height = Math.min(depth * 0.62, 48 + (n % 4) * 19);
      add(
        'sea-kelp',
        n,
        x,
        p.sand - height * 0.46,
        55,
        height,
        '#8acbb3',
        n % 3,
      );
    });
    [165, 365, 628, 846].forEach((x, n) =>
      add(
        'sea-coral',
        n,
        x,
        p.sand - 26,
        62,
        58,
        n % 2 ? '#e9b5cc' : '#c8d5ee',
        n,
      ),
    );
    [88, 284, 524, 738, 948].forEach((x, n) =>
      add(
        'sea-rock',
        n,
        x,
        p.sand - 10,
        54,
        30,
        n % 2 ? '#b6d0c5' : '#b7ccd4',
        n,
      ),
    );
    [60, 264, 486, 761, 930].forEach((x, n) =>
      add(
        'sea-shell',
        n,
        x,
        p.sand - 7,
        26,
        18,
        n % 2 ? '#ead9c7' : '#d0e1d3',
        n,
      ),
    );
    [222, 598, 888].forEach((x, n) => {
      const star = add(
        'sea-star',
        n,
        x,
        p.sand - 8,
        31,
        29,
        n % 2 ? '#edc4b3' : '#e5d2ae',
        n,
      );
      star.body.angle = ((n * 27 - 15) * Math.PI) / 180;
      star.body.sync();
    });
    for (let n = 0; n < 9; n++) {
      const w = 32 + (n % 3) * 8,
        fish = add(
          'sea-fish',
          n,
          75 + n * 104,
          p.water + 38 + (n % 4) * Math.max(15, (depth - 90) / 4),
          w,
          w * 0.52,
          ['#ffdb9e', '#a7ebdf', '#e1c8ff'][n % 3]!,
          n,
          false,
        );
      fish.body.vx = n % 3 ? 35 : -35;
      fish.homeY = fish.body.y;
    }
  }
  /** Fish swim by forces, so holding, throwing, obstacles and hits all remain real interactions. */
  physics(water: ShallowWater) {
    const h = this.host;
    for (const fish of h.items.values()) {
      if (fish.prop !== 'sea-fish' || h.held(fish) || fish.away || fish.hp <= 0)
        continue;
      const b = fish.body;
      if (h.time < fish.thrownUntil) {
        water.step(b, fish.h * 0.4, h.dt, h.time, h.world.gravity);
        continue;
      }
      const below = b.y > water.region.surface + 12;
      if (!below) {
        water.resetContact(b);
        continue;
      }
      b.force(0, -h.world.gravity / fish.mass);
      const direction =
          b.x < 35
            ? 1
            : b.x > 965
              ? -1
              : Math.sign(b.vx) || ((fish.variant ?? 0) % 3 ? 1 : -1),
        speed = 32 + ((fish.variant ?? 0) % 4) * 7,
        target = Math.max(
          water.region.surface + 30,
          Math.min(h.height - 55, fish.homeY),
        );
      b.vx += (direction * speed - b.vx) * (1 - Math.exp(-h.dt * 2));
      b.vy +=
        ((target - b.y) * 2.1 +
          Math.sin(h.time * 0.0018 + (fish.variant ?? 0)) * 9 -
          b.vy * 2.8) *
        h.dt;
      b.omega += (-b.angle * 6 - b.omega * 3) * h.dt;
      fish.node?.style.setProperty('--sea-facing', direction < 0 ? '-1' : '1');
    }
  }
  ownsWater(item: CoreItem) {
    return isSeaProp(item.prop ?? '');
  }
  dropped(item: CoreItem) {
    if (item.prop === 'sea-fish') item.homeY = item.body.y;
  }
}
