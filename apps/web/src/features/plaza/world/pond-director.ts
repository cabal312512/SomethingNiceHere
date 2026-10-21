import {
  companionCatalog,
  companionSize,
  type CompanionKind,
} from '@snh/contracts/companions';
import { Physics, type Body } from '../../game/core/physics.js';
import { ShallowWater } from '../../game/core/shallow-water';
import { cloudMotion } from '../../companions/cloud-behavior';
import { calculatorMount } from '../../companions/calculator-behavior';
import {
  aimCalculatorWeapon,
  clearCalculatorWeapon,
} from '../../companions/calculator-weapon';
import {
  ElectricBolts,
  electricBurstTiming,
  type ElectricBolt,
  type ElectricShock,
  type ElectricFlash,
  type ElectricContact,
} from '../../companions/combat/electric-bolts';
import {
  CompanionCombat,
  type Combatant,
  type CombatAttack,
  type CombatBlast,
} from '../../companions/companion-combat';
import {
  paintCompanionCombat,
  paintSproutMagicCircle,
} from '../../companions/companion-combat-paint';
import {
  paintSproutOrbit,
  emitCompanionBurst,
  type CompanionParticle,
} from '../../companions/companion-effects';
import { pondGround, pondLayout, pondDockLayout } from './pond-layout';
import type { SceneHost } from './scene-host';
import type { CoreItem } from './core-types';
type PondHost = Pick<
  SceneHost,
  | 'height'
  | 'time'
  | 'dt'
  | 'world'
  | 'vitality'
  | 'locale'
  | 'activity'
  | 'items'
  | 'add'
  | 'unlock'
  | 'expression'
  | 'say'
  | 'finish'
  | 'changed'
  | 'random'
> & {
  readonly particles: CompanionParticle[];
  held(item: CoreItem): boolean;
  cancel(): void;
};
type Phase =
  | 'play'
  | 'attack'
  | 'rescue'
  | 'retaliate'
  | 'fall'
  | 'celebrate'
  | 'done'
  | 'cancelled';
