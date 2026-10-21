import type { SceneHost } from './scene-host';

import { updateCordStrain } from './elastic-cord';
import {
  companionCatalog,
  type CompanionKind,
} from '@snh/contracts/companions';
import { Physics, type Body } from '../../game/core/physics.js';

import type { CoreItem } from './core-types';
import type { PropKind, Material } from './scenes';
import {
  burrowLayout,
  surfaceHeight,
  pictureFrameBounds,
} from './burrow-layout';
import { driveCompanionRoll } from '../../companions/companion-locomotion.js';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
// Saved with the existing scene cues so interrupted tracks also stay released after reload.
const interrupted = { welcome: 110, doorway: 111 } as const;
type BurrowTrack = keyof typeof interrupted;
const doorwayItems = new Set(['actor-sprout', 'actor-pebble', 'hatch']);
const welcomeItems = new Set([
  'actor-moss',
  'actor-lantern',
  'welcome-mushroom',
  'table',
  'plate',
  'left-bench',
  'right-bench',
]);
const lines = {
  zh: ['欢迎！', '！', '谢谢'],
  en: ['Welcome!', '!', 'Thanks.'],
  ja: ['ようこそ！', '！', 'ありがとう。'],
  ko: ['어서 와!', '!', '고마워.'],
} as const;

/** Only the authored underground activity and its room constraints live here.
 * Bodies, damage, rendering, speech and particles still belong to the shared world. */
