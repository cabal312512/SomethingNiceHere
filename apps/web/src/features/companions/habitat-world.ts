import { hoverCalculator } from './calculator-behavior';
import { calculatorReaction } from './calculator-reaction';
import { syncCalculatorWeapon } from './calculator-weapon';
import {
  driveCompanionRoll,
  isRollingCompanion,
} from './companion-locomotion.js';
import {
  emitCompanionAccent,
  emitCompanionBurst,
  emitSproutSplash,
  emitSproutTrail,
  paintCompanionParticles,
  paintSproutOrbit,
  paintSproutDash,
  CompanionFlourishes,
  type CompanionParticle as Particle,
  type SproutOrbitState,
} from './companion-effects';
import { Physics, type Body } from '../game/core/physics.js';
import {
  companionCatalog,
  companionSize,
  normalizeHabitatState,
  sproutTints,
  piecesFor,
  type Companion,
  type HabitatState,
  type HabitatObject,
} from '@snh/contracts/companions';
import type { CompanionExpression } from './CompanionArt';
import { CometFlight } from './comet-behavior';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
  type SproutExcursion,
} from './sprout-behavior';
import type { Locale } from '@snh/contracts';
import {
  CompanionChatter,
  companionCanSpeak,
  type CompanionTrigger,
} from './companion-dialogue';
import {
  bindSpeechBubble,
  paintSpeechBubble,
  type BubbleBinding,
  type ActorBox,
} from './dialogue-layout';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
  type CloudMotion,
} from './cloud-behavior';
export type HabitatEntity = {
  id: string;
  type: 'companion' | 'object' | 'capsule' | 'machine';
  member?: Companion;
  object?: HabitatObject;
  expression: CompanionExpression;
  w: number;
  h: number;
  color: string;
  health?: number;
  tone?: number;
  bubble?: string;
};
type Item = HabitatEntity & {
  body: Body;
  node: HTMLElement | null;
  nextHop: number;
  nextTrick: number;
  emoteUntil: number;
  flyUntil: number;
  hoverUntil?: number;
  targetX?: number;
  targetY?: number;
  nextTint?: number;
  thrownUntil: number;
  lastHit: number;
  born: number;
  mass: number;
  inertia: number;
  cloud?: CloudMotion;
  orbit?: SproutOrbitState;
  member?: Companion;
  bubbleUntil: number;
  excursion?: SproutExcursion;
};
export class HabitatWorld {
  private world: InstanceType<typeof Physics.World>;
  private items = new Map<string, Item>();
  private bodies = new Map<Body, Item>();
  private frame = 0;
  private time = 0;
  private last = 0;
  private particles: Particle[] = [];
  private cometFlight = new CometFlight();
  private flourishes = new CompanionFlourishes();
  private bubbles = new Map<string, BubbleBinding>();
  private speechObstacles: ActorBox[] = [];
  private chatter = new CompanionChatter();
  private bowl: { x: number; y: number; vx: number; vy: number }[] = Array.from(
    { length: 5 },
    (_, i) => ({
      x: [29, 56, 79, 39, 65][i]!,
      y: [63, 65, 60, 36, 34][i]!,
      vx: 0,
      vy: 0,
    }),
  );
  private state: HabitatState | null = null;
  private width = 300;
  private height = 300;
  private scale = 1;
  private resize: ResizeObserver;
  private disposed = false;
  private saveAt = 0;
  private pendingMachineExplosion = false;
  private lastMachineOrigin = { x: 90, y: 120 };
  private sequence: { member: Companion; due: number }[] = [];
  private held: {
    item: Item;
    dx: number;
    dy: number;
    x: number;
    y: number;
    time: number;
    vx: number;
    vy: number;
    moved: boolean;
    contact?: string;
  } | null = null;
  constructor(
    private host: HTMLElement,
    private canvas: HTMLCanvasElement,
    private emit: (items: HabitatEntity[]) => void,
    private changed: () => void,
    private selected: (id: string) => void,
    private hatching: (value: boolean) => void,
    private reduced = false,
    private machineBroken: () => void = () => {},
    private locale: Locale = 'zh',
  ) {
    this.width = host.clientWidth || 300;
    this.height = host.clientHeight || 260;
    this.world = new Physics.World(this.width, this.height);
    this.resize = new ResizeObserver(() => this.size());
    this.resize.observe(host);
    this.world.onImpact = (a, b, speed, p) => this.impact(a, b, speed, p);
    this.size();
    this.frame = requestAnimationFrame(this.tick);
  }
  private size() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    const px = w / this.width,
      py = h / this.height;
    this.width = w;
    this.height = h;
    this.scale = Math.max(0.68, Math.min(1.2, w / 310));
    this.world.resize(w, h);
    this.world.ceiling = 0;
    this.world.bounds[3]!.y = -50;
    this.world.bounds[3]!.sync();
    this.world.gravity = 300 * this.scale;
    for (const item of this.items.values()) {
      item.body.x *= px;
      item.body.y *= py;
      item.body.sync();
    }
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = w * ratio;
    this.canvas.height = h * ratio;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }
  private publish() {
    this.emit(
      [...this.items.values()].map(
        ({
          id,
          type,
          member,
          object,
          expression,
          w,
          h,
          color,
          health,
          tone,
          bubble,
        }) => ({
          id,
          type,
          member: member ? { ...member } : undefined,
          object: object ? { ...object } : undefined,
          expression,
          w,
          h,
          color,
          health,
          tone,
          bubble,
        }),
      ),
    );
  }
  attach(id: string, node: HTMLElement | null) {
    const item = this.items.get(id);
    if (item) {
      item.node = node;
      if (node) this.paint(item);
    }
  }
  setLocale(locale: Locale) {
    this.locale = locale;
  }
  bindBubble(id: string, node: HTMLElement | null) {
    if (!node) this.bubbles.delete(id);
    else {
      this.speechObstacles = [
        ...this.host.querySelectorAll<HTMLElement>(
          '.habitat-profile,.habitat-roster',
        ),
      ].map((el) => ({
        x: el.offsetLeft + el.offsetWidth / 2,
        y: el.offsetTop + el.offsetHeight / 2,
        w: el.offsetWidth,
        h: el.offsetHeight,
        angle: 0,
      }));
      this.bubbles.set(id, bindSpeechBubble(node, 1, this.width));
      const item = this.items.get(id);
      if (item) this.paintBubble(item);
    }
  }
  private paintBubble(item: Item) {
    const binding = this.bubbles.get(item.id);
    if (!binding) return;
    const box = (i: Item) => ({
      x: i.body.x,
      y: i.body.y,
      w: i.w,
      h: i.h,
      angle: i.body.angle,
    });
    paintSpeechBubble(
      binding,
      box(item),
      [
        ...[...this.items.values()]
          .filter((i) => i.type === 'companion')
          .map(box),
        ...this.speechObstacles,
      ],
      this.width,
      this.height,
    );
  }
  private speak(item: Item, trigger: CompanionTrigger) {
    if (
      item.type !== 'companion' ||
      !item.member ||
      !companionCanSpeak(item.member.kind)
    )
      return;
    const line = this.chatter.choose(
      trigger,
      this.time,
      Math.random,
      item.member.kind,
    );
    if (!line) return;
    for (const other of this.items.values()) {
      other.bubble = undefined;
      other.bubbleUntil = 0;
    }
    item.bubble = line[this.locale];
    item.bubbleUntil = this.time + 2400;
  }
  load(state: HabitatState, pending: string[] = []) {
    state = normalizeHabitatState(state);
    const fresh = this.state?.generation !== state.generation;
    if (!fresh && this.state) {
      const local = this.capture()!;
      state.objects = local.objects;
      state.machine = local.machine;
      state.members = state.members.map((m) => {
        const found = local.members.find((v) => v.id === m.id);
        return found ? { ...m, hp: Math.min(m.hp, found.hp) } : m;
      });
    }
    this.state = structuredClone(state);
    if (fresh) {
      this.up(true);
      for (const item of [...this.items.values()]) this.remove(item);
      this.sequence = [];
      this.particles = [];
      this.pendingBursts.clear();
      this.pendingBreaks.clear();
      this.pendingDeaths.clear();
      this.pendingMachineExplosion = false;
      this.saveAt = 0;
      this.hatching(false);
    }
    const desired = new Set<string>([
      ...(state.machine!.hp > 0 ? ['machine'] : []),
      ...state.objects.map((o) => o.id),
      ...state.members
        .filter((m) => m.hp > 0 && !pending.includes(m.id))
        .map((m) => m.id),
    ]);
    for (const item of [...this.items.values()])
      if (!desired.has(item.id) && item.type !== 'capsule') this.remove(item);
    if (state.machine!.hp > 0 && !this.items.has('machine')) this.addMachine();
    for (const object of state.objects) {
      if (!this.items.has(object.id)) this.addObject(object);
    }
    for (const member of state.members) {
      if (
        member.hp > 0 &&
        !pending.includes(member.id) &&
        !this.items.has(member.id)
      )
        this.addMember(member);
    }
    this.publish();
  }
  private addMachine() {
    const w = 106 * this.scale,
      h = 139 * this.scale,
      b = Physics.Body.rectangle(
        (this.state!.machine!.x / 1000) * this.width,
        Math.max(
          h * 0.48 + 15 * this.scale,
          Math.min(
            this.height - h * 0.5 - 15,
            (this.state!.machine!.y / 1000) * this.height,
          ),
        ),
        w * 0.82,
        h,
        { density: 0.004, bounce: 0.16, friction: 0.85 },
      );
    const item = this.make(
      {
        id: 'machine',
        type: 'machine',
        health: this.state!.machine!.hp,
        w,
        h,
        color: '#9cd6c7',
        expression: 'idle',
      },
      b,
    );
    item.body.invInertia *= 0.25;
    item.inertia = item.body.invInertia;
    item.body.group = 918137;
    return item;
  }
  private make(entity: HabitatEntity, body: Body) {
    body.sync();
    this.world.add(body);
    const item: Item = {
      ...entity,
      body,
      node: null,
      bubbleUntil: 0,
      nextHop: this.time + 1500 + Math.random() * 1800,
      nextTrick: this.time + 4200 + Math.random() * 4500,
      emoteUntil: 0,
      flyUntil: 0,
      thrownUntil: 0,
      lastHit: -10000,
      born: this.time,
      mass: body.invMass,
      inertia: body.invInertia,
    };
    this.items.set(item.id, item);
    this.bodies.set(body, item);
    return item;
  }
  private addMember(member: Companion, at?: { x: number; y: number }) {
    const s = this.scale,
      core = member.kind === 'sprout',
      w = companionSize(member.kind, 38) * s,
      h = companionSize(member.kind, core ? 47 : 43) * s;
    const body = new Physics.Body(
      at?.x ?? (member.x / 1000) * this.width,
      at?.y ??
        Math.min((member.y / 1000) * this.height, this.height - 15 - h / 2),
      [],
      {
        radius: w * 0.4,
        bounce: core ? 0.64 : 0.32,
        friction: 0.62,
        density: 0.003,
      },
    );
    body.angle = (member.angle * Math.PI) / 180;
    body.invInertia *= 0.2;
    const item = this.make(
      {
        id: member.id,
        type: 'companion',
        member: { ...member },
        w,
        h,
        color: companionCatalog[member.kind].color,
        expression: 'happy',
      },
      body,
    );
    item.emoteUntil = this.time + 1600;
    if (member.kind === 'cloud') item.cloud = cloudMotion(body.x, body.y);
    if (at) {
      body.vy = -175 * s;
      body.vx = (Math.random() - 0.5) * 90 * s;
      this.spark(at.x, at.y, item.color, 18);
      this.selected(member.id);
    }
    if (core) {
      item.tone = 0;
      item.nextTint = this.time + 4000 + Math.random() * 4000;
    }
    return item;
  }
  private addObject(object: HabitatObject) {
    const s = this.scale,
      piece = object.kind === 'piece',
      dimensions = piece
        ? [16 + (object.part % 3) * 3, 13 + (object.part % 2) * 4]
        : object.kind === 'house'
          ? [53, 58]
          : object.kind === 'tree'
            ? [47, 65]
            : [27, 41];
    const w = dimensions[0]! * s,
      h = dimensions[1]! * s,
      body = Physics.Body.rectangle(
        (object.x / 1000) * this.width,
        Math.min((object.y / 1000) * this.height, this.height - 15 - h / 2),
        w * 0.76,
        h * 0.88,
        { density: 0.0024, bounce: piece ? 0.23 : 0.14, friction: 0.8 },
      );
    body.angle = (object.angle * Math.PI) / 180;
    if (!piece) body.invInertia *= 0.22;
    return this.make(
      {
        id: object.id,
        type: 'object',
        object: { ...object },
        w,
        h,
        color: '#bad3a1',
        expression: 'idle',
      },
      body,
    );
  }
  private remove(item: Item) {
    this.world.remove(item.body);
    this.bodies.delete(item.body);
    this.items.delete(item.id);
  }
  hatch(members: Companion[], simultaneous = false) {
    this.sequence.push(
      ...members.map((member, i) => ({
        member,
        due: this.time + (simultaneous ? i * 45 : i * 1200) + 150,
      })),
    );
    this.hatching(members.length > 0);
    this.start();
  }
  private launch(member: Companion) {
    const machine = this.items.get('machine'),
      x = machine?.body.x ?? this.lastMachineOrigin.x,
      y = machine
        ? machine.body.y + machine.h * 0.28
        : this.lastMachineOrigin.y;
    const body = new Physics.Body(x, y, [], {
      radius: 13 * this.scale,
      bounce: 0.52,
      friction: 0.52,
      density: 0.002,
    });
    body.vy = machine ? 25 : -70 - Math.random() * 90;
    body.group = 918137;
    body.vx = (machine ? 28 : (Math.random() - 0.5) * 220) * this.scale;
    body.omega = 1.4;
    this.make(
      {
        id: `capsule-${member.id}`,
        type: 'capsule',
        member,
        w: 29 * this.scale,
        h: 29 * this.scale,
        color: companionCatalog[member.kind].color,
        expression: 'idle',
      },
      body,
    );
    this.publish();
  }
  private burst(item: Item) {
    if (!this.items.has(item.id)) return;
    const { x, y } = item.body;
    this.remove(item);
    this.spark(x, y, item.color, 34);
    for (const side of [-1, 1])
      this.particles.push({
        x,
        y,
        vx: side * 48 * this.scale,
        vy: -65 * this.scale,
        life: 850,
        max: 850,
        color: item.color,
        size: 12 * this.scale,
        star: false,
        shell: side,
      });
    if (item.member) this.addMember(item.member, { x, y: y - 5 });
    this.publish();
    this.dirty();
    if (
      !this.sequence.length &&
      ![...this.items.values()].some((i) => i.type === 'capsule')
    )
      this.hatching(false);
  }
  private spark(x: number, y: number, color: string, count: number) {
    emitCompanionBurst(this.particles, x, y, color, count, this.scale);
  }
  private impact(a: Body, b: Body, speed: number, p: { x: number; y: number }) {
    const ia = this.bodies.get(a),
      ib = this.bodies.get(b);
    for (const item of [ia, ib]) {
      if (!item) continue;
      if (item.cloud) wakeCloud(item.cloud, this.time);
      if (
        item.type === 'capsule' &&
        this.time - item.born > 330 &&
        item.body.y > this.height * 0.62
      ) {
        this.pendingBursts.add(item);
        continue;
      }
      const forceful =
        speed > 260 * this.scale &&
        ((!!ia && ia.thrownUntil > this.time) ||
          (!!ib && ib.thrownUntil > this.time));
      if (!forceful) continue;
      this.damage(item, speed, p);
    }
  }
  private damage(item: Item, speed: number, p: { x: number; y: number }) {
    if (this.time - item.lastHit < 350 || !this.items.has(item.id)) return;
    item.lastHit = this.time;
    this.speak(item, 'hurt');
    item.excursion = undefined;
    item.node?.classList.add('is-hit');
    setTimeout(() => item.node?.classList.remove('is-hit'), 180);
    if (item.type === 'companion') {
      if (item.member!.kind === 'calculator') calculatorReaction(item.body).hit(this.time);
      item.expression = 'hurt';
      item.emoteUntil = this.time + 1100;
      if (item.member!.kind === 'sprout')
        this.splash(item.body.x, item.body.y, item.w);
      if (item.member!.kind !== 'sprout') {
        item.member!.hp = Math.max(
          0,
          item.member!.hp -
            Math.min(35, Math.ceil((speed / this.scale - 210) * 0.07)),
        );
        if (!item.member!.hp) this.pendingDeaths.add(item);
      }
    }
    if (item.type === 'object' && item.object!.kind !== 'piece') {
      item.object!.hp = Math.max(
        0,
        item.object!.hp -
          Math.min(
            28,
            Math.max(7, Math.ceil((speed / this.scale - 200) * 0.06)),
          ),
      );
      item.node?.classList.add('is-hit');
      if (item.object!.hp === 0) this.pendingBreaks.add(item);
      setTimeout(() => item.node?.classList.remove('is-hit'), 230);
    }
    if (item.type === 'machine') {
      item.health = Math.max(
        0,
        (item.health ?? 440) -
          Math.min(
            32,
            Math.max(9, Math.ceil((speed / this.scale - 200) * 0.06)),
          ),
      );
      this.state!.machine!.hp = item.health;
      item.node?.classList.add('is-hit');
      setTimeout(() => item.node?.classList.remove('is-hit'), 220);
      if (item.health === 0) this.pendingMachineExplosion = true;
    }
    this.spark(p.x, p.y, item.color, 5);
    this.publish();
    this.dirty();
  }
  private pendingBursts = new Set<Item>();
  private splash(x: number, y: number, size: number) {
    emitSproutSplash(this.particles, x, y, size);
  }
  private pendingBreaks = new Set<Item>();
  private pendingDeaths = new Set<Item>();
  private explodeMachine() {
    const item = this.items.get('machine');
    if (!item) return;
    const { x, y, vx, vy } = item.body;
    this.lastMachineOrigin = { x, y };
    if (this.held?.item === item) this.up(true);
    this.remove(item);
    this.state!.machine!.hp = 0;
    this.state!.machine!.x = (x / this.width) * 1000;
    this.state!.machine!.y = (y / this.height) * 1000;
    const pieces: HabitatObject[] = Array.from({ length: 8 }, (_, part) => ({
      id: `machine-${part}`,
      kind: 'piece',
      source: 'machine',
      part,
      hp: 0,
      x: Math.max(
        20,
        Math.min(
          980,
          ((x + ((part % 3) - 1) * 17 * this.scale) / this.width) * 1000,
        ),
      ),
      y: Math.max(
        20,
        Math.min(
          950,
          ((y - Math.floor(part / 3) * 14 * this.scale) / this.height) * 1000,
        ),
      ),
      angle: part % 2 ? 14 : -14,
    }));
    this.state!.objects = this.state!.objects.filter(
      (o) => o.source !== 'machine',
    ).concat(pieces);
    for (const piece of pieces) {
      const fragment = this.addObject(piece);
      fragment.body.vx = vx * 0.1 + (Math.random() - 0.5) * 150;
      fragment.body.vy = vy * 0.1 - 70 - Math.random() * 90;
      fragment.body.omega = (Math.random() - 0.5) * 4;
    }
    this.spark(x, y, '#c9e7b3', 65);
    this.publish();
    this.machineBroken();
    this.dirty();
  }
  private break(item: Item) {
    if (this.held?.item === item) this.up(true);
    const old = item.object!,
      count = piecesFor(old.source),
      { x, y, vx, vy } = item.body;
    this.remove(item);
    const pieces: HabitatObject[] = Array.from(
      { length: count },
      (_, part) => ({
        id: `${old.source}-${part}`,
        kind: 'piece',
        source: old.source,
        part,
        hp: 0,
        x: Math.max(
          20,
          Math.min(
            980,
            ((x + ((part % 3) - 1) * 15 * this.scale) / this.width) * 1000,
          ),
        ),
        y: Math.max(
          20,
          Math.min(
            950,
            ((y - Math.floor(part / 3) * 12 * this.scale) / this.height) * 1000,
          ),
        ),
        angle: part % 2 ? 15 : -15,
      }),
    );
    this.state!.objects = this.state!.objects.filter(
      (o) => o.source !== old.source,
    ).concat(pieces);
    for (const p of pieces) {
      const fragment = this.addObject(p);
      fragment.body.vx = vx * 0.2 + (Math.random() - 0.5) * 100;
      fragment.body.vy = vy * 0.15 - 45 - Math.random() * 60;
      fragment.body.omega = (Math.random() - 0.5) * 3;
    }
    this.spark(x, y, '#e5d6a7', 18);
    this.publish();
    this.dirty();
  }
  private dirty() {
    this.saveAt = this.time + 1900;
  }
  capture(): HabitatState | null {
    if (!this.state) return null;
    const result = structuredClone(this.state);
    const pose = (item: Item) => ({
      x: Math.round(
        Math.max(0, Math.min(1000, (item.body.x / this.width) * 1000)),
      ),
      y: Math.round(
        Math.max(0, Math.min(1000, (item.body.y / this.height) * 1000)),
      ),
      angle: Math.round(
        (((((item.body.angle * 180) / Math.PI + 180) % 360) + 360) % 360) - 180,
      ),
    });
    result.members = result.members.map((m) => {
      const item = this.items.get(m.id);
      return item ? { ...item.member!, ...pose(item) } : m;
    });
    result.objects = result.objects.map((o) => {
      const item = this.items.get(o.id);
      return item ? { ...item.object!, ...pose(item) } : o;
    });
    const machine = this.items.get('machine');
    if (machine)
      result.machine = { hp: machine.health ?? 440, ...pose(machine) };
    return result;
  }
  private paint(item: Item) {
    this.paintBubble(item);
    if (!item.node) return;
    if (item.member?.kind === 'calculator') syncCalculatorWeapon(item.node, item.body, this.time, item.body.angle);
    const b = item.body,
      squish =
        item.type === 'companion' && this.held?.item !== item
          ? Math.max(0.9, Math.min(1.09, 1 - b.vy * 0.00022))
          : 1;
    item.node.style.transform = `translate3d(${b.x - item.w / 2}px,${b.y - item.h / 2}px,0) rotate(${(b.angle * 180) / Math.PI}deg) scale(${1 / squish},${squish})`;
  }
  private trick(item: Item) {
    const kind = item.member!.kind,
      b = item.body,
      s = this.scale;
    if (kind === 'sprout') return;
    b.wake();
    let duration = 2400;
    switch (kind) {
      case 'pudding':
        item.expression = 'content';
        b.vy = -65 * s;
        b.vx *= 0.4;
        break;
      case 'ember':
        item.expression = 'excited';
        b.vy = -155 * s;
        b.vx += (b.x > this.width / 2 ? -1 : 1) * 32 * s;
        break;
      case 'cloud':
        item.expression = 'yawning';
        duration = 2800;
        item.flyUntil = this.time + 2400;
        b.vx *= 0.35;
        break;
      case 'pebble':
        item.expression = 'determined';
        b.vx = (Math.random() < 0.5 ? -1 : 1) * 52 * s;
        break;
      case 'tide': {
        item.expression = 'wink';
        const brother = [...this.items.values()].find(
          (i) => i.member?.kind === 'pebble',
        );
        b.vx =
          Math.sign((brother?.body.x ?? this.width / 2) - b.x || 1) * 67 * s;
        break;
      }
      case 'moss':
        item.expression = 'content';
        duration = 3000;
        b.vy = -32 * s;
        b.vx *= 0.2;
        break;
      case 'plum':
        item.expression = 'shy';
        b.vy = -55 * s;
        b.vx *= 0.3;
        break;
      case 'comet':
        item.expression = 'twinkle';
        b.vy = -145 * s;
        break;
      case 'lantern':
        item.expression = 'glowing';
        duration = 2800;
        b.vy = -65 * s;
        b.vx *= 0.5;
        break;
    }
    item.emoteUntil = this.time + duration;
    item.nextHop = Math.max(item.nextHop, item.emoteUntil + 500);
    item.nextTrick = this.time + duration + 5200 + Math.random() * 4500;
    this.accent(item);
  }
  private accent(item: Item) {
    emitCompanionAccent(
      this.particles,
      item.member!.kind,
      { x: item.body.x, y: item.body.y, w: item.w, h: item.h },
      this.scale,
      this.reduced,
    );
  }
  private tick = (now: number) => {
    if (this.disposed) return;
    const elapsed = this.last ? Math.min(33, now - this.last) : 16;
    this.last = now;
    if (!document.hidden) {
      this.time += elapsed;
      const held = this.held;
      if (held && performance.now() - held.time > 55) {
        held.item.body.vx = held.item.body.vy = 0;
      }
      this.tether(elapsed);
      let updated = false;
      while (this.sequence[0] && this.sequence[0].due <= this.time)
        this.launch(this.sequence.shift()!.member);
      for (const item of this.items.values()) {
        const b = item.body;
        if (item.bubble && item.bubbleUntil < this.time) {
          item.bubble = undefined;
          updated = true;
        }
        if (item.type === 'companion' && this.held?.item !== item) {
          const kind = item.member!.kind;
          if (kind === 'calculator') {
            hoverCalculator(b, elapsed / 1000, this.world.gravity, this.time);
            const face = calculatorReaction(b).active(this.time) ? 'crying' : 'unimpressed';
            if (item.expression !== face) {
              item.expression = face;
              updated = true;
            }
            continue;
          }
          if (kind === 'cloud' && item.cloud) {
            const c = item.cloud;
            chooseCloudMotion(c, this.time, this.width, this.height);
            if (
              c.mode !== 'sleep' &&
              item.nextTrick < this.time &&
              item.emoteUntil < this.time &&
              item.thrownUntil < this.time
            ) {
              this.trick(item);
              updated = true;
            }
            const expression = c.mode === 'sleep' ? 'sleepy' : 'content';
            if (this.time > item.emoteUntil && item.expression !== expression) {
              item.expression = expression;
              updated = true;
            }
            if (c.mode !== 'land' && item.thrownUntil < this.time) {
              b.wake();
              if (c.mode === 'sleep') {
                b.vx *= Math.exp((-6 * elapsed) / 1000);
                b.vy *= Math.exp((-6 * elapsed) / 1000);
              } else {
                steerCloud(
                  b,
                  c,
                  this.time,
                  elapsed / 1000,
                  Math.max(0.45, this.scale),
                );
              }
              b.vy -= (this.world.gravity * elapsed) / 1000;
            } else if (c.mode === 'land' && item.nextHop < this.time) {
              if (b.y > this.height - item.h - 25) b.vy = -65 * this.scale;
              item.nextHop = this.time + 3000;
            }
            b.omega += ((-b.angle * 5 - b.omega * 2) * elapsed) / 1000;
            continue;
          }
          if (kind === 'comet' && item.thrownUntil < this.time) {
            if (item.nextTrick < this.time && item.emoteUntil < this.time) {
              this.trick(item);
              updated = true;
            }
            const expression = this.cometFlight.update(
              b,
              item.w,
              this.time,
              elapsed / 1000,
              {
                width: this.width,
                height: this.height,
                floor: this.height - 15,
              },
              this.particles,
              this.reduced,
            );
            b.vy -= (this.world.gravity * elapsed) / 1000;
            if (this.time > item.emoteUntil && item.expression !== expression) {
              item.expression = expression;
              updated = true;
            }
            continue;
          }
          if (kind === 'sprout' && (item.nextTint ?? 0) < this.time) {
            item.tone =
              ((item.tone ?? 0) +
                1 +
                Math.floor(Math.random() * (sproutTints.length - 1))) %
              sproutTints.length;
            item.nextTint = this.time + 6500 + Math.random() * 5500;
            updated = true;
          }
          if (kind === 'sprout' && this.time > item.thrownUntil) {
            const space = {
              width: this.width,
              height: this.height,
              floor: this.height - 15,
              gravity: this.world.gravity,
            };
            if (!item.excursion && this.time > item.nextHop) {
              item.excursion = chooseSproutExcursion(
                { x: b.x, y: b.y, w: item.w },
                this.time,
                space,
              );
              if (item.excursion) {
                item.nextHop = item.excursion.end + 1800 + Math.random() * 2200;
                item.flyUntil = item.hoverUntil = 0;
              }
            }
            if (item.excursion) {
              const motion = advanceSproutExcursion(
                item.excursion,
                b,
                this.time,
                elapsed / 1000,
                space,
              );
              if (motion) {
                if (motion.levitating)
                  b.vy -= (this.world.gravity * elapsed) / 1000;
                if (item.expression !== motion.expression) {
                  item.expression = motion.expression;
                  updated = true;
                }
                item.emoteUntil = item.excursion.end;
                if (!this.reduced)
                  emitSproutTrail(
                    this.particles,
                    {
                      x: b.x,
                      y: b.y,
                      vx: b.vx,
                      vy: b.vy,
                      w: item.w,
                      h: item.h,
                      dashing: item.excursion?.kind === 'dash',
                      expression: item.expression,
                    },
                    this.time,
                    elapsed,
                    motion.hovering,
                  );
                continue;
              }
              item.excursion = undefined;
              item.emoteUntil = this.time;
            }
          }
          if (item.emoteUntil < this.time && item.expression !== 'idle') {
            item.expression = 'idle';
            updated = true;
          }
          const grounded = b.y > this.height - item.h * 0.8 - 14 || b.sleeping;
          if (
            kind !== 'sprout' &&
            item.nextTrick < this.time &&
            item.emoteUntil < this.time &&
            item.thrownUntil < this.time &&
            (grounded || kind === 'cloud')
          ) {
            this.trick(item);
            updated = true;
          }
          if (item.nextHop < this.time) {
            item.nextHop =
              this.time +
              (kind === 'pudding' || kind === 'pebble'
                ? 4200
                : kind === 'moss'
                  ? 5600
                  : kind === 'plum'
                    ? 3500
                    : kind === 'ember'
                      ? 1700
                      : 2400) +
              Math.random() * 2000;
            if (grounded) {
              b.wake();
              b.vy =
                -(kind === 'ember'
                  ? 150
                  : kind === 'comet'
                    ? 145
                    : kind === 'moss'
                      ? 48
                      : kind === 'pudding'
                        ? 62
                        : 85) * this.scale;
              b.vx =
                (Math.random() - 0.5) *
                (kind === 'tide'
                  ? 105
                  : kind === 'moss'
                    ? 15
                    : kind === 'plum'
                      ? 32
                      : 55) *
                this.scale;
              if (kind === 'pebble' || kind === 'tide') {
                b.vy = Math.min(0, b.vy + 85 * this.scale);
                const sibling = [...this.items.values()].find(
                  (i) =>
                    i.member?.kind === (kind === 'pebble' ? 'tide' : 'pebble'),
                );
                if (sibling)
                  b.vx +=
                    Math.sign(sibling.body.x - b.x) *
                    (kind === 'pebble' ? 12 : 24) *
                    this.scale;
              }
              if (kind === 'lantern') {
                item.expression = 'happy';
                item.emoteUntil = this.time + 1000;
                this.spark(b.x, b.y, '#ffdf8d', 4);
                updated = true;
              }
            }
            if (kind === 'sprout') {
              const choice = Math.random();
              item.flyUntil = 0;
              item.hoverUntil = 0;
              item.targetX = this.width * (0.18 + Math.random() * 0.63);
              item.targetY = this.height * (0.23 + Math.random() * 0.35);
              if (choice < 0.42) {
                if (grounded) {
                  b.vy = -(95 + Math.random() * 65) * this.scale;
                  b.vx = (Math.random() - 0.5) * 110 * this.scale;
                }
                item.expression = 'idle';
                item.emoteUntil = this.time + 500;
                item.nextHop = this.time + 2500 + Math.random() * 2700;
              } else if (choice < 0.73) {
                item.hoverUntil = this.time + 2700 + Math.random() * 2500;
                item.expression = 'looking';
                item.emoteUntil = item.hoverUntil;
                item.nextHop = item.hoverUntil + 1000 + Math.random() * 1500;
              } else {
                item.flyUntil = this.time + 1700 + Math.random() * 1900;
                item.expression = 'flying';
                item.emoteUntil = item.flyUntil;
                item.nextHop = item.flyUntil + 1300 + Math.random() * 1800;
              }
              updated = true;
            } else if (kind === 'cloud' && Math.random() < 0.4) {
              item.flyUntil = this.time + 900;
              item.expression = 'flying';
              item.emoteUntil = item.flyUntil;
              updated = true;
            }
          }
          if (item.flyUntil > this.time || (item.hoverUntil ?? 0) > this.time) {
            b.wake();
            const hovering = (item.hoverUntil ?? 0) > this.time;
            const targetY =
              kind === 'sprout'
                ? (item.targetY ?? this.height * 0.4) +
                  Math.sin(this.time * (hovering ? 0.0015 : 0.002)) *
                    (hovering ? 6 : 18)
                : this.height * 0.46 +
                  Math.sin(this.time * 0.002) * this.height * 0.12;
            b.vy +=
              (targetY - b.y) * 0.035 -
              b.vy * 0.025 -
              this.world.gravity * (elapsed / 1000);
            if (kind === 'sprout')
              b.vx +=
                ((item.targetX ?? this.width * 0.5) +
                  Math.sin(this.time * 0.0012) * (hovering ? 10 : 30) -
                  b.x) *
                  0.018 -
                b.vx * 0.035;
            else b.vx += Math.sin(this.time * 0.0014) * 0.7;
            if (kind === 'sprout' && !this.reduced)
              emitSproutTrail(
                this.particles,
                {
                  x: b.x,
                  y: b.y,
                  vx: b.vx,
                  vy: b.vy,
                  w: item.w,
                  h: item.h,
                  expression: item.expression,
                },
                this.time,
                elapsed,
                hovering,
              );
          }
          if (isRollingCompanion(kind)) driveCompanionRoll(b, elapsed / 1000);
          else b.omega += ((-b.angle * 5 - b.omega * 2) * elapsed) / 1000;
        }
      }
      this.world.step(elapsed / 2000);
      this.world.step(elapsed / 2000);
      for (const item of this.items.values())
        if (item.type === 'capsule' && this.time - item.born > 1450)
          this.pendingBursts.add(item);
      for (const item of this.pendingBursts) this.burst(item);
      this.pendingBursts.clear();
      for (const item of this.pendingBreaks) this.break(item);
      this.pendingBreaks.clear();
      for (const item of this.pendingDeaths) {
        this.state!.members = this.state!.members.map((m) =>
          m.id === item.id ? { ...item.member!, hp: 0 } : m,
        );
        this.spark(item.body.x, item.body.y, item.color, 42);
        this.remove(item);
        this.publish();
        this.dirty();
      }
      this.pendingDeaths.clear();
      if (this.pendingMachineExplosion) {
        this.pendingMachineExplosion = false;
        this.explodeMachine();
      }
      for (const item of this.items.values()) this.paint(item);
      this.paintRope();
      this.paintBowl(elapsed);
      if (updated) this.publish();
      this.paintParticles(elapsed);
      if (this.saveAt && this.time > this.saveAt && !this.held) {
        this.saveAt = 0;
        this.changed();
      }
    }
    this.frame = requestAnimationFrame(this.tick);
  };
  private paintParticles(dt: number) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const ratio = this.canvas.width / this.width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    for (const item of this.items.values()) {
      if (
        item.type !== 'companion' ||
        !item.member ||
        item.expression === 'sleepy'
      )
        continue;
      this.flourishes.update(
        this.particles,
        item.body,
        item.member.kind,
        {
          x: item.body.x,
          y: item.body.y,
          w: item.w,
          h: item.h,
          flying: item.cloud?.mode === 'float',
          expression: item.expression,
          vx: item.body.vx,
          vy: item.body.vy,
        },
        this.time,
        this.reduced,
      );
    }
    this.particles = paintCompanionParticles(ctx, this.particles, dt);
    if (!this.reduced)
      for (const item of this.items.values()) {
        if (item.type !== 'companion' || item.member?.kind !== 'sprout')
          continue;
        item.orbit ??= { next: 0, until: 0 };
        if (item.excursion)
          paintSproutDash(
            ctx,
            {
              x: item.body.x,
              y: item.body.y,
              w: item.w,
              h: item.h,
              expression: item.expression,
            },
            item.excursion,
            this.time,
            this.reduced,
          );
        paintSproutOrbit(
          ctx,
          {
            x: item.body.x,
            y: item.body.y,
            w: item.w,
            h: item.h,
            expression: item.expression,
          },
          this.time,
          item.orbit,
        );
      }
  }
  private paintBowl(dt: number) {
    const machine = this.items.get('machine'),
      nodes =
        machine?.node?.querySelectorAll<SVGGElement>('.habitat-bowl-ball'),
      held = this.held;
    if (!nodes) return;
    const balls = this.bowl.slice(0, nodes.length),
      step = dt / 1000,
      shake = this.running;
    for (const b of balls) {
      b.vx +=
        (shake ? (Math.random() - 0.5) * 30 : 0) -
        (held && held.item === machine ? held.vx * 0.002 : 0);
      b.vy += 35 * step;
      b.vx *= 0.985;
      b.x += b.vx * step;
      b.y += b.vy * step;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < balls.length; i++)
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i]!,
            b = balls[j]!,
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 0.001;
          if (d < 28) {
            const nx = dx / d,
              ny = dy / d,
              push = (28 - d) * 0.5;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
            const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (speed < 0) {
              a.vx += speed * nx * 0.6;
              a.vy += speed * ny * 0.6;
              b.vx -= speed * nx * 0.6;
              b.vy -= speed * ny * 0.6;
            }
          }
        }
      for (const b of balls) {
        if (b.x < 29) {
          b.x = 29;
          b.vx = Math.abs(b.vx) * 0.55;
        }
        if (b.x > 91) {
          b.x = 91;
          b.vx = -Math.abs(b.vx) * 0.55;
        }
        if (b.y < 26) {
          b.y = 26;
          b.vy = Math.abs(b.vy) * 0.4;
        }
        if (b.y > 69) {
          b.y = 69;
          b.vy = -Math.abs(b.vy) * 0.3;
        }
      }
    }
    balls.forEach((b, i) =>
      nodes[i]?.setAttribute('transform', `translate(${b.x} ${b.y})`),
    );
  }
  private tether(dt: number) {
    const machine = this.items.get('machine');
    if (!machine) return;
    const b = machine.body,
      ax = this.width * 0.24,
      ay = 3,
      px = b.x + Math.sin(b.angle) * machine.h * 0.475,
      py = b.y - Math.cos(b.angle) * machine.h * 0.475,
      dx = px - ax,
      dy = py - ay,
      d = Math.hypot(dx, dy) || 1,
      rest = 18 * this.scale,
      stretch = Math.max(0, d - rest),
      nx = dx / d,
      ny = dy / d;
    if (this.held?.item !== machine && stretch) {
      b.wake();
      const along = b.vx * nx + b.vy * ny,
        f = stretch * 83 + along * 11;
      b.vx -= (f * nx * dt) / 1000;
      b.vy -= (f * ny * dt) / 1000;
      b.omega += ((-b.angle * 5 - b.omega * 2 - dx * 0.002) * dt) / 1000;
    }
  }
  private paintRope() {
    const machine = this.items.get('machine'),
      paths =
        this.host.querySelectorAll?.<SVGPathElement>('.habitat-rope path'),
      knot = this.host.querySelector?.<SVGCircleElement>('.habitat-rope-knot');
    if (!machine) {
      paths?.forEach((p) => p.setAttribute('d', ''));
      knot?.setAttribute('visibility', 'hidden');
      return;
    }
    // The eyelet is at (60, 4) in the machine's 120 × 160 viewBox.
    // Paint after the physics step so the cord never trails a moving machine.
    const b = machine.body,
      ax = this.width * 0.24,
      ay = 3,
      px = b.x + Math.sin(b.angle) * machine.h * 0.475,
      py = b.y - Math.cos(b.angle) * machine.h * 0.475,
      bend = Math.max(1, 18 * this.scale - Math.hypot(px - ax, py - ay)) * 0.18;
    paths?.forEach((p) =>
      p.setAttribute(
        'd',
        `M${ax} ${ay} Q${(ax + px) / 2 + bend} ${(ay + py) / 2 + 4} ${px} ${py}`,
      ),
    );
    knot?.setAttribute('cx', String(px));
    knot?.setAttribute('cy', String(py));
    knot?.setAttribute('visibility', 'visible');
  }
  down(id: string, x: number, y: number) {
    const item = this.items.get(id);
    if (!item || item.type === 'capsule') return;
    if (item.cloud) wakeCloud(item.cloud, this.time);
    item.body.wake();
    this.held = {
      item,
      dx: x - item.body.x,
      dy: y - item.body.y,
      x,
      y,
      time: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    };
    item.body.invMass = 0;
    item.body.invInertia = 0;
    item.body.static = true;
    if (item.type === 'companion') {
      this.selected(id);
      this.speak(item, 'grab');
      item.excursion = undefined;
      item.expression = 'surprised';
      item.emoteUntil = Infinity;
      item.flyUntil = item.hoverUntil = 0;
      this.publish();
    }
    item.node?.classList.add('is-held');
  }
  move(x: number, y: number) {
    const g = this.held;
    if (!g) return;
    const now = performance.now(),
      dt = Math.max(8, now - g.time);
    if (Math.hypot(x - g.x, y - g.y) > 2) g.moved = true;
    g.vx = g.vx * 0.25 + ((x - g.x) / dt) * 1000 * 0.75;
    g.vy = g.vy * 0.25 + ((y - g.y) / dt) * 1000 * 0.75;
    g.x = x;
    g.y = y;
    g.time = now;
    const b = g.item.body;
    const fromX = b.x,
      fromY = b.y;
    const rawX = x - g.dx,
      rawY = y - g.dy,
      left = g.item.w * 0.48,
      right = this.width - g.item.w * 0.48,
      top = g.item.h * 0.48,
      bottom = this.height - 15 - g.item.h * 0.48;
    b.x = Math.max(left, Math.min(right, rawX));
    b.y = Math.max(top, Math.min(bottom, rawY));
    b.vx = Math.max(-1100, Math.min(1100, g.vx));
    b.vy = Math.max(-1100, Math.min(1100, g.vy));
    b.omega = 0;
    if (Math.hypot(b.vx, b.vy) > 260 * this.scale)
      g.item.thrownUntil = this.time + 1800;
    const contact =
      rawX <= left
        ? 'left'
        : rawX >= right
          ? 'right'
          : rawY <= top
            ? 'top'
            : rawY >= bottom
              ? 'bottom'
              : undefined;
    const speed =
      contact === 'left'
        ? Math.max(0, -b.vx)
        : contact === 'right'
          ? Math.max(0, b.vx)
          : contact === 'top'
            ? Math.max(0, -b.vy)
            : contact === 'bottom'
              ? Math.max(0, b.vy)
              : 0;
    if (contact && contact !== g.contact && speed > 260 * this.scale)
      this.damage(g.item, speed, {
        x: contact === 'left' ? 1 : contact === 'right' ? this.width - 1 : b.x,
        y:
          contact === 'top' ? 1 : contact === 'bottom' ? this.height - 15 : b.y,
      });
    g.contact = contact;
    const distance = Math.hypot(b.x - fromX, b.y - fromY),
      force = Math.hypot(b.vx, b.vy);
    if (distance > 1 && force > 260 * this.scale) {
      for (const other of this.items.values()) {
        if (other === g.item || other.type === 'capsule') continue;
        const ox = other.body.x,
          oy = other.body.y,
          t = Math.max(
            0,
            Math.min(
              1,
              ((ox - fromX) * (b.x - fromX) + (oy - fromY) * (b.y - fromY)) /
                (distance * distance),
            ),
          ),
          px = fromX + (b.x - fromX) * t,
          py = fromY + (b.y - fromY) * t;
        if (
          Math.hypot(
            (ox - px) / ((g.item.w + other.w) * 0.38),
            (oy - py) / ((g.item.h + other.h) * 0.38),
          ) < 1
        ) {
          this.damage(g.item, force, { x: px, y: py });
          this.damage(other, force, { x: px, y: py });
          other.body.wake();
          other.body.vx +=
            ((b.x - fromX) / distance) * Math.min(350, force * 0.35);
          other.body.vy +=
            ((b.y - fromY) / distance) * Math.min(350, force * 0.35);
          other.thrownUntil = this.time + 700;
        }
      }
    }
    b.sync();
    this.paint(g.item);
    if (g.item.type === 'machine') this.paintRope();
  }
  up(cancel = false) {
    const g = this.held;
    if (!g) return;
    const item = g.item,
      b = item.body;
    b.static = false;
    b.invMass = item.mass;
    b.invInertia = item.inertia;
    item.node?.classList.remove('is-held');
    b.wake();
    if (g.moved && !cancel) {
      const fresh = performance.now() - g.time < 120;
      b.vx = fresh ? Math.max(-1000, Math.min(1000, g.vx)) : 0;
      b.vy = fresh ? Math.max(-1000, Math.min(1000, g.vy)) : 0;
      item.thrownUntil = this.time + 2500;
    } else if (!cancel && item.type === 'companion') {
      b.vy = -105 * this.scale;
      b.vx = (Math.random() - 0.5) * 45;
      if (item.member!.kind === 'sprout')
        this.spark(b.x, b.y - item.h * 0.3, item.color, 7);
    }
    if (item.type === 'companion') {
      item.expression = cancel ? 'idle' : g.moved ? 'dizzy' : 'happy';
      item.emoteUntil = this.time + (cancel ? 0 : 1600);
      if (!cancel && !g.moved && item.member!.kind === 'sprout') {
        item.tone = ((item.tone ?? 0) + 1) % sproutTints.length;
        item.nextTint = this.time + 8000;
      } else if (!cancel && !g.moved) this.trick(item);
      this.publish();
    }
    this.held = null;
    this.dirty();
  }
  nudge(id: string, key: string) {
    const item = this.items.get(id);
    if (item?.cloud) wakeCloud(item.cloud, this.time);
    if (!item) return;
    const vectors: Record<string, [number, number]> = {
      ArrowLeft: [-70, 0],
      ArrowRight: [70, 0],
      ArrowUp: [0, -130],
      ArrowDown: [0, 60],
      ' ': [0, -110],
      Enter: [0, -110],
    };
    const v = vectors[key];
    if (!v) return;
    item.body.wake();
    item.body.vx += v[0];
    item.body.vy += v[1];
    if (item.type === 'companion') {
      this.selected(id);
      item.expression = 'happy';
      item.emoteUntil = this.time + 1400;
      if (key === ' ' || key === 'Enter') this.trick(item);
      this.publish();
    }
    this.dirty();
  }
  private start() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }
  get running() {
    return (
      this.sequence.length > 0 ||
      [...this.items.values()].some((i) => i.type === 'capsule')
    );
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.up(true);
    this.world.clear();
    this.bubbles.clear();
  }
}