export type PondSnapshot = {
  phase: Phase;
  at: number;
  fired: number;
  hits: number;
  returns: number;
  received: number;
  recoverAt?: number;
  bolts: ElectricBolt[];
  shocks: ElectricShock[];
  impacts?: ElectricShock[];
  flashes: ElectricFlash[];
  attacks: CombatAttack[];
  blasts: CombatBlast[];
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const ease = (n: number) => {
  const p = clamp(n, 0, 1);
  return p * p * (3 - 2 * p);
};
const lines = {
  zh: '救命！',
  en: 'Help!',
  ja: '助けて！',
  ko: '살려 줘!',
} as const;
/** Local rescue choreography. Water, pulse collision and homing attacks remain reusable mechanisms. */
export class PondDirector {
  private phase: Phase = 'play';
  private at = 0;
  private fired = 0;
  private hits = 0;
  private returns = 0;
  private received = 0;
  private recoverAt = 0;
  private terrain: Body[] = [];
  private electric: ElectricBolts;
  private combat = new CompanionCombat();
  private orbit = { next: Infinity, until: 0 };
  readonly water: ShallowWater;
  constructor(private host: PondHost) {
    this.electric = new ElectricBolts(host.vitality.buffs);
    const p = pondLayout(host.height);
    this.water = new ShallowWater(
      {
        left: p.wetLeft,
        right: p.wetRight,
        surface: p.water,
        bottom: host.height,
      },
      (x, power, y) => {
        for (let n = 0; n < 10; n++)
          host.particles.push({
            x,
            y,
            vx: (n - 4.5) * 18,
            vy: -75 - power * 85 - (n % 3) * 16,
            gravity: 240,
            life: 900,
            max: 900,
            size: 1.8 + (n % 3) * 0.6,
            color: '#c4f8ff',
            star: false,
            water: true,
          });
      },
    );
  }
  private actor(kind: CompanionKind, x: number, y: number, size: number) {
    const c = companionCatalog[kind],
      w = companionSize(kind, size);
    const item = this.host.add(
      {
        id: `actor-${kind}`,
        actor: kind,
        w,
        h: w,
        color: c.color,
        material: 'cloth',
        hp: c.hp,
        expression:
          kind === 'calculator'
            ? 'serious'
            : kind === 'sprout'
              ? 'sleepy'
              : 'happy',
        tone: 0,
        flying: kind === 'calculator',
      },
      x,
      y,
    );
    if (kind === 'cloud') item.cloud = cloudMotion(x, y);
    if (kind === 'cloud') item.flying = false;
    return item;
  }
  populate() {
    const h = this.host,
      p = pondLayout(h.height);
    this.rebuildTerrain();
    const dockLayout = pondDockLayout(h.height);
    const dock = h.add(
      {
        id: 'pond-dock',
        prop: 'pond-dock',
        w: dockLayout.w,
        h: dockLayout.h,
        color: '#e6c18f',
        material: 'wood',
        hp: 2240,
        expression: 'idle',
        tone: 0,
      },
      dockLayout.x,
      dockLayout.y,
      true,
    );
    dock.body.group = 517;
    for (const [id, prop, dx, w, tall, color, foot] of [
      ['dock-seat', 'bench', -20, 42, 29, '#dec092', 0.415],
      ['dock-bucket', 'pond-bucket', 25, 28, 38, '#e1bb8f', 0.43],
    ] as const) {
      const dy = dockLayout.top - dockLayout.y - tall * foot;
      const item = h.add(
        {
          id,
          prop,
          w,
          h: tall,
          color,
          material: 'wood',
          hp: 1040,
          expression: 'idle',
          tone: 0,
        },
        dockLayout.x + dx,
        dockLayout.y + dy,
        true,
      );
      item.support = { id: dock.id, dx, dy };
      item.body.group = 517;
    }
    for (const [n, x, baseW, baseH] of [[0, 74, 150, 242]] as const) {
      const plantScale = clamp(h.height / 500, 0.5, 1.05),
        w = baseW * plantScale,
        tall = baseH * plantScale;
      h.add(
        {
          id: `pond-tree-${n}`,
          prop: 'tree',
          w,
          h: tall,
          color: ['#72cd9c', '#d9d574', '#f3a8b6'][n]!,
          material: 'wood',
          hp: 1840,
          expression: 'idle',
          tone: 0,
          variant: n,
        },
        x,
        pondGround(h.height, x) - tall * 0.46,
        true,
      );
    }
    for (const [id, prop, x, w, tall, color, material] of [
      ['pond-mushrooms', 'mushrooms', 930, 42, 32, '#c6b4d9', 'cloth'],
      ['pond-stone', 'stone', 982, 30, 16, '#bdcbd7', 'stone'],
      ['pond-flower-left', 'flower', 183, 21, 32, '#efbfd8', 'cloth'],
      ['pond-seeds', 'seeds', 216, 25, 33, '#d9cf9d', 'cloth'],
      ['pond-watering-can', 'watering-can', 253, 34, 31, '#9acddd', 'wood'],
    ] as const)
      h.add(
        {
          id,
          prop,
          w,
          h: tall,
          color,
          material,
          hp: 960,
          expression: 'idle',
          tone: 0,
        },
        x,
        pondGround(h.height, x) - tall * 0.46,
      );
    for (const [n, x, y, w, tall, variant] of [
      [0, 0.27, 0.2, 157, 83, 0],
      [1, 0.57, 0.1, 199, 84, 3],
      [2, 0.81, 0.27, 122, 81, 1],
    ] as const) {
      h.add(
        {
          id: `pond-cloud-${n}`,
          prop: 'cloud',
          w,
          h: tall,
          color: '#d6eff7',
          material: 'cloud',
          hp: 1040,
          expression: 'idle',
          tone: 0,
          variant,
        },
        x * 1000,
        y * h.height,
        false,
        true,
      );
    }
    h.add(
      {
        id: 'sun',
        prop: 'sun',
        w: 132,
        h: 132,
        color: '#ffe18d',
        material: 'cloud',
        hp: 1320,
        expression: 'happy',
        tone: 0,
      },
      907,
      h.height * 0.13,
      false,
      true,
    );
    const cloud = this.actor('cloud', 470, p.water - 26, 67);
    cloud.next = Infinity;
    this.actor('moss', 566, p.water - 22, 62);
    const sleeper = this.actor(
      'sprout',
      132,
      pondGround(h.height, 132) - 26,
      70,
    );
    sleeper.body.angle = -Math.PI * 0.44;
    sleeper.body.sync();
    const calculator = this.actor('calculator', 1070, p.water - 154, 84);
    this.host.world.remove(calculator.body);
  }
  rebuildTerrain() {
    const h = this.host,
      p = pondLayout(h.height);
    this.water.region = {
      left: p.wetLeft,
      right: p.wetRight,
      surface: p.water,
      bottom: h.height,
    };
    for (const b of this.terrain) h.world.remove(b);
    this.terrain = [];
    h.world.bounds[0]!.y = h.height + 50;
    h.world.bounds[0]!.sync();
    for (let x = 0; x < 1000; x += 20) {
      const a = pondGround(h.height, x),
        b = pondGround(h.height, x + 20);
      if (Math.min(a, b) > h.height - 1) continue;
      const body = Physics.Body.fromPolygon(
        [
          { x, y: a },
          { x: x + 20, y: b },
          { x: x + 20, y: h.height + 50 },
          { x, y: h.height + 50 },
        ],
        { static: true, friction: 0.75, bounce: 0.16 },
      );
      h.world.add(body);
      this.terrain.push(body);
    }
  }
  private get leaf() {
    return this.host.items.get('actor-sprout');
  }
  private get calculator() {
    const item = this.host.items.get('actor-calculator');
    return item?.away ? undefined : item;
  }
  private get swimmers() {
    return [
      this.host.items.get('actor-cloud'),
      this.host.items.get('actor-moss'),
    ].filter((i): i is CoreItem => !!i);
  }
  private setPhase(phase: Phase) {
    if (phase !== 'attack' && this.calculator)
      clearCalculatorWeapon(this.calculator.body);
    this.phase = phase;
    this.at = this.host.time;
  }
  private flyTo(i: CoreItem, x: number, y: number, speed = 5) {
    const h = this.host,
      b = i.body;
    if (h.held(i)) return;
    b.wake();
    b.force(0, -h.world.gravity / i.mass);
    b.vx +=
      (clamp((x - b.x) * speed, -700, 700) - b.vx) * (1 - Math.exp(-h.dt * 7));
    b.vy +=
      (clamp((y - b.y) * speed, -650, 650) - b.vy) * (1 - Math.exp(-h.dt * 7));
    b.omega +=
      (-Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * 9 - b.omega * 4) *
      h.dt;
  }
  private sample(i: CoreItem, team: number): Combatant {
    return {
      kind: i.actor!,
      x: i.body.x,
      y: i.body.y,
      vx: i.body.vx,
      vy: i.body.vy,
      size: i.w,
      team,
    };
  }
  direct() {
    const h = this.host,
      leaf = this.leaf,
      calc = this.calculator,
      p = pondLayout(h.height);
    if (!leaf || !calc) {
      this.interrupt();
      return;
    }
    const age = h.time - this.at;
    if (this.phase === 'play') {
      if (!h.held(calc)) {
        calc.body.x = 1070 - 275 * ease((h.time - 3600) / 3400);
        calc.body.y = p.water - 154;
        calc.body.vx = calc.body.vy = 0;
        calc.body.sync();
      }
      if (h.time > 7400) {
        h.world.add(calc.body);
        for (const i of this.swimmers) h.expression(i, 'surprised');
        this.setPhase('attack');
      }
    } else if (this.phase === 'attack') {
      if (!this.fired && age >= 1200) {
        for (let n = 0; n < electricBurstTiming.shots; n++) {
          const target = this.swimmers[n % this.swimmers.length]!.body;
          const angle = Math.atan2(
            target.y - calc.body.y,
            target.x - calc.body.x,
          );
          const port = calculatorMount({ ...calc.body, size: calc.w }, angle);
          this.electric.launch(
            port,
            target,
            calc.w,
            h.time +
              electricBurstTiming.charge +
              n * electricBurstTiming.interval,
            port,
          );
        }
        this.fired = electricBurstTiming.shots;
      }
      const flash =
        this.electric.flashes.find((f) => f.start >= h.time) ??
        this.electric.flashes.at(-1);
      if (flash) {
        const angle = aimCalculatorWeapon(
          calc.body,
          flash.angle,
          h.time,
          flash.start + 180,
        );
        // Scheduled pulses and their charge glow follow the same orbiting muzzle.
        const port = calculatorMount({ ...calc.body, size: calc.w }, angle);
        for (const charge of this.electric.flashes) {
          if (charge.start < h.time) continue;
          Object.assign(charge, port, { source: { ...port } });
          const bolt = this.electric.bolts.find(
            (b) => b.start === charge.start,
          );
          if (bolt) Object.assign(bolt, port);
        }
      }
      if (this.fired === 3 && !this.electric.bolts.length && age > 3100) {
        if (this.hits) {
          // The cry is the only switch that wakes the sleeper. Blocked pulses never reach here.
          const cried = h.say(
            this.swimmers.find((i) => i.actor === 'moss') ?? this.swimmers[0],
            lines[h.locale],
            true,
          );
          if (!cried) return;
          for (const i of this.swimmers) h.expression(i, 'crying');
          h.expression(leaf, 'surprised');
          leaf.until = h.time + 1000;
          this.setPhase('rescue');
        } else this.interrupt();
      }
    } else if (this.phase === 'rescue') {
      if (age > 3000) {
        h.expression(leaf, 'happy');
        this.setPhase('retaliate');
      }
    } else if (this.phase === 'retaliate') {
      if (this.returns < 3 && age >= 950 + this.returns * 750) {
        this.combat.launchSeeker(
          this.sample(leaf, 0),
          this.sample(calc, 1),
          h.time,
          Math.atan2(calc.body.y - leaf.body.y, calc.body.x - leaf.body.x) +
            [-0.95, 0, 0.95][this.returns]!,
        );
        this.returns++;
      }
      if (
        this.returns === 3 &&
        this.received >= 3 &&
        !this.combat.attacks.length
      ) {
        calc.body.vx = clamp(calc.body.vx, -220, 220);
        calc.body.vy = -180;
        calc.body.omega = 13;
        this.setPhase('fall');
      }
    } else if (this.phase === 'fall') {
      const ground = pondGround(h.height, calc.body.x);
      if (
        calc.body.x > p.right + calc.w * 0.45 &&
        age > 450 &&
        calc.body.y + calc.h * 0.38 >= ground - 5
      ) {
        calc.body.vx *= 0.15;
        calc.body.vy = 0;
        calc.body.omega = 0;
        h.expression(calc, 'crying');
        this.setPhase('celebrate');
      }
    } else if (this.phase === 'celebrate' && age > 8200) {
      // The show ends for everyone else; the defeated guest recovers independently.
      this.recoverAt = h.time + 5500;
      h.finish({
        sprout: 'happy',
        cloud: 'happy',
        moss: 'happy',
        calculator: 'crying',
      });
      this.setPhase('done');
      h.changed();
    }
  }
  controls(i: CoreItem) {
    if (!i.actor) return false;
    const h = this.host,
      p = pondLayout(h.height),
      b = i.body;
    if (i.actor === 'calculator') {
      if (this.phase === 'done' && !i.flying && h.time >= this.recoverAt) {
        i.flying = true;
        i.homeX = clamp(b.x, 730, 915);
        i.homeY = p.water - 155;
        h.expression(i, 'unimpressed');
        h.changed();
      }
      if (this.phase === 'play') return true;
      if (
        this.phase === 'fall' ||
        (this.phase === 'retaliate' && this.received > 0)
      ) {
        if (this.phase === 'retaliate') b.force(0, -h.world.gravity / i.mass);
        else {
          b.vx +=
            (clamp((890 - b.x) * 5, -350, 350) - b.vx) *
            (1 - Math.exp(-h.dt * 6));
          if (b.x < p.right + i.w * 0.6) {
            b.force(0, -h.world.gravity / i.mass);
            b.vy = Math.min(b.vy, 65);
          }
        }
        return true;
      }
      if (this.phase === 'celebrate' || (this.phase === 'done' && !i.flying)) {
        b.omega +=
          (-Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * 10 -
            b.omega * 5) *
          h.dt;
        return true;
      }
      const cancelled = this.phase === 'cancelled';
      h.expression(
        i,
        cancelled && h.time - this.at < 900
          ? 'surprised'
          : this.phase === 'done' || cancelled
            ? 'unimpressed'
            : this.phase === 'retaliate' && this.returns > 0
              ? 'surprised'
              : 'serious',
      );
      this.flyTo(i, i.homeX > 1000 ? 795 : i.homeX, i.homeY, 3.6);
      return true;
    }
    if (this.phase === 'done' && i.actor !== 'cloud') return false;
    if (i.actor === 'sprout') {
      if (
        this.phase === 'play' ||
        this.phase === 'attack' ||
        this.phase === 'cancelled'
      ) {
        h.expression(i, 'sleepy');
        b.vx += (i.homeX - b.x) * h.dt * 12;
        b.vx *= Math.exp(-h.dt * 6);
        const turn = -Math.PI * 0.44 - b.angle;
        b.omega +=
          (Math.atan2(Math.sin(turn), Math.cos(turn)) * 12 - b.omega * 6) *
          h.dt;
        return true;
      }
      if (this.phase === 'celebrate') {
        const calc = this.calculator;
        if (!calc) return true;
        const x = clamp(calc.body.x - 82, p.right + i.w * 0.45 + 10, 915),
          y = pondGround(h.height, x) - i.h * 0.38;
        if (h.time - this.at < 900) this.flyTo(i, x, y, 7);
        else {
          b.vx += (x - b.x) * h.dt * 4;
          if (
            Math.floor((h.time - this.at - 900) / 650) !==
              Math.floor((h.time - this.at - 900 - h.dt * 1000) / 650) &&
            b.y + i.h * 0.4 > pondGround(h.height, b.x) - 9
          )
            b.vy = -155;
        }
        h.expression(i, 'happy');
        return true;
      }
      if (this.phase === 'rescue') {
        const age = h.time - this.at;
        if (age < 650) return true;
        this.flyTo(
          i,
          age < 1600 ? i.homeX : 400,
          Math.max(70, p.water - 300),
          7,
        );
      } else this.flyTo(i, 400, Math.max(80, p.water - 270), 6);
      i.mode = 'hover';
      return true;
    }
    if (i.actor === 'cloud' || i.actor === 'moss') {
      if (this.phase === 'cancelled' && i.actor !== 'cloud') return false;
      if (!this.water.touchesSurface(b, i.w * 0.38, h.time)) return true;
      const slot = i.actor === 'cloud' ? 470 : 590;
      b.vx += (clamp((slot - b.x) * 2, -70, 70) - b.vx) * h.dt * 3;
      const offset = i.actor === 'cloud' ? 0 : 650,
        elapsed = h.time + offset;
      const lively =
        this.phase === 'play' ||
        this.phase === 'celebrate' ||
        this.phase === 'done' ||
        this.phase === 'cancelled';
      b.vy += Math.sin(elapsed * 0.0041) * (lively ? 185 : 140) * h.dt;
      const period = lively ? 1850 : 2100;
      if (
        Math.floor(elapsed / period) !==
        Math.floor((elapsed - h.dt * 1000) / period)
      ) {
        if (b.y + i.w * 0.38 >= p.water - 16) b.vy = -(lively ? 125 : 95);
        this.water.ripple(b.x, h.time, lively ? 0.85 : 0.65);
      }
      const look = Math.floor(elapsed / 1600) % 4;
      const face =
        lively && !(this.phase === 'play' && h.time >= 6100)
          ? (['happy', 'content', 'excited', 'happy'] as const)[look]!
          : this.phase === 'play' || (this.phase === 'attack' && !this.fired)
            ? 'surprised'
            : h.time < i.hitUntil
              ? 'crying'
              : this.phase === 'rescue'
                ? h.time - this.at < 1300
                  ? 'scared'
                  : 'surprised'
                : this.phase === 'retaliate'
                  ? this.returns > 0
                    ? look % 2
                      ? 'surprised'
                      : 'content'
                    : 'scared'
                  : this.phase === 'fall'
                    ? 'surprised'
                    : 'scared';
      h.expression(i, face);
      return true;
    }
    return false;
  }
  /** First solid intersection wins, including props moved into a bolt's path. */
  private contact(
    from: {
      x: number;
      y: number;
    },
    to: {
      x: number;
      y: number;
    },
  ): ElectricContact | undefined {
    let nearest = Infinity,
      result: ElectricContact | undefined;
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
    for (let n = 0; n <= steps; n++) {
      const t = n / steps,
        x = from.x + dx * t,
        y = from.y + dy * t;
      if (y >= pondGround(this.host.height, x)) {
        nearest = t;
        result = { x, y };
        break;
      }
    }
    for (const i of this.host.items.values()) {
      if (
        i.actor === 'calculator' ||
        i.away ||
        i.prop === 'cloud' ||
        i.prop === 'sun'
      )
        continue;
      const b = i.body,
        c = Math.cos(-b.angle),
        s = Math.sin(-b.angle);
      const ox = (from.x - b.x) * c - (from.y - b.y) * s,
        oy = (from.x - b.x) * s + (from.y - b.y) * c;
      const vx = dx * c - dy * s,
        vy = dx * s + dy * c;
      let enter = 0,
        exit = 1;
      for (const [v, o, extent] of [
        [vx, ox, i.w * (i.actor ? 0.38 : 0.43)],
        [vy, oy, i.h * (i.actor ? 0.38 : 0.46)],
      ] as const) {
        if (Math.abs(v) < 0.00001) {
          if (Math.abs(o) > extent) {
            enter = 2;
            break;
          }
          continue;
        }
        const a = (-extent - o) / v,
          z = (extent - o) / v;
        enter = Math.max(enter, Math.min(a, z));
        exit = Math.min(exit, Math.max(a, z));
      }
      if (enter <= exit && enter < nearest) {
        nearest = enter;
        result = {
          x: i.actor ? b.x : from.x + dx * enter,
          y: i.actor ? b.y : from.y + dy * enter,
          actor: i.actor,
          entity: i.id,
        };
      }
    }
    return result;
  }
  physics() {
    const h = this.host,
      calc = this.calculator,
      leaf = this.leaf;
    for (const i of h.items.values()) {
      if (h.held(i)) {
        this.water.resetContact(i.body);
        if (i.actor === 'calculator') {
          i.homeX = i.body.x;
          i.homeY = i.body.y;
        }
        continue;
      }
      if (!i.floats && i.actor !== 'calculator' && i.actor !== 'sprout')
        this.water.step(
          i.body,
          Math.min(i.w, i.h) * 0.38,
          h.dt,
          h.time,
          h.world.gravity,
        );
    }
    this.electric.step(
      h.dt,
      h.time,
      (a, b) => this.contact(a, b),
      (contact) => {
        if (contact.actor !== 'cloud' && contact.actor !== 'moss') return;
        this.hits++;
        const i = h.items.get(`actor-${contact.actor}`);
        if (i) {
          i.hitUntil = h.time + 580;
          h.expression(i, 'crying');
        }
      },
    );
    if (calc && leaf) {
      this.combat.step(
        h.dt,
        h.time,
        [this.sample(leaf, 0), this.sample(calc, 1)],
        h.particles,
        h.random,
        { width: 1000, height: h.height },
      );
      const impulse = this.combat.takeImpulse('calculator');
      if (impulse) {
        this.received++;
        calc.flying = false;
        calc.body.wake();
        calc.body.vx += impulse.x * 0.42;
        calc.body.vy = -190 - this.received * 24;
        calc.body.omega = 10 + this.received * 3;
        h.expression(calc, 'crying');
        h.changed();
        if (this.received === 3) {
          emitCompanionBurst(
            h.particles,
            calc.body.x,
            calc.body.y,
            '#d6fff0',
            24,
            2.5,
            h.random,
          );
          for (let n = 0; n < 3; n++)
            h.particles.push({
              x: calc.body.x,
              y: calc.body.y,
              vx: 0,
              vy: 0,
              gravity: 0,
              life: 750 + n * 100,
              max: 750 + n * 100,
              size: calc.w * (0.4 + n * 0.2),
              color: n % 2 ? '#eaffd5' : '#a8f9e8',
              star: false,
              ring: true,
              ringAspect: 1,
              ringGrowth: calc.w * (1.6 + n * 0.5),
              lineWidth: 2.4 - n * 0.5,
            });
        }
      }
    }
  }
  interact(i: CoreItem) {
    if (
      i.actor === 'calculator' &&
      (this.phase === 'play' || this.phase === 'attack')
    )
      this.interrupt();
  }
  interrupt() {
    if (this.phase === 'done' || this.phase === 'cancelled') return;
    this.electric.clear();
    this.combat.stop();
    const calc = this.calculator;
    if (calc) {
      this.host.world.add(calc.body);
      calc.flying = true;
      calc.homeX = clamp(calc.body.x, 100, 920);
      calc.homeY = clamp(calc.body.y, 80, this.host.height - 130);
      this.host.expression(calc, 'surprised');
    }
    this.setPhase('cancelled');
    this.host.cancel();
    this.host.changed();
  }
  paint(ctx: CanvasRenderingContext2D) {
    const h = this.host;
    this.water.paint(ctx, h.time);
    for (const i of this.swimmers)
      this.water.paintContact(ctx, i.body, i.w * 0.38, h.time);
    this.electric.paint(ctx, h.time);
    paintCompanionCombat(ctx, this.combat, h.time, 1000, h.height);
    if (this.phase === 'retaliate' && this.leaf) {
      this.orbit.until = h.time + 500;
      paintSproutOrbit(
        ctx,
        {
          x: this.leaf.body.x,
          y: this.leaf.body.y,
          w: this.leaf.w,
          h: this.leaf.h,
        },
        h.time,
        this.orbit,
        h.random,
      );
      const leaf = this.leaf;
      paintSproutMagicCircle(
        ctx,
        {
          kind: 'starstorm',
          owner: 'sprout',
          target: 'calculator',
          team: 0,
          x: leaf.body.x,
          y: leaf.body.y,
          size: leaf.w,
          start: this.at,
          end: this.at + 6000,
          nextVolley: Infinity,
        },
        h.time,
      );
    }
  }
  capture(): PondSnapshot {
    return structuredClone({
      phase: this.phase,
      at: this.at,
      fired: this.fired,
      hits: this.hits,
      returns: this.returns,
      received: this.received,
      recoverAt: this.recoverAt,
      bolts: this.electric.bolts,
      shocks: this.electric.shocks,
      impacts: this.electric.impacts,
      flashes: this.electric.flashes,
      attacks: this.combat.attacks,
      blasts: this.combat.blasts,
    });
  }
  restore(s?: PondSnapshot) {
    this.rebuildTerrain();
    if (!s) return;
    this.phase = s.phase;
    if (s.phase === 'play' && this.calculator)
      this.host.world.remove(this.calculator.body);
    this.at = s.at;
    this.fired = s.fired;
    this.hits = s.hits;
    this.returns = s.returns;
    this.received = s.received;
    this.recoverAt = s.recoverAt ?? 0;
    this.electric.bolts.push(...structuredClone(s.bolts));
    this.electric.shocks.push(...structuredClone(s.shocks));
    this.electric.impacts.push(...structuredClone(s.impacts ?? s.shocks));
    this.electric.flashes.push(...structuredClone(s.flashes ?? []));
    this.combat.attacks.push(...structuredClone(s.attacks));
    this.combat.blasts.push(...structuredClone(s.blasts));
  }
  dispose() {
    if (this.calculator) clearCalculatorWeapon(this.calculator.body);
    this.electric.clear();
    this.combat.stop();
    this.water.clear();
    for (const b of this.terrain) this.host.world.remove(b);
    this.terrain = [];
  }
}