export class BurrowDirector {
  private terrain: Body[] = [];
  private lastDoorHit = -10000;
  private grip:
    { item: CoreItem; angle: number; x: number; y: number } | undefined;
  constructor(private host: SceneHost) {}
  private get layout() {
    return burrowLayout(this.host.height);
  }
  private get unit() {
    return (
      clamp((this.layout.floor - this.layout.ceiling) / 360, 0.7, 1.1) * 0.82
    );
  }
  private cue(id: number, at: number, run: () => void) {
    const h = this.host;
    if (h.time >= at && !h.cues.has(id)) {
      h.cues.add(id);
      run();
    }
  }
  private prop(
    id: string,
    prop: PropKind,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    material: Material = 'wood',
    hp = 1600,
  ) {
    return this.host.add(
      { id, prop, w, h, color, material, hp, expression: 'idle', tone: 0 },
      x,
      y,
      true,
    );
  }
  private addActor(kind: CompanionKind, x: number, y: number) {
    const c = companionCatalog[kind],
      w = 76 * this.unit;
    return this.host.add(
      {
        id: `actor-${kind}`,
        actor: kind,
        w,
        h: w,
        color: c.color,
        material: 'cloth',
        hp: c.hp,
        expression: 'idle',
        tone: 0,
      },
      x,
      y,
    );
  }
  populate() {
    const { floor, ceiling, surface, entrance } = this.layout,
      u = this.unit;
    for (const [id, kind, x, w, tall, color, material] of [
      ['surface-mushroom', 'mushrooms', 740, 37, 31, '#e4ba9e', 'cloth'],
      ['surface-mushroom-lilac', 'mushrooms', 575, 23, 27, '#c6b4d9', 'cloth'],
      ['surface-stone', 'stone', 330, 38, 18, '#bdcbd7', 'stone'],
      ['surface-flower', 'flower', 939, 25, 39, '#f5c98e', 'cloth'],
    ] as const) {
      const item = this.prop(
        id,
        kind,
        x,
        surfaceHeight(this.host.height, x) - tall * u * 0.46,
        w * u,
        tall * u,
        color,
        material,
        960,
      );
      this.host.unlock(item);
    }
    const table = this.prop(
      'table',
      'base-table',
      466,
      floor - 36 * u,
      166 * u,
      76 * u,
      '#dfd6b6',
    );
    const bench = this.prop(
      'left-bench',
      'bench',
      329,
      floor - 21 * u,
      80 * u,
      46 * u,
      '#d1b084',
    );
    const rightBench = this.prop(
      'right-bench',
      'bench',
      594,
      floor - 21 * u,
      80 * u,
      46 * u,
      '#d1b084',
    );
    rightBench.body.group = 120;
    const landscape = this.prop(
      'base-map',
      'map-board',
      340,
      ceiling + 119 * u,
      196 * u,
      146 * u,
      '#b7b7c9',
      'wood',
      1120,
    );
    this.prop(
      'wall-picture',
      'wall-picture',
      800,
      landscape.body.y +
        (landscape.h - 116 * u) * (pictureFrameBounds.top / 200 - 0.5),
      104 * u,
      116 * u,
      '#c9b7d7',
      'wood',
      960,
    );
    const wallShelf = this.prop(
      'wall-shelf',
      'wall-shelf',
      650,
      ceiling + 191 * u,
      182 * u,
      38 * u,
      '#d4b88d',
    );
    wallShelf.body.group = 120;
    for (const [n, kind] of (['crate', 'jar', 'crate'] as const).entries()) {
      const item = this.prop(
        `wall-stock-${n}`,
        kind,
        wallShelf.body.x + (n - 1) * 51 * u,
        wallShelf.body.y - 30 * u,
        (n === 1 ? 29 : 43) * u,
        (n === 1 ? 46 : 41) * u,
        ['#d9bc9c', '#b9d9ed', '#d3c1e0'][n]!,
        n === 1 ? 'ceramic' : 'wood',
        800,
      );
      item.body.group = 120;
      item.support = {
        id: wallShelf.id,
        dx: (n - 1) * 51 * u,
        dy: -wallShelf.h * 0.31 - item.h * 0.46,
      };
    }
    const plate = this.prop(
      'plate',
      'base-plate',
      table.body.x - 12,
      table.body.y - table.h * 0.46 - 9 * u,
      61 * u,
      18 * u,
      '#a5c9bc',
      'ceramic',
      1040,
    );
    plate.support = {
      id: table.id,
      dx: -12,
      dy: -table.h * 0.455 - plate.h * 0.265,
    };
    table.body.group = plate.body.group = 120;
    const glass = this.prop(
      'glass',
      'glass',
      table.body.x + 41,
      table.body.y - table.h * 0.46 - 22 * u,
      30 * u,
      48 * u,
      '#aad5d0',
      'ceramic',
      800,
    );
    glass.support = {
      id: table.id,
      dx: 41,
      dy: -table.h * 0.455 - glass.h * 0.435,
    };
    glass.body.group = 120;
    const shelfWidth = 164 * u;
    const shelf = this.prop(
      'shelf',
      'shelf',
      this.layout.right - 11 - shelfWidth * 0.43,
      floor - 294 * u * 0.46,
      shelfWidth,
      294 * u,
      '#c5a47d',
    );
    const chest = this.prop(
      'mushroom-crate',
      'crate',
      770,
      floor - 36 * u,
      78 * u,
      78 * u,
      '#c5a17b',
    );
    shelf.body.group = chest.body.group = 120;
    const stock = (
      id: string,
      kind: PropKind,
      x: number,
      row: number,
      w: number,
      tall: number,
      color: string,
    ) => {
      const item = this.prop(
        id,
        kind,
        shelf.body.x + x * shelf.w,
        shelf.body.y + (row / 200 - 0.5) * shelf.h - tall * u * 0.46,
        w * u,
        tall * u,
        color,
        kind === 'seeds' ? 'cloth' : kind === 'jar' ? 'ceramic' : 'wood',
        800,
      );
      item.support = {
        id: shelf.id,
        dx: x * shelf.w,
        dy: (row / 200 - 0.5) * shelf.h - item.h * 0.46,
      };
      item.body.group = 120;
      return item;
    };
    stock('jar-mint', 'jar', -0.26, 49, 28, 43, '#b6e0bd');
    stock('jar-peach', 'jar', 0, 49, 25, 37, '#f2c6a7');
    stock('jar-lilac', 'jar', 0.26, 49, 27, 40, '#d6c8ec');
    stock('shelf-seeds', 'seeds', -0.26, 111, 39, 47, '#d8e4be');
    stock('small-crate', 'crate', 0, 111, 43, 39, '#e2d5b7');
    stock('jar-blue', 'jar', -0.26, 174, 27, 39, '#b4d9e7');
    stock('shelf-pouch', 'seeds', 0, 174, 43, 46, '#e7e4c3');
    stock('barrel', 'barrel', 0.26, 111, 43, 65, '#adc8dc');
    stock('barrel-lower', 'barrel', 0.26, 174, 43, 65, '#c7b8d9');
    for (const [n, offset] of [-0.29, -0.1, 0.13, 0.31].entries()) {
      const mushroom = this.prop(
        `stored-mushroom-${n}`,
        'mushrooms',
        chest.body.x + chest.w * offset,
        chest.body.y - chest.h * 0.28 - 20 * u,
        27 * u,
        (n % 2 ? 35 : 29) * u,
        ['#e9bba9', '#c7dcb2', '#d7bde9', '#f0d6a8'][n]!,
        'cloth',
        640,
      );
      mushroom.variant = n;
      mushroom.support = {
        id: chest.id,
        dx: chest.w * offset,
        dy: -chest.h * 0.28 - mushroom.h * 0.46,
      };
      mushroom.body.group = 120;
    }
    for (let n = 0; n < 2; n++) {
      const upperSpace = floor - 100 * u - ceiling;
      const ledge = this.prop(
        `left-ledge-${n}`,
        'wall-shelf',
        this.layout.left + 11 + 124 * u * 0.465,
        ceiling +
          (n
            ? Math.min(333 * u, upperSpace - 38 * u)
            : Math.min(193 * u, upperSpace * 0.42)),
        124 * u,
        36 * u,
        '#d5b78c',
      );
      ledge.variant = 2;
      ledge.body.group = 120;
      const supplies: [string, PropKind, number, number, number, string][] =
        n === 0
          ? [
              ['left-book-blue', 'book', -43, 13, 52, '#9ebfd5'],
              ['left-book-coral', 'book', -29, 15, 61, '#e3b2a4'],
              ['left-book-lilac', 'book', -15, 11, 47, '#b6a9ce'],
              ['left-seed-jar', 'jar', 3, 24, 42, '#e8d0a0'],
              ['left-herb-pot', 'pot', 28, 47, 78, '#c8b5d9'],
            ]
          : [
              ['left-watering-can', 'watering-can', -23, 66, 68, '#a8c9dc'],
              ['left-shelf-mushroom', 'mushrooms', 14, 18, 30, '#e4b3a0'],
              ['left-herb-jar', 'jar', 36, 35, 62, '#c5bbdc'],
            ];
      for (const [id, kind, dx, w, tall, color] of supplies) {
        const foot =
          kind === 'watering-can'
            ? 0.43
            : kind === 'jar'
              ? 0.435
              : kind === 'mushrooms'
                ? 0.415
                : 0.46;
        const item = this.prop(
          id,
          kind,
          ledge.body.x + dx * u,
          ledge.body.y - ledge.h * 0.31 - tall * u * foot,
          w * u,
          tall * u,
          color,
          kind === 'book' ? 'cloth' : 'ceramic',
          800,
        );
        item.body.group = 120;
        item.support = {
          id: ledge.id,
          dx: dx * u,
          dy: -ledge.h * 0.31 - item.h * foot,
        };
        if (id === 'left-herb-jar') item.variant = 1;
      }
    }
    this.prop(
      'floor-barrel',
      'barrel',
      this.layout.left + 11 + 40 * u,
      floor - 96 * u * 0.445,
      64 * u,
      96 * u,
      '#b2c5db',
    );
    this.prop(
      'seed-sack',
      'seeds',
      220,
      floor - 26 * u,
      42 * u,
      57 * u,
      '#c9c19b',
      'cloth',
      1120,
    );
    this.prop(
      'pot',
      'pot',
      155,
      floor - 40 * u,
      64 * u,
      87 * u,
      '#cda088',
      'ceramic',
      1040,
    );
    const lamp = this.prop(
      'pendant',
      'pendant',
      474,
      ceiling + 144 * u,
      82 * u,
      69 * u,
      '#8fa99b',
      'ceramic',
      2000,
    );
    lamp.joint = {
      kind: 'pendant',
      x: 474,
      y: ceiling + 11,
      length: 118 * u,
    };
    lamp.fixed = lamp.body.static = false;
    lamp.body.invMass = lamp.mass;
    lamp.body.invInertia = lamp.inertia;
    const hatch = this.prop(
      'hatch',
      'hatch',
      (entrance.left + entrance.right) / 2,
      surface - 7,
      entrance.right - entrance.left + 8,
      18,
      '#c6a578',
      'wood',
      3120,
    );
    hatch.joint = {
      kind: 'hatch',
      x: entrance.left,
      y: entrance.top - 4,
      length: hatch.w * 0.42,
    };
    hatch.body.angle = -1.35;
    const lantern = this.addActor(
      'lantern',
      rightBench.body.x + 65,
      floor - 76 * u * 0.38,
    );
    const moss = this.addActor(
      'moss',
      bench.body.x,
      bench.body.y - bench.h * 0.46 - 29 * u,
    );
    moss.support = { id: bench.id, dx: 0, dy: -bench.h * 0.46 - moss.h * 0.38 };
    moss.body.group = bench.body.group = 120;
    const sprout = this.addActor('sprout', 222, floor - 155 * u);
    sprout.mode = 'hover';
    this.addActor('pebble', 850, surface - 30 * u);
    const mushroom = this.prop(
      'welcome-mushroom',
      'mushrooms',
      lantern.body.x,
      lantern.body.y - lantern.h * 0.57,
      40 * u,
      43 * u,
      '#dfb49c',
      'cloth',
      720,
    );
    mushroom.support = {
      id: lantern.id,
      dx: 0,
      dy: -lantern.h * 0.43 - mushroom.h * 0.46,
    };
    mushroom.body.group = lantern.body.group = 120;
    this.rebuildTerrain();
    this.hinges();
  }
  rebuildTerrain() {
    const h = this.host,
      { ceiling, floor, entrance } = this.layout;
    for (const body of this.terrain) h.world.remove(body);
    this.terrain = [];
    const add = (x: number, y: number, w: number, tall: number) => {
      const b = Physics.Body.rectangle(x, y, w, tall, {
        static: true,
        bounce: 0.2,
        friction: 0.65,
      });
      h.world.add(b);
      this.terrain.push(b);
    };
    for (const [start, end] of [
      [0, entrance.left],
      [entrance.right, 1000],
    ])
      for (let x = start!; x < end!; x += 72) {
        const right = Math.min(end!, x + 72);
        const body = Physics.Body.fromPolygon(
          [
            { x, y: surfaceHeight(h.height, x) },
            { x: right, y: surfaceHeight(h.height, right) },
            { x: right, y: ceiling + 11 },
            { x, y: ceiling + 11 },
          ],
          { static: true, bounce: 0.2, friction: 0.65 },
        );
        h.world.add(body);
        this.terrain.push(body);
      }
    add(20, (ceiling + floor) / 2, 42, floor - ceiling + 20);
    add(980, (ceiling + floor) / 2, 38, floor - ceiling + 20);
    for (const item of h.items.values())
      if (item.joint) {
        if (item.joint.kind === 'pendant') item.joint.y = ceiling + 11;
        else if (item.joint.kind === 'hatch') item.joint.y = entrance.top - 4;
      }
  }
  hinges() {
    const h = this.host;
    for (const item of h.items.values()) {
      const joint = item.joint;
      if (!joint || joint.detached) continue;
      const b = item.body;
      if (joint.kind === 'pendant') {
        const held = this.grip?.item === item;
        const dx = b.x + Math.sin(b.angle) * item.h * 0.37 - joint.x;
        const dy = b.y - Math.cos(b.angle) * item.h * 0.37 - joint.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const nx = dx / distance,
          ny = dy / distance;
        const stretch = distance - joint.length;
        if (held) {
          const target = this.grip!;
          joint.pull =
            updateCordStrain(
              (joint.pull ?? 0) / 1000,
              Math.hypot(
                target.x - joint.x,
                target.y - item.h * 0.37 - joint.y,
              ),
              joint.length,
              joint.length * 0.16,
              h.dt,
            ) * 1000;
          // A small visible stretch remains while the pointer keeps applying tension.
          const excess = Math.max(0, distance - joint.length * 1.22);
          b.x -= nx * excess;
          b.y -= ny * excess;
          b.sync();
          if (joint.pull >= 1700) this.detach(item);
        } else {
          joint.pull = 0;
          if (stretch > 0) {
            const radial = b.vx * nx + b.vy * ny;
            const acceleration = Math.max(0, stretch * 85 + radial * 10);
            b.force(
              (-nx * acceleration) / item.mass,
              (-ny * acceleration) / item.mass,
            );
          }
          // Keep the elastic constraint stable after a high-speed collision.
          if (distance > joint.length * 1.26) {
            const excess = distance - joint.length * 1.26;
            b.x -= nx * excess;
            b.y -= ny * excess;
            const outward = Math.max(0, b.vx * nx + b.vy * ny);
            b.vx -= nx * outward;
            b.vy -= ny * outward;
            b.sync();
          }
          b.omega += (-b.angle * 4 - b.omega * 1.8) * h.dt;
        }
        continue;
      }
      const oldX = b.x,
        oldY = b.y;
      if (this.grip?.item !== item) {
        const target = h.cues.has(104) ? 0 : -1.35;
        b.angle += (target - b.angle) * (1 - Math.exp(-h.dt * 3.5));
      }
      b.x = joint.x + Math.cos(b.angle) * joint.length;
      b.y = joint.y + Math.sin(b.angle) * joint.length;
      b.vx = (b.x - oldX) / Math.max(h.dt, 0.001);
      b.vy = (b.y - oldY) / Math.max(h.dt, 0.001);
      b.sync();
    }
  }
  private paintEntranceLight(ctx: CanvasRenderingContext2D) {
    const { entrance, ceiling, floor, left, right } = this.layout;
    const hatch = this.host.items.get('hatch');
    const openness = hatch ? clamp(-Math.sin(hatch.body.angle), 0, 1) : 1;
    if (openness < 0.02) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, ceiling, right - left, floor - ceiling);
    ctx.rect(
      entrance.left,
      entrance.top,
      entrance.right - entrance.left,
      ceiling - entrance.top + 1,
    );
    ctx.clip();
    const beam = ctx.createLinearGradient(0, entrance.top, 80, floor);
    beam.addColorStop(0, '#fff3bb38');
    beam.addColorStop(1, '#fff3bb00');
    ctx.fillStyle = beam;
    ctx.globalAlpha = openness;
    ctx.beginPath();
    ctx.moveTo(entrance.left + 12, entrance.top + 3);
    ctx.lineTo(entrance.right - 12, entrance.top + 3);
    ctx.lineTo(entrance.right + 140, floor);
    ctx.lineTo(entrance.left - 50, floor);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  paintFixtures(ctx: CanvasRenderingContext2D) {
    this.paintEntranceLight(ctx);
    const item = this.host.items.get('pendant'),
      joint = item?.joint;
    if (!item || !joint) return;
    const b = item.body,
      broken = joint.detached;
    if (!broken) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const glow = ctx.createLinearGradient(0, item.h * 0.12, 0, item.h * 3.1);
      glow.addColorStop(0, '#fff4bf66');
      glow.addColorStop(0.24, '#fff0b52b');
      glow.addColorStop(1, '#ffedb000');
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.9 + Math.sin(this.host.time * 0.0018) * 0.1;
      ctx.beginPath();
      ctx.moveTo(-item.w * 0.37, item.h * 0.18);
      ctx.lineTo(-item.w * 1.65, item.h * 3.1);
      ctx.quadraticCurveTo(0, item.h * 3.45, item.w * 1.65, item.h * 3.1);
      ctx.lineTo(item.w * 0.37, item.h * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const x = broken ? joint.x + 5 : b.x + Math.sin(b.angle) * item.h * 0.37;
    const y = broken ? joint.y + 25 : b.y - Math.cos(b.angle) * item.h * 0.37;
    const distance = Math.hypot(x - joint.x, y - joint.y);
    const slack = broken ? 7 : clamp(joint.length - distance, 0, 18);
    const sway =
      Math.sin(this.host.time * 0.002) * Math.min(3, slack * 0.3 + 1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#b6a18a';
    ctx.beginPath();
    ctx.moveTo(joint.x, joint.y);
    ctx.bezierCurveTo(
      joint.x + (x - joint.x) * 0.3 + slack + sway,
      joint.y + (y - joint.y) * 0.33,
      x - (x - joint.x) * 0.25 - slack,
      y - (y - joint.y) * 0.24,
      x,
      y,
    );
    ctx.stroke();
    ctx.fillStyle = '#ddc4a1';
    ctx.fillRect(joint.x - 6, joint.y - 2, 12, 4);
    const flash = broken
      ? Math.max(0, 1 - (this.host.time - (joint.brokenAt ?? 0)) / 380)
      : 0;
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.strokeStyle = '#fff0bd';
      ctx.lineWidth = 1.5;
      for (let n = 0; n < 6; n++) {
        const a = (n * Math.PI) / 3,
          r = 5 + (1 - flash) * 10;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        ctx.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  down(item: CoreItem, x: number, y: number) {
    this.interact(item);
    if (!item.joint || item.joint.detached) return false;
    this.grip = {
      item,
      angle: Math.atan2(y - item.joint.y, x - item.joint.x),
      x,
      y,
    };
    // The lamp uses the normal world grip; only the hatch has a fixed hinge.
    return item.joint.kind === 'hatch';
  }
  move(x: number, y: number) {
    const grip = this.grip;
    if (!grip) return false;
    grip.x = x;
    grip.y = y;
    const i = grip.item,
      j = i.joint!;
    if (j.kind === 'pendant') return false;
    const a = Math.atan2(y - j.y, x - j.x);
    i.body.angle = clamp(a, -1.5, 0.15);
    i.thrownUntil = this.host.time + 800;
    i.body.omega = clamp(
      (a - grip.angle) / Math.max(this.host.dt, 0.008),
      -4,
      4,
    );
    grip.angle = a;
    this.hinges();
    return true;
  }
  up() {
    this.grip = undefined;
  }
  private detach(item: CoreItem) {
    const joint = item.joint;
    if (!joint || joint.detached) return;
    joint.detached = true;
    joint.brokenAt = this.host.time;
    item.detached = true;
    this.host.unlock(item);
    item.body.wake();
    this.host.changed();
  }
  damaged(item: CoreItem) {
    if (
      item.joint?.kind === 'pendant' &&
      !item.joint.detached &&
      item.hp < (this.host.vitality.get(item.id)?.maxHp ?? item.hp) * 0.58
    )
      this.detach(item);
  }
  impact(
    a: CoreItem | undefined,
    b: CoreItem | undefined,
    speed: number,
    point: { x: number; y: number },
  ) {
    const hatch = a?.id === 'hatch' ? a : b?.id === 'hatch' ? b : undefined;
    const guest =
      a?.actor === 'pebble' ? a : b?.actor === 'pebble' ? b : undefined;
    if (
      !hatch ||
      !guest ||
      speed < 100 ||
      this.host.time - this.lastDoorHit < 420
    )
      return;
    this.lastDoorHit = this.host.time;
    this.host.showImpact(hatch, point, speed);
  }
  private playing(track: BurrowTrack) {
    return (
      this.host.activity === 'playing' &&
      !this.host.cues.has(interrupted[track])
    );
  }
  private track(item: CoreItem): BurrowTrack | undefined {
    if (doorwayItems.has(item.id)) return 'doorway';
    if (welcomeItems.has(item.id)) return 'welcome';
  }
  interact(item: CoreItem) {
    const track = this.track(item);
    if (track) this.cancel(track);
  }
  private cancel(track: BurrowTrack) {
    if (!this.playing(track)) return;
    const h = this.host;
    h.cues.add(interrupted[track]);
    for (const item of h.items.values()) {
      if (this.track(item) !== track) continue;
      if (item.toss) {
        item.toss = undefined;
        h.unlock(item);
        item.body.group = 0;
      }
      if (item.orbit) item.orbit.until = h.time;
      if (item.actor) {
        item.next = h.time + 2200 + h.random() * 2000;
        item.until = h.time + 1600;
        h.expression(item, 'surprised');
      }
    }
    h.changed();
  }
  get controls() {
    const hatch = this.host.items.get('hatch');
    return hatch &&
      this.host.time >= 9500 &&
      this.host.time < 11900 &&
      this.playing('doorway')
      ? [hatch]
      : [];
  }
  private position(item: CoreItem | undefined, x: number, y: number) {
    if (!item) return;
    const h = this.host;
    h.guide(item.id, x, y);
  }
  direct() {
    if (this.playing('welcome')) this.welcome();
    if (this.playing('doorway')) this.doorway();
    if (this.host.time > 21000)
      this.host.finish(
        this.playing('doorway') ? { pebble: 'disappointed' } : {},
      );
  }
  private welcome() {
    const h = this.host,
      t = h.time,
      { floor } = this.layout,
      u = this.unit;
    const lantern = h.items.get('actor-lantern'),
      moss = h.items.get('actor-moss'),
      mushroom = h.items.get('welcome-mushroom'),
      plate = h.items.get('plate');
    if (!lantern || !moss || !mushroom || !plate) {
      this.cancel('welcome');
      return;
    }
    const seat = h.items.get('right-bench');
    if (!seat) {
      this.cancel('welcome');
      return;
    }
    const seatY = seat.body.y - seat.h * 0.45 - lantern.h * 0.38;
    if (t < 7200) h.guide(lantern.id, lantern.homeX);
    else {
      const progress = clamp((t - 7200) / 1400, 0, 1),
        groundY = floor - lantern.h * 0.38;
      h.guide(
        lantern.id,
        lantern.homeX + (seat.body.x - lantern.homeX) * progress,
        groundY +
          (seatY - groundY) * progress -
          Math.sin(progress * Math.PI) * 32 * u,
      );
    }
    this.cue(100, 2700, () => {
      h.say(lantern, lines[h.locale][0], true);
      h.expression(lantern, 'happy');
    });
    this.cue(101, 5500, () => {
      if (mushroom) {
        h.unlock(mushroom);
        mushroom.toss = {
          from: t,
          until: t + 1550,
          x: mushroom.body.x,
          y: mushroom.body.y,
          angle: mushroom.body.angle,
        };
        mushroom.fixed = mushroom.body.static = true;
        mushroom.body.invMass = mushroom.body.invInertia = 0;
        mushroom.body.group = 120;
        mushroom.body.vx = mushroom.body.vy = mushroom.body.omega = 0;
      }
      lantern.body.vy = -85 * u;
      h.expression(lantern, 'excited');
    });
    if (mushroom?.toss) {
      const flight = mushroom.toss,
        progress = clamp(
          (t - flight.from) / (flight.until - flight.from),
          0,
          1,
        ),
        ease = 1 - (1 - progress) ** 2,
        dy = -plate.h * 0.05 - mushroom.h * 0.415,
        a = plate.body.angle,
        x = plate.body.x - dy * Math.sin(a),
        y = plate.body.y + dy * Math.cos(a);
      // Follow one continuous arc to the actual plate surface. Ease the final
      // descent to zero velocity before handing over to the support transform.
      mushroom.body.x = flight.x + (x - flight.x) * ease;
      mushroom.body.y =
        flight.y + (y - flight.y) * ease - 4 * ease * (1 - ease) * 90 * u;
      mushroom.body.angle =
        flight.angle * (1 - ease) +
        a * ease -
        Math.sin(progress * Math.PI) * 0.3;
      mushroom.body.sync();
      if (progress >= 1) {
        mushroom.toss = undefined;
        mushroom.support = { id: plate.id, dx: 0, dy };
      }
    }
    if (!mushroom?.toss)
      this.cue(102, 7050, () => {
        h.expression(moss, 'surprised');
        h.say(moss, lines[h.locale][1], true);
        moss.until = t + 3600;
      });
    this.cue(103, 7800, () => {
      h.expression(moss, 'scared');
      moss.until = t + 4000;
      h.expression(lantern, 'shy');
    });
    this.cue(112, 9500, () => {
      h.expression(moss, 'looking');
    });
  }
  private doorway() {
    const h = this.host,
      t = h.time,
      { floor, ceiling } = this.layout,
      u = this.unit;
    const sprout = h.items.get('actor-sprout'),
      pebble = h.items.get('actor-pebble');
    if (!sprout || !pebble || !h.items.has('hatch')) {
      this.cancel('doorway');
      return;
    }
    this.position(
      sprout,
      222 + Math.sin(t * 0.0011) * 8,
      floor - 155 * u + Math.sin(t * 0.0016) * 5,
    );
    if (t < 11900)
      h.expression(
        sprout,
        t < 5000
          ? 'looking'
          : t < 7200
            ? 'content'
            : t < 8500
              ? 'happy'
              : t < 9500
                ? 'wink'
                : 'glowing',
      );
    this.cue(104, 9500, () => {
      sprout.orbit = { next: t + 18000, until: t + 3000 };
      h.expression(sprout, 'glowing');
    });
    if (pebble) {
      const doorX =
        (this.layout.entrance.left + this.layout.entrance.right) / 2;
      const x = 850 - (850 - doorX) * clamp(t / 13200, 0, 1);
      if (t < 13200) {
        pebble.body.vx = clamp((x - pebble.body.x) * 4 - 55, -90, 0);
        pebble.body.wake();
        driveCompanionRoll(pebble.body, h.dt);
      } else if (t < 19300) {
        pebble.body.vx += (doorX - pebble.body.x) * h.dt * 7;
      }
      for (const [cue, at] of [
        [105, 13700],
        [106, 15400],
        [107, 17100],
      ] as const)
        this.cue(cue, at, () => {
          pebble.body.vy = -320 * u;
          pebble.body.wake();
          h.expression(pebble, 'determined');
        });
      this.cue(108, 19000, () => {
        h.expression(pebble, 'disappointed');
        pebble.until = t + 6500;
        pebble.body.vx = 0;
      });
      if (pebble.body.y > ceiling && t < 13200)
        pebble.body.vy -= h.world.gravity * h.dt; // Interference may bring it inside; the authored walk never teleports it back out.
    }
  }
  actor(item: CoreItem) {
    const h = this.host,
      b = item.body;
    const track = this.track(item);
    if (
      !item.actor ||
      (track && this.playing(track)) ||
      h.time < item.thrownUntil
    )
      return false;
    const { floor, ceiling, surface } = this.layout;
    if (item.actor === 'pebble') {
      if (
        item.placedAt !== undefined &&
        b.y > ceiling + item.h * 0.4 &&
        b.x > 70 &&
        b.x < 690 &&
        !h.cues.has(109) &&
        h.time - item.placedAt >= 500
      ) {
        if (h.say(item, lines[h.locale][2])) {
          h.cues.add(109);
          h.expression(item, 'happy');
          item.until = h.time + 2200;
        }
      }
      if (h.time > item.next) {
        item.homeX =
          b.y < surface + item.h
            ? 300 + h.random() * 570
            : 130 + h.random() * 500;
        item.next = h.time + 4000 + h.random() * 4000;
      }
      driveCompanionRoll(b, h.dt, clamp((item.homeX - b.x) * 0.65, -80, 80));
      return true;
    }
    if (item.actor === 'sprout') {
      if (h.time > item.next) {
        item.homeX = 160 + h.random() * 480;
        item.homeY =
          ceiling +
          item.h +
          h.random() * Math.max(20, floor - ceiling - item.h * 2);
        item.next = h.time + 3500 + h.random() * 7000;
        h.expression(item, h.random() < 0.5 ? 'looking' : 'flying');
      }
      h.guide(item.id, item.homeX, item.homeY + Math.sin(h.time * 0.0014) * 5);
      item.mode = 'hover';
    } else if (item.actor === 'lantern') {
      if (h.time > item.next) {
        item.homeX = 130 + h.random() * 510;
        item.next = h.time + 4000 + h.random() * 5000;
        h.expression(item, h.random() < 0.5 ? 'content' : 'happy');
      }
      h.guide(item.id, item.homeX);
    } else if (item.actor === 'moss' && h.time > item.next) {
      h.expression(item, h.random() < 0.5 ? 'looking' : 'content');
      item.next = h.time + 5000 + h.random() * 5000;
    }
    b.omega +=
      (-Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * 7 - b.omega * 3) *
      h.dt;
    return true;
  }
}
