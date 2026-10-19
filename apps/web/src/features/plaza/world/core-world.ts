import { hoverCalculator } from '../../companions/calculator-behavior';
import { calculatorReaction } from '../../companions/calculator-reaction';
import { syncCalculatorWeapon } from '../../companions/calculator-weapon';
import { arePageCompanionsBlocked } from '../../companions/page-companions/preferences';
import { Physics, type Body } from '../../game/core/physics.js';
import { BurrowDirector } from './burrow-director';
import { SkyDirector } from './sky-director';
import { PondDirector, type PondSnapshot } from './pond-director';
import { pondDockLayout } from './pond-layout';
import { CometFlight } from '../../companions/comet-behavior';
import { coreScenes } from './scenes';
import {
  driveCompanionRoll,
  isRollingCompanion,
} from '../../companions/companion-locomotion.js';
import {
  companionCatalog,
  companionSize,
  sproutTints,
  type CompanionKind,
} from '@snh/contracts/companions';
import {
  chooseCloudMotion,
  cloudMotion,
  wakeCloud,
  steerCloud,
  type CloudMotion,
} from '../../companions/cloud-behavior';
import type { CompanionExpression } from '../../companions/CompanionArt';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
  type SproutExcursion,
} from '../../companions/sprout-behavior';
import {
  sceneActors,
  sceneProps,
  groundDepth,
  type CoreScene,
  type Material,
  type PropKind,
} from './scenes';
import type { Locale } from '@snh/contracts';
import {
  bindSpeechBubble,
  paintSpeechBubble,
  type BubbleBinding,
} from '../../companions/dialogue-layout';
import {
  CompanionChatter,
  companionCanSpeak,
  type CompanionTrigger,
} from '../../companions/companion-dialogue';
import {
  sceneIdleDialogue,
  sceneInteractionDialogue,
  type DialogueCondition,
  type IdleDialogue,
  type WorldLine,
} from './scene-dialogue';
import {
  emitCompanionAccent,
  emitCompanionBurst,
  emitObjectImpact,
  emitBalloonPop,
  emitSunExplosion,
  emitSproutSplash,
  emitSproutTrail,
  paintCompanionParticles,
  paintSproutOrbit,
  paintSproutDash,
  paintCompanionArrival,
  paintCompanionLink,
  paintSproutControl,
  type CompanionParticle,
  type SproutOrbitState,
  CompanionFlourishes,
} from '../../companions/companion-effects';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dialogue: Record<Locale, string[]> = {
  zh: [
    '放这儿？',
    '好了。',
    '放这儿？',
    '再往上一点。',
    '你拿着也行。',
    '咦？',
    '慢一点。',
    '这边有风。',
    '再歇会儿。',
    '这个给你。',
    '要一起吗？',
    '好呀。',
    '我的杯子……',
    '也拉我上去！',
    '这个！',
    '谢谢你！',
  ],
  en: [
    'Here?',
    'There.',
    'Here?',
    'A little higher.',
    'You can hold it.',
    'Oh?',
    'Easy.',
    'A breeze!',
    'One more minute.',
    'For you.',
    'Want to join?',
    'Yes, please.',
    'My cup…',
    'Pull me up too!',
    'This one!',
    'Thank you!',
  ],
  ja: [
    'ここ？',
    'よし。',
    'ここ？',
    'もう少し上。',
    '持ってていいよ。',
    'あれ？',
    'ゆっくりね。',
    '風だ。',
    'もう少し休む。',
    'はい、どうぞ。',
    '一緒に食べる？',
    'うん！',
    'コップが……',
    'ぼくも引っ張って！',
    'これ！',
    'ありがとう！',
  ],
  ko: [
    '여기?',
    '됐다.',
    '여기?',
    '조금 위에.',
    '들고 있어도 돼.',
    '어?',
    '천천히.',
    '바람 분다.',
    '좀 더 쉬자.',
    '이거 줄게.',
    '같이 먹을래?',
    '좋아!',
    '내 컵……',
    '나도 올려 줘!',
    '이거!',
    '고마워!',
  ],
};
export type CoreEntity = {
  id: string;
  prop?: PropKind;
  actor?: CompanionKind;
  w: number;
  h: number;
  color: string;
  material: Material;
  hp: number;
  expression: CompanionExpression;
  tone: number;
  variant?: number;
  fragment?: {
    source: string;
    part: number;
    cols: number;
    rows: number;
    prop: PropKind;
  };
  bubble?: string;
  detached?: boolean;
  flying?: boolean;
};
type Item = CoreEntity & {
  away?: boolean;
  scripted?: boolean;
  joint?: {
    kind: 'hatch' | 'pendant';
    x: number;
    y: number;
    length: number;
    detached?: boolean;
    pull?: number;
    brokenAt?: number;
  };
  body: Body;
  node: HTMLElement | null;
  shadow: HTMLElement | null;
  mass: number;
  inertia: number;
  fixed: boolean;
  floats: boolean;
  homeX: number;
  homeY: number;
  next: number;
  until: number;
  mode: 'hop' | 'fly' | 'hover';
  hitUntil: number;
  lastHit: number;
  thrownUntil: number;
  bubbleUntil: number;
  displaced?: boolean;
  placedAt?: number;
  restingAt?: number;
  cloud?: CloudMotion;
  airborne?: boolean;
  nextEffect?: number;
  support?: { id: string; dx: number; dy: number };
  orbit?: SproutOrbitState;
  arrival?: { from: number; until: number };
  excursion?: SproutExcursion;
  toss?: { from: number; until: number; x: number; y: number; angle: number };
  levitation?: {
    from: number;
    until: number;
    x: number;
    y: number;
    angle: number;
  };
};
export type CoreItem = Item;
export type CoreSnapshot = {
  scene: CoreScene;
  pond?: PondSnapshot;
  height: number;
  time: number;
  activity: 'playing' | 'done' | 'interrupted';
  lines: number;
  cues: number[];
  rotor: number;
  rotorSpeed: number;
  reply?: { actor: CompanionKind; line: WorldLine; at: number };
  items: (Omit<Item, 'body' | 'node' | 'shadow'> & {
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    omega: number;
  })[];
};
export type CoreMemory = {
  generation: number;
  snapshot?: CoreSnapshot;
  selectedScene?: CoreScene;
};
type Grip = {
  item: Item;
  rotor: boolean;
  dx: number;
  dy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  at: number;
  moved: boolean;
  contact: string;
  angularOffset: number;
  radius: number;
};

/** A local scene round. No account state, network, or habitat persistence. */
export class CoreWorld {
  readonly world = new Physics.World(1000, 600);
  readonly items = new Map<string, Item>();
  scene: CoreScene;
  height = 600;
  time = 0;
  activity: CoreSnapshot['activity'] = 'playing';
  lines = 0;
  rotor = 0.25;
  rotorSpeed = 0.36;
  paused = false;
  private scale = 1;
  private observer: ResizeObserver;
  private frame = 0;
  private disposed = false;
  private last = 0;
  private grip: Grip | null = null;
  private bodies = new Map<Body, Item>();
  private particles: CompanionParticle[] = [];
  private companionParticles: CompanionParticle[] = [];
  private cometFlight = new CometFlight();
  private flourishes = new CompanionFlourishes();
  private breaks = new Set<Item>();
  private cues = new Set<number>();
  private dirty = false;
  private serial = 0;
  private speechAt = 26000;
  private interactionSpeechAt = 0;
  private lastIdle = -1;
  private reply?: CoreSnapshot['reply'];
  private chatter = new CompanionChatter();
  private context: CanvasRenderingContext2D | null;
  private rotorNode: HTMLElement | null = null;
  private bubbles = new Map<string, BubbleBinding>();
  private ripple = 0;
  private dt = 1 / 120;
  private burrow?: BurrowDirector;
  private sky?: SkyDirector;
  private pond?: PondDirector;
  constructor(
    private host: HTMLElement,
    private canvas: HTMLCanvasElement,
    private emit: (
      items: CoreEntity[],
      height: number,
      scene: CoreScene,
    ) => void,
    private locale: Locale,
    private reduced = false,
    snapshot?: CoreSnapshot,
    scene?: CoreScene,
    private random: () => number = Math.random,
  ) {
    this.scene =
      snapshot?.scene ??
      scene ??
      coreScenes[Math.floor(random() * coreScenes.length)]!;
    this.context = canvas.getContext('2d');
    this.world.gravity = 750;
    this.resize(false);
    if (this.scene === 'burrow')
      this.burrow = new BurrowDirector(this.createSceneHost());
    if (this.scene === 'sky')
      this.sky = new SkyDirector(this.createSceneHost());
    if (this.scene === 'pond')
      this.pond = new PondDirector(this.createSceneHost());
    if (snapshot) this.restore(snapshot);
    else this.populate();
    if (snapshot) this.burrow?.rebuildTerrain();
    if (snapshot) this.sky?.restore();
    if (snapshot) this.pond?.restore(snapshot.pond);
    this.world.onImpact = (a, b, speed, point) => {
      const ia = this.bodies.get(a),
        ib = this.bodies.get(b);
      this.burrow?.impact(ia, ib, speed, point);
      for (const item of [ia, ib]) {
        if (item?.cloud && speed > 45) this.wake(item);
      }
      if (speed < 270 || ![ia, ib].some((i) => i && i.thrownUntil > this.time))
        return;
      for (const item of [ia, ib]) if (item) this.damage(item, speed);
    };
    this.observer = new ResizeObserver(() => this.resize(true));
    this.observer.observe(host);
    this.publish();
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  private get size() {
    return clamp(this.height / 580, 0.78, 1.12) * 0.65;
  }
  private createSceneHost() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const owner = this;
    return {
      get height() {
        return owner.height;
      },
      get time() {
        return owner.time;
      },
      get dt() {
        return owner.dt;
      },
      get locale() {
        return owner.locale;
      },
      get activity() {
        return owner.activity;
      },
      get particles() {
        return owner.particles;
      },
      get reduced() {
        return owner.reduced;
      },
      world: this.world,
      items: this.items,
      cues: this.cues,
      random: this.random,
      add: (...args: Parameters<CoreWorld['add']>) => this.add(...args),
      guide: (id: string, x: number, y?: number) => this.guide(id, x, y),
      showImpact: (
        item: Item,
        point: { x: number; y: number },
        speed: number,
      ) => {
        item.hitUntil = this.time + 260;
        emitObjectImpact(
          this.particles,
          { ...point, w: item.w, h: item.h },
          clamp(speed / 230, 0.7, 1.45),
          this.reduced,
          this.random,
        );
      },
      unlock: (item: Item) => this.unlock(item),
      expression: (item: Item, face: CompanionExpression) =>
        this.setExpression(item, face),
      say: (...args: Parameters<CoreWorld['speakText']>) =>
        this.speakText(...args),
      finish: (final?: Partial<Record<CompanionKind, CompanionExpression>>) =>
        this.finishActivity(final),
      held: (item: Item) => this.grip?.item === item,
      destroy: (item: Item) => this.fracture(item),
      remove: (item: Item) => {
        this.items.delete(item.id);
        this.bodies.delete(item.body);
        this.world.remove(item.body);
        this.dirty = true;
      },
      cancel: () => {
        this.activity = 'interrupted';
        this.speechAt = this.time + 24000;
      },
      changed: () => {
        this.dirty = true;
      },
    };
  }
  private get floor() {
    return this.height - groundDepth;
  }
  private resize(preserve: boolean) {
    const oldHeight = this.height;
    this.scale = Math.max(1, this.host.clientWidth) / 1000;
    this.height = Math.max(240, this.host.clientHeight / this.scale);
    this.world.resize(1000, this.height);
    this.world.bounds[0]!.y = this.floor + 50;
    this.world.bounds[0]!.sync();
    this.world.ceiling = 0;
    this.world.bounds[3]!.y = -50;
    this.world.bounds[3]!.sync();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.host.clientWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(this.host.clientHeight * dpr));
    this.context?.setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0);
    this.host.style.setProperty('--core-scale', String(this.scale));
    this.host.style.setProperty('--core-height', `${this.height}px`);
    if (preserve && Math.abs(oldHeight - this.height) > 0.5) {
      this.up(true);
      const ratio = this.height / oldHeight;
      for (const item of this.items.values()) {
        const b = item.body;
        b.y = clamp(b.y * ratio, item.h * 0.5, this.floor - item.h * 0.5);
        item.homeY *= ratio;
        if (item.prop === 'castle' && item.fixed && !item.displaced)
          item.homeY = b.y;
        if (item.cloud) item.cloud.y *= ratio;
        b.sync();
        b.wake();
      }
      this.publish();
    }
    this.burrow?.rebuildTerrain();
    this.pond?.rebuildTerrain();
  }
  private add(
    entity: CoreEntity,
    x: number,
    y: number,
    fixed = false,
    floats = false,
  ) {
    const options = {
      static: fixed,
      bounce: entity.prop === 'ball' ? 0.68 : 0.23,
      friction: 0.65,
      density: entity.actor
        ? 0.7
        : entity.prop === 'mill'
          ? 3.8
          : entity.prop === 'house'
            ? 2.6
            : entity.material === 'stone'
              ? 2.3
              : entity.material === 'wood'
                ? 1.4
                : 1.1,
    };
    const shape = (anchored: boolean) => {
      const settings = { ...options, static: anchored };
      if (entity.prop === 'pond-dock') {
        const w = entity.w,
          h = entity.h,
          { posts } = pondDockLayout(this.height);
        const rect = (cx: number, cy: number, bw: number, bh: number) => [
          { x: cx - bw / 2, y: cy - bh / 2 },
          { x: cx + bw / 2, y: cy - bh / 2 },
          { x: cx + bw / 2, y: cy + bh / 2 },
          { x: cx - bw / 2, y: cy + bh / 2 },
        ];
        return Physics.Body.compound(
          x,
          y,
          [
            rect(0, (36 / 140 - 0.5) * h, w * 0.94, (22 / 140) * h),
            ...posts.map(({ x, bottom }) =>
              rect(
                (x / 240 - 0.5) * w,
                ((40 + bottom) / 280 - 0.5) * h,
                (14 / 240) * w,
                ((bottom - 40) / 140) * h,
              ),
            ),
          ],
          settings,
        );
      }
      if (entity.prop === 'shelf') {
        const rect = (cx: number, cy: number, w: number, h: number) => [
          { x: cx - w / 2, y: cy - h / 2 },
          { x: cx + w / 2, y: cy - h / 2 },
          { x: cx + w / 2, y: cy + h / 2 },
          { x: cx - w / 2, y: cy + h / 2 },
        ];
        return Physics.Body.compound(
          x,
          y,
          [
            rect(-entity.w * 0.36, 0, entity.w * 0.07, entity.h * 0.92),
            rect(entity.w * 0.36, 0, entity.w * 0.07, entity.h * 0.92),
            ...[55, 117, 180].map((row) =>
              rect(
                0,
                (row / 200 - 0.5) * entity.h,
                entity.w * 0.84,
                entity.h * 0.065,
              ),
            ),
          ],
          settings,
        );
      }
      if (entity.prop === 'tree') {
        const w = entity.w,
          h = entity.h;
        // The trunk and branches are solid; soft foliage is not an invisible wall.
        return Physics.Body.compound(
          x,
          y,
          [
            [
              { x: -w * 0.075, y: 0 },
              { x: w * 0.075, y: 0 },
              { x: w * 0.11, y: h * 0.48 },
              { x: -w * 0.11, y: h * 0.48 },
            ],
            [
              { x: -w * 0.05, y: h * 0.23 },
              { x: -w * 0.28, y: h * 0.04 },
              { x: -w * 0.23, y: 0 },
              { x: w * 0.03, y: h * 0.16 },
            ],
            [
              { x: w * 0.03, y: h * 0.27 },
              { x: w * 0.28, y: h * 0.06 },
              { x: w * 0.23, y: h * 0.02 },
              { x: -w * 0.03, y: h * 0.2 },
            ],
          ],
          { ...settings, density: settings.density * 3 },
        );
      }
      if (entity.prop === 'pendant')
        return Physics.Body.compound(
          x,
          y,
          [
            [
              { x: -2, y: -entity.h * 0.38 },
              { x: 2, y: -entity.h * 0.38 },
              { x: 2, y: 0 },
              { x: -2, y: 0 },
            ],
            [
              { x: -entity.w * 0.22, y: -entity.h * 0.23 },
              { x: entity.w * 0.22, y: -entity.h * 0.23 },
              { x: entity.w * 0.43, y: entity.h * 0.23 },
              { x: -entity.w * 0.43, y: entity.h * 0.23 },
            ],
          ],
          settings,
        );
      if (entity.prop === 'castle') {
        // The flagpoles and the empty sky above the low wings are decorative.
        const parts = [
          [
            [0.075, 0.4],
            [0.31, 0.4],
            [0.275, 0.965],
            [0.04, 0.965],
          ],
          [
            [0.31, 0.07],
            [0.64, 0.07],
            [0.685, 0.965],
            [0.265, 0.965],
          ],
          [
            [0.64, 0.4],
            [0.935, 0.4],
            [0.965, 0.965],
            [0.675, 0.965],
          ],
        ].map((polygon) =>
          polygon.map(([px, py]) => ({
            x: (px! - 0.5) * entity.w,
            y: (py! - 0.5) * entity.h,
          })),
        );
        return Physics.Body.compound(x, y, parts, settings);
      }
      return entity.actor ||
        entity.prop === 'ball' ||
        entity.prop === 'sky-balloon' ||
        entity.prop === 'sun' ||
        entity.prop === 'cloud'
        ? Physics.Body.circle(
            x,
            y,
            Math.min(entity.w, entity.h) * 0.38,
            settings,
          )
        : Physics.Body.rectangle(
            x,
            y,
            entity.w * 0.84,
            entity.h * 0.92,
            settings,
          );
    };
    const body = shape(fixed);
    // The engine's inverse values are zero for anchored scenery. Keep the dynamic values separately.
    const dynamic = fixed ? shape(false) : body;
    const item: Item = {
      ...entity,
      body,
      node: null,
      shadow: null,
      mass: fixed ? dynamic.invMass : body.invMass,
      inertia: fixed ? dynamic.invInertia : body.invInertia,
      fixed,
      floats,
      homeX: x,
      homeY: y,
      next: this.time + 2000 + this.random() * 4000,
      until: 0,
      mode: 'hop',
      hitUntil: 0,
      lastHit: -10000,
      thrownUntil: 0,
      bubbleUntil: 0,
    };
    this.items.set(item.id, item);
    this.bodies.set(body, item);
    this.world.add(body);
    return item;
  }
  private populate() {
    if (this.pond) {
      this.pond.populate();
      return;
    }
    if (this.sky) {
      this.sky.populate();
      return;
    }
    if (this.burrow) {
      this.burrow.populate();
      return;
    }
    const s = this.size;
    for (const p of sceneProps[this.scene]) {
      const h = p.h * s * (p.scale ?? 1),
        w = p.w * s * (p.scale ?? 1);
      this.add(
        {
          id: p.id,
          variant: p.variant,
          prop: p.kind,
          w,
          h,
          color: p.color,
          material: p.material,
          hp: p.hp,
          expression: 'idle',
          tone: 0,
        },
        p.x * 1000,
        Math.max(
          p.floats ? h * 0.5 + 16 : -Infinity,
          this.floor - h * 0.46 - (p.altitude ?? 0) * this.floor,
        ),
        !p.floats,
        !!p.floats,
      );
    }
    for (const actor of sceneActors[this.scene]) {
      const { kind } = actor,
        // Authored dimensions are final scene units; only defaults use species scaling.
        h = (actor.h ?? companionSize(kind, kind === 'sprout' ? 113 : 108)) * s;
      const item = this.add(
        {
          id: `actor-${kind}`,
          actor: kind,
          w: (actor.w ?? h / s) * s,
          h,
          color: companionCatalog[kind].color,
          material: kind === 'cloud' ? 'cloud' : 'cloth',
          hp: companionCatalog[kind].hp,
          expression: actor.asleep ? 'sleepy' : 'idle',
          tone: 0,
        },
        actor.x * 1000,
        actor.sky !== undefined
          ? this.height * actor.sky
          : this.floor - h * 0.38,
        false,
        kind === 'cloud',
      );
      if (kind === 'cloud')
        item.cloud = cloudMotion(item.body.x, item.body.y, !!actor.asleep);
    }
    if (this.scene === 'meadow') {
      const sprout = this.items.get('actor-sprout')!,
        table = this.items.get('table')!;
      sprout.body.x = table.body.x;
      sprout.body.y = this.floor - (240 + 100 * 0.92) * s;
      sprout.homeX = sprout.body.x;
      sprout.homeY = sprout.body.y;
      sprout.arrival = { from: 2600, until: 4500 };
      sprout.fixed = true;
      sprout.body.static = true;
      sprout.body.invMass = sprout.body.invInertia = 0;
      this.world.remove(sprout.body);
      sprout.body.sync();
      for (const p of sceneProps.meadow)
        if (p.on) {
          const i = this.items.get(p.id)!,
            parent = this.items.get(p.on)!;
          i.support = {
            id: parent.id,
            dx: (p.offset ?? 0) * parent.w,
            dy: -parent.h * 0.46 - i.h * 0.46,
          };
          parent.body.group = 120;
          i.body.group = 120;
        }
      this.supports();
    } else {
      const castle = this.items.get('castle')!,
        sprout = this.items.get('actor-sprout')!;
      for (const [id, x] of [
        ['actor-pebble', castle.body.x - castle.w * 0.63],
        ['actor-tide', castle.body.x + castle.w * 0.63],
        [sprout.id, castle.body.x - castle.w * 0.83 - 65 * s],
      ] as const) {
        const actor = this.items.get(id)!;
        actor.body.x = actor.homeX = x;
        if (actor === sprout) {
          actor.body.y = Math.min(this.height * 0.5, this.floor - 270 * s);
          actor.mode = 'hover';
          actor.expression = 'looking';
        }
        actor.homeY = actor.body.y;
        actor.body.sync();
      }
      sprout.body.group = 91;
      this.items.get('shell')!.body.group = 91;
    }
  }
  private restore(snapshot: CoreSnapshot) {
    this.time = snapshot.time;
    this.activity = snapshot.activity;
    this.lines = snapshot.lines;
    this.cues.clear();
    for (const cue of snapshot.cues) this.cues.add(cue);
    this.rotor = snapshot.rotor;
    this.rotorSpeed = snapshot.rotorSpeed;
    this.reply = snapshot.reply;
    const ratio = this.height / snapshot.height;
    for (const saved of snapshot.items) {
      const item = this.add(
        saved,
        saved.x,
        clamp(saved.y * ratio, saved.h * 0.4, this.floor - saved.h * 0.4),
        saved.fixed,
        saved.floats,
      );
      Object.assign(item, {
        ...saved,
        body: item.body,
        node: null,
        shadow: null,
        homeY: saved.homeY * ratio,
        cloud: saved.cloud
          ? { ...saved.cloud, y: saved.cloud.y * ratio }
          : undefined,
        excursion: saved.excursion ? { ...saved.excursion } : undefined,
        toss: saved.toss
          ? { ...saved.toss, y: saved.toss.y * ratio }
          : undefined,
        levitation: saved.levitation
          ? { ...saved.levitation, y: saved.levitation.y * ratio }
          : undefined,
      });
      Object.assign(item.body, {
        vx: saved.vx,
        vy: saved.vy,
        angle: saved.angle,
        omega: saved.omega,
      });
      item.body.sync();
      if (item.arrival || item.scripted || item.away)
        this.world.remove(item.body);
      this.serial++;
    }
    this.speechAt = this.time + 16000 + this.random() * 18000;
    if (this.activity === 'playing' && this.scene === 'beach') {
      const carrier = this.items.get('actor-sprout'),
        prop = this.items.get(this.cues.has(21) ? 'actor-tide' : 'shell');
      if (carrier) carrier.body.group = 91;
      if (prop && (this.cues.has(21) || !this.cues.has(20)))
        prop.body.group = 91;
    }
    for (const i of this.items.values())
      if (i.support || i.levitation || i.toss || i.prop === 'table')
        i.body.group = 120;
    this.supports();
  }
  capture(): CoreSnapshot {
    return {
      scene: this.scene,
      pond: this.pond?.capture(),
      height: this.height,
      time: this.time,
      activity: this.activity,
      lines: this.lines,
      cues: [...this.cues],
      rotor: this.rotor,
      rotorSpeed: this.rotorSpeed,
      reply: this.reply ? { ...this.reply } : undefined,
      items: [...this.items.values()].map(
        ({ body, node: _node, shadow: _shadow, ...rest }) => ({
          ...rest,
          cloud: rest.cloud ? { ...rest.cloud } : undefined,
          excursion: rest.excursion ? { ...rest.excursion } : undefined,
          toss: rest.toss ? { ...rest.toss } : undefined,
          levitation: rest.levitation ? { ...rest.levitation } : undefined,
          x: body.x,
          y: body.y,
          vx: body.vx,
          vy: body.vy,
          angle: body.angle,
          omega: body.omega,
        }),
      ),
    };
  }
  setLocale(locale: Locale) {
    this.locale = locale;
  }
  get sproutOutside() {
    return !!this.items.get('actor-sprout')?.away;
  }
  get sproutTone() {
    return this.items.get('actor-sprout')?.tone ?? 0;
  }
  get canTravelSprout() {
    const item = this.items.get('actor-sprout');
    return (
      !!item &&
      !arePageCompanionsBlocked() &&
      !this.paused &&
      this.activity !== 'playing' &&
      !item.away &&
      !item.arrival &&
      this.grip?.item !== item
    );
  }
  private viewportPoint(item: Item) {
    const rect = this.host.getBoundingClientRect();
    return {
      x: rect.left + item.body.x * this.scale,
      y: rect.top + item.body.y * this.scale,
    };
  }
  leaveSprout() {
    if (!this.canTravelSprout) return;
    const item = this.items.get('actor-sprout')!;
    const from = this.viewportPoint(item);
    item.away = true;
    item.excursion = undefined;
    item.bubble = undefined;
    item.bubbleUntil = 0;
    this.world.remove(item.body);
    this.paint(item);
    this.dirty = true;
    return from;
  }
  recallSprout(animate = true) {
    const item = this.items.get('actor-sprout');
    if (!item?.away) return;
    item.away = false;
    item.body.x = item.homeX = 160 + this.random() * 680;
    item.body.y = item.homeY = this.height * (0.22 + this.random() * 0.42);
    item.body.vx = item.body.vy = item.body.angle = item.body.omega = 0;
    item.body.sync();
    item.mode = 'hover';
    item.until = this.time + 1800;
    item.next = this.time + 2000;
    item.arrival = animate
      ? { from: this.time + 200, until: this.time + 850 }
      : undefined;
    if (!animate) this.world.add(item.body);
    this.paint(item);
    this.dirty = true;
    return this.viewportPoint(item);
  }
  bind(id: string, node: HTMLElement | null, shadow = false) {
    const item = this.items.get(id);
    if (!item) return;
    if (shadow) item.shadow = node;
    else item.node = node;
    this.paint(item);
  }
  bindRotor(node: HTMLElement | null) {
    this.rotorNode = node;
    this.paintRotor();
  }
  bindBubble(id: string, node: HTMLElement | null) {
    if (!node) this.bubbles.delete(id);
    else {
      this.bubbles.set(id, bindSpeechBubble(node, this.scale, 1000));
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
      [...this.items.values()].filter((i) => i.actor && !i.arrival).map(box),
      1000,
      this.height,
    );
  }
  private publish() {
    this.dirty = false;
    this.host.setAttribute?.('data-activity', this.activity);
    this.emit(
      [...this.items.values()].map((i) => ({ ...i })),
      this.height,
      this.scene,
    );
  }
  private unlock(item: Item) {
    if (item.joint && !item.joint.detached) return;
    if (item.support) {
      item.support = undefined;
      item.body.group = 0;
    }
    if (!item.fixed) return;
    item.fixed = false;
    item.body.static = false;
    item.body.invMass = item.mass;
    item.body.invInertia = item.inertia;
    item.body.wake();
  }
  private supports() {
    for (const i of this.items.values()) {
      if (!i.support) continue;
      const parent = this.items.get(i.support.id);
      if (
        !parent ||
        (parent.thrownUntil > this.time &&
          Math.hypot(parent.body.vx, parent.body.vy) > 380)
      ) {
        this.unlock(i);
        if (parent) {
          i.body.vx = parent.body.vx * 0.7;
          i.body.vy = parent.body.vy * 0.7;
        }
        continue;
      }
      const b = parent.body,
        a = b.angle,
        { dx, dy } = i.support;
      i.body.x = b.x + dx * Math.cos(a) - dy * Math.sin(a);
      i.body.y = b.y + dx * Math.sin(a) + dy * Math.cos(a);
      i.body.angle = a;
      i.body.vx = b.vx;
      i.body.vy = b.vy;
      i.body.sync();
    }
  }
  private wake(item: Item) {
    if (!item.cloud) return;
    const asleep = item.cloud.mode === 'sleep';
    wakeCloud(item.cloud, this.time);
    item.cloud.x = item.body.x;
    item.cloud.y = item.body.y;
    item.expression = this.time < item.hitUntil ? 'hurt' : 'looking';
    item.until = this.time + 1100;
    item.body.wake();
    if (asleep) this.companionEffect(item);
    this.dirty = true;
  }
  private speak(item: Item | undefined, line: number, authored = false) {
    return this.speakText(item, dialogue[this.locale][line]!, authored);
  }
  private speakText(item: Item | undefined, line: string, authored = false) {
    if (
      !item ||
      (item.actor && !companionCanSpeak(item.actor)) ||
      item.bubbleUntil > this.time ||
      (authored && this.lines >= 5)
    )
      return false;
    if ([...this.items.values()].some((i) => i.bubbleUntil > this.time))
      return false;
    item.bubble = line;
    item.bubbleUntil = this.time + 2400;
    if (authored) this.lines++;
    this.dirty = true;
    return true;
  }
  private dialogueCondition(condition?: DialogueCondition) {
    const castle = this.items.get('castle'),
      mug = this.items.get('mug'),
      shell = this.items.get('shell'),
      tide = this.items.get('actor-tide');
    if (condition === 'mug-away') return !!mug && !mug.support;
    if (condition === 'castle-roof')
      return (
        !!castle &&
        !!tide &&
        tide.body.y + tide.h * 0.38 < castle.body.y - castle.h * 0.46 + 18 &&
        Math.abs(tide.body.x - castle.body.x) < castle.w * 0.45
      );
    if (condition === 'shell-roof')
      return (
        !!castle &&
        !!shell &&
        shell.body.y < castle.body.y - castle.h * 0.35 &&
        Math.abs(shell.body.x - castle.body.x) < castle.w * 0.45
      );
    if (condition === 'castle') return !!castle;
    if (condition === 'bucket') return this.items.has('bucket');
    return true;
  }
  private sceneInteraction(item: Item, rotor: boolean) {
    if (
      this.activity === 'playing' ||
      this.time < this.interactionSpeechAt ||
      this.reply
    )
      return;
    const key =
      this.scene === 'meadow'
        ? item.prop === 'mug'
          ? 'mug'
          : item.prop === 'mill' && rotor
            ? 'sails'
            : undefined
        : item.prop === 'boat'
          ? 'boat'
          : item.prop === 'castle'
            ? 'castle'
            : item.prop === 'shell'
              ? 'shell'
              : undefined;
    if (!key) return;
    const line: IdleDialogue = sceneInteractionDialogue[key];
    if (
      this.dialogueCondition(line.needs) &&
      this.speakText(
        this.items.get(`actor-${line.actor}`),
        line.line[this.locale],
      )
    ) {
      this.interactionSpeechAt = this.time + 22000;
      this.speechAt = Math.max(this.speechAt, this.time + 16000);
    }
  }
  private cue(n: number, at: number, run: () => void) {
    if (this.time < at || this.cues.has(n)) return;
    this.cues.add(n);
    run();
  }
  private guide(id: string, x: number, y?: number) {
    const i = this.items.get(id);
    if (!i || this.grip?.item === i || i.thrownUntil > this.time) return;
    this.unlock(i);
    const b = i.body;
    b.wake();
    b.vx += clamp((x - b.x) * 3.8 - b.vx * 2, -230, 230) * this.dt;
    if (y !== undefined) {
      b.force(0, -this.world.gravity / i.mass);
      b.vy += clamp((y - b.y) * 7 - b.vy * 4, -380, 380) * this.dt;
      b.omega += (-b.angle * 8 - b.omega * 3) * this.dt;
    }
  }
  private hop(
    actors: (Item | undefined)[],
    power: number,
    expression: CompanionExpression = 'happy',
  ) {
    for (const actor of actors) {
      if (!actor) continue;
      actor.body.wake();
      actor.body.vy = -power * this.size;
      this.setExpression(actor, expression);
      this.companionEffect(actor);
    }
  }
  private returnPicnicProp(id: string, at: number, cue: number, table: Item) {
    const prop = this.items.get(id),
      setting = sceneProps.meadow.find((p) => p.id === id);
    if (!prop || !setting) return;
    this.cue(cue, at, () => {
      prop.levitation = {
        from: this.time,
        until: this.time + 4700,
        x: prop.body.x,
        y: prop.body.y,
        angle: prop.body.angle,
      };
      prop.fixed = prop.body.static = true;
      prop.body.invMass = prop.body.invInertia = 0;
      prop.body.group = 120;
      prop.body.vx = prop.body.vy = prop.body.omega = 0;
    });
    const flight = prop.levitation;
    if (!flight) return;
    const t = clamp(
        (this.time - flight.from) / (flight.until - flight.from),
        0,
        1,
      ),
      ease = t * t * (3 - 2 * t),
      dx = (setting.offset ?? 0) * table.w,
      dy = -table.h * 0.46 - prop.h * 0.46,
      a = table.body.angle,
      x = table.body.x + dx * Math.cos(a) - dy * Math.sin(a),
      y = table.body.y + dx * Math.sin(a) + dy * Math.cos(a);
    prop.body.x = flight.x + (x - flight.x) * ease;
    prop.body.y =
      flight.y +
      (y - flight.y) * ease -
      Math.sin(t * Math.PI) ** 2 * 130 * this.size;
    prop.body.angle =
      flight.angle +
      Math.atan2(Math.sin(a - flight.angle), Math.cos(a - flight.angle)) * ease;
    prop.body.sync();
    if (t >= 1) {
      prop.support = { id: table.id, dx, dy };
      prop.levitation = undefined;
    }
  }
  private director() {
    if (this.activity !== 'playing') return;
    if (this.pond) this.pond.direct();
    else if (this.sky) this.sky.direct();
    else if (this.burrow) this.burrow.direct();
    else if (this.scene === 'meadow') this.picnicActivity();
    else this.castleActivity();
  }
  private picnicActivity() {
    const sprout = this.items.get('actor-sprout');
    const table = this.items.get('table');
    if (!table) {
      this.interrupt();
      return;
    }
    const ember = this.items.get('actor-ember'),
      plum = this.items.get('actor-plum');
    this.guide('actor-ember', table.body.x - table.w * 0.5 - 42 * this.size);
    this.guide('actor-plum', table.body.x + table.w * 0.5 + 46 * this.size);
    for (const [cue, at] of [
      [10, 700],
      [11, 1550],
      [12, 2400],
    ] as const)
      this.cue(cue, at, () => this.hop([ember, plum], 300, 'content'));
    this.cue(13, 3450, () => {
      for (const actor of [ember, plum])
        if (actor) {
          this.setExpression(actor, 'surprised');
          actor.body.vy = -75 * this.size;
          actor.until = this.time + 1900;
        }
    });
    if (sprout && !sprout.arrival && this.time < 10500) {
      sprout.mode = 'hover';
      this.guide(
        sprout.id,
        table.body.x,
        sprout.homeY + Math.sin(this.time * 0.0018) * 6,
      );
    }
    this.cue(14, 5600, () => {
      if (ember) this.setExpression(ember, 'happy');
      this.speak(ember, 10, true);
    });
    this.cue(15, 8250, () => {
      if (sprout) this.setExpression(sprout, 'happy');
      this.speak(sprout, 11, true);
    });
    this.cue(16, 10500, () => {
      if (sprout) {
        sprout.mode = 'hop';
        sprout.body.vy = 170 * this.size;
        this.setExpression(sprout, 'happy');
      }
    });
    const tabletop = table.body.y - table.h * 0.46;
    if (
      sprout &&
      this.cues.has(16) &&
      !this.cues.has(17) &&
      sprout.body.vy > 0 &&
      sprout.body.y + sprout.h * 0.38 > tabletop - 42 * this.size
    ) {
      this.cues.add(17);
      for (const [n, id] of ['basket', 'mug'].entries()) {
        const prop = this.items.get(id);
        if (!prop?.support) continue;
        this.unlock(prop);
        prop.body.vx = (n === 0 ? -180 : 210) * this.size;
        prop.body.vy = (-215 - n * 30) * this.size;
        prop.body.omega = (n === 0 ? -1 : 1) * 3;
      }
      this.setExpression(sprout, 'shy');
      sprout.until = this.time + 4500;
      this.companionEffect(sprout);
      for (const actor of [ember, plum])
        if (actor) {
          this.setExpression(actor, actor === ember ? 'excited' : 'surprised');
          actor.body.vy = -120 * this.size;
          this.companionEffect(actor);
        }
    }
    this.cue(18, 12800, () => {
      this.speak(plum, 12, true);
      if (plum) this.setExpression(plum, 'dizzy');
    });
    this.cue(19, 15400, () => {
      if (ember) this.setExpression(ember, 'wink');
      if (plum) this.setExpression(plum, 'shy');
    });
    if (sprout && this.time >= 15800) {
      this.cue(30, 15800, () => {
        sprout.mode = 'hover';
        sprout.until = this.time + 8100;
        sprout.body.vy = -220 * this.size;
        sprout.orbit = { next: this.time + 16000, until: this.time + 8100 };
        this.setExpression(sprout, 'glowing');
      });
      if (this.time < 23400)
        this.guide(
          sprout.id,
          table.body.x,
          tabletop -
            155 * this.size +
            Math.sin(this.time * 0.002) * 5 * this.size,
        );
      this.cue(31, 17400, () => {
        for (const actor of [ember, plum])
          if (actor) this.setExpression(actor, 'surprised');
      });
      this.returnPicnicProp('basket', 17400, 32, table);
      this.returnPicnicProp('mug', 17800, 33, table);
      const leftX = table.body.x - table.w * 0.5 - 142 * this.size;
      if (this.time >= 23400 && this.time < 26600) {
        const t = clamp((this.time - 23400) / 2400, 0, 1),
          ease = t * t * (3 - 2 * t);
        sprout.mode = 'fly';
        this.guide(
          sprout.id,
          table.body.x + (leftX - table.body.x) * ease,
          (tabletop - 155 * this.size) * (1 - ease) +
            (this.floor - sprout.h * 0.38) * ease -
            Math.sin(t * Math.PI) * 25 * this.size,
        );
      } else if (this.time >= 26600) {
        sprout.mode = 'hop';
        this.guide(sprout.id, leftX);
      }
    }
    for (const [cue, at] of [
      [34, 26900],
      [35, 27800],
      [36, 28700],
    ] as const)
      this.cue(cue, at, () => this.hop([ember, plum], 290));
    if (this.time > 30100) this.finishActivity();
  }
  private castleActivity() {
    const sprout = this.items.get('actor-sprout');
    const castle = this.items.get('castle');
    if (!castle) {
      this.interrupt();
      return;
    }
    const partner = this.items.get('actor-tide'),
      left = this.items.get('actor-pebble'),
      rightX = castle.body.x + castle.w * 0.63,
      roof = castle.body.y - castle.h * 0.43;
    this.cue(2, 650, () => {
      this.speak(left, 14, true);
      this.hop([left], 330, 'excited');
    });
    this.cue(3, 1600, () => this.hop([left], 330, 'excited'));
    if (this.time >= 12800 && sprout && partner) {
      this.cue(20, 12800, () => {
        const shell = this.items.get('shell');
        if (shell) {
          shell.body.group = 0;
          shell.body.vx = 0;
        }
        sprout.mode = 'fly';
        this.setExpression(sprout, 'flying');
      });
      if (this.time < 20000) {
        const t = clamp((this.time - 15400) / 4200, 0, 1),
          horizontal = clamp(t / 0.55, 0, 1),
          descent = clamp((t - 0.55) / 0.45, 0, 1);
        this.guide(
          sprout.id,
          castle.body.x + (rightX - castle.body.x) * horizontal,
          (roof - 100 * this.size) * (1 - descent) +
            (this.floor - 145 * this.size) * descent,
        );
        this.guide(partner.id, rightX);
      } else {
        this.cue(21, 20000, () => {
          partner.body.group = 91;
          sprout.body.group = 91;
          this.setExpression(partner, 'looking');
        });
        const t = clamp((this.time - 20000) / 6500, 0, 1),
          rise = clamp(t / 0.45, 0, 1),
          across = clamp((t - 0.45) / 0.55, 0, 1),
          x = rightX + (castle.body.x + 10 * this.size - rightX) * across,
          y =
            (this.floor - partner.h * 0.38) * (1 - rise) +
            (roof - partner.h * 0.38 - 10 * this.size) * rise;
        this.guide(partner.id, x, y);
        this.guide(sprout.id, x - 28 * this.size, y - 105 * this.size);
        this.cue(22, 26000, () => {
          this.setExpression(partner, 'happy');
          this.setExpression(sprout, 'happy');
          this.companionEffect(partner);
        });
      }
      this.cue(23, 15400, () => {
        this.speak(partner, 13, true);
        this.hop([partner], 350, 'excited');
      });
      this.cue(24, 16400, () => this.hop([partner], 350, 'excited'));
      if (left) {
        const attemptX = castle.body.x - castle.w * 0.5 - left.w * 0.32;
        this.guide(
          left.id,
          this.time < 26600
            ? castle.body.x - castle.w * 0.63
            : this.time < 30400
              ? attemptX
              : attemptX - 55 * this.size,
        );
        for (const [cue, at] of [
          [25, 26600],
          [26, 27700],
          [27, 28800],
        ] as const)
          this.cue(cue, at, () => {
            this.hop([left], 410, 'determined');
            left.body.vx = 75 * this.size;
          });
        this.cue(28, 30400, () => {
          this.setExpression(left, 'disappointed');
          left.until = this.time + 7000;
        });
      }
      if (this.time > 32000) this.finishActivity({ pebble: 'disappointed' });
      return;
    }
    const t = clamp((this.time - 2200) / 10000, 0, 1),
      startX =
        sprout?.homeX ?? castle.body.x - castle.w * 0.83 - 65 * this.size,
      startY = sprout?.homeY ?? this.height * 0.5,
      shell = this.items.get('shell');
    this.guide('actor-pebble', castle.body.x - castle.w * 0.63);
    this.guide('actor-tide', castle.body.x + castle.w * 0.63);
    this.guide(
      'actor-sprout',
      startX + (castle.body.x - startX) * t,
      (1 - t) * startY +
        t * (roof - 100 * this.size) -
        Math.sin(t * Math.PI) * 65 * this.size,
    );
    if (this.time >= 2200)
      this.guide(
        'shell',
        (shell?.homeX ?? 300) + (castle.body.x - (shell?.homeX ?? 300)) * t,
        (1 - t) * (shell?.homeY ?? this.floor - 30 * this.size) +
          t * (roof - 20 * this.size) -
          Math.sin(t * Math.PI) * 140 * this.size,
      );
    if (this.time > 2500 && this.time < 7500) this.guide('bucket', 760);
    this.cue(0, 3600, () => this.speak(sprout, 2, true));
    this.cue(1, 8000, () =>
      this.speak(this.items.get('actor-pebble'), 3, true),
    );
    for (const at of [5500, 7000, 9300])
      this.cue(at, at, () => {
        const p = this.items.get('actor-pebble');
        if (p) {
          p.body.vy = -105;
          this.setExpression(p, 'determined');
        }
        this.burst(
          castle.body.x - castle.w * 0.35,
          this.floor - 15,
          '#efce91',
          8,
          75,
        );
      });
  }
  private finishActivity(
    final: Partial<Record<CompanionKind, CompanionExpression>> = {},
  ) {
    this.activity = 'done';
    this.speechAt = this.time + 10000 + this.random() * 14000;
    for (const item of this.items.values())
      if (item.body.group === 91) item.body.group = 0;
    for (const item of this.items.values())
      if (item.actor && !item.cloud) {
        const expression = final[item.actor];
        item.until = this.time + (expression ? 5500 : 1000);
        item.next = item.until + 1500 + this.random() * 4500;
        this.setExpression(item, expression ?? 'happy');
      }
  }
  private beachResponse() {
    if (this.scene !== 'beach') return;
    const castle = this.items.get('castle'),
      left = this.items.get('actor-pebble');
    if (!castle || !left) return;
    if (
      !castle.fixed &&
      (Math.hypot(castle.body.x - castle.homeX, castle.body.y - castle.homeY) >
        1 ||
        Math.abs(castle.body.angle) > 0.015)
    )
      castle.displaced = true;
    if (left.placedAt === undefined) return;
    const pristine =
      !castle.displaced &&
      castle.lastHit < 0 &&
      castle.hp === sceneProps.beach.find((p) => p.id === 'castle')!.hp;
    if (
      this.activity !== 'done' ||
      !pristine ||
      this.cues.has(40) ||
      this.time - left.placedAt > 3500
    ) {
      left.placedAt = left.restingAt = undefined;
      return;
    }
    const roof = castle.body.y - castle.h * 0.43,
      feet = left.body.y + left.h * 0.38;
    // The shell can still be resting on the roof after the activity. Standing
    // on it also counts as being helped onto the castle, without widening the
    // trigger to companions merely passing above the roof.
    const shell = this.items.get('shell'),
      shellBounds = shell?.body.aabb,
      landing =
        shellBounds &&
        Math.abs(shellBounds.maxY - roof) < 8 * this.size &&
        left.body.x > shellBounds.minX &&
        left.body.x < shellBounds.maxX
          ? shellBounds.minY
          : roof;
    if (
      this.grip?.item === left ||
      Math.abs(left.body.x - castle.body.x) > castle.w * 0.19 ||
      Math.abs(feet - landing) > 12 * this.size ||
      Math.abs(left.body.vy) > 50 * this.size
    ) {
      left.restingAt = undefined;
      return;
    }
    left.restingAt ??= this.time;
    if (this.time - left.restingAt < 180) return;
    // This deliberate response takes priority over the earlier pickup chatter.
    for (const actor of this.items.values()) {
      actor.bubble = undefined;
      actor.bubbleUntil = 0;
    }
    this.reply = undefined;
    if (this.speak(left, 15, true)) {
      this.cues.add(40);
      this.setExpression(left, 'happy');
      left.until = this.time + 3400;
      left.next = this.time + 5000;
      this.speechAt = Math.max(this.speechAt, this.time + 18000);
      this.hop([left], 260);
    }
    left.placedAt = left.restingAt = undefined;
  }
  private interrupt(silent = false) {
    if (this.activity !== 'playing') return;
    if (this.sky) {
      this.sky.interrupt();
      return;
    }
    this.activity = 'interrupted';
    for (const item of this.items.values()) {
      if (item.levitation || item.toss) {
        item.levitation = undefined;
        item.toss = undefined;
        this.unlock(item);
        item.body.group = 0;
      }
      if (item.body.group === 91) item.body.group = 0;
    }
    if (!silent) this.speak(this.items.get('actor-sprout'), 4, true);
    for (const item of this.items.values())
      if (item.actor && !item.cloud) {
        item.next = this.time + 2200 + this.random() * 2000;
        item.until = this.time + 1600;
        this.setExpression(item, 'surprised');
      }
  }
  private setExpression(item: Item, expression: CompanionExpression) {
    if (item.expression === expression) return;
    item.expression = expression;
    this.dirty = true;
  }
  private commonSpeech(
    item: Item,
    trigger: CompanionTrigger,
    authored = false,
  ) {
    if (
      !item.actor ||
      !companionCanSpeak(item.actor) ||
      item.arrival ||
      (authored && this.lines >= 5)
    )
      return false;
    const line = this.chatter.choose(
      trigger,
      this.time,
      this.random,
      item.actor,
    );
    if (!line) return false;
    for (const other of this.items.values()) {
      other.bubble = undefined;
      other.bubbleUntil = 0;
    }
    this.reply = undefined;
    const said = this.speakText(item, line[this.locale], authored);
    if (said) this.speechAt = Math.max(this.speechAt, this.time + 16000);
    return said;
  }
  private companionEffect(i: Item) {
    if (this.time < (i.nextEffect ?? 0) || !i.actor) return;
    i.nextEffect = this.time + 1200;
    const s = this.scale;
    emitCompanionAccent(
      this.companionParticles,
      i.actor,
      { x: i.body.x * s, y: i.body.y * s, w: i.w * s, h: i.h * s },
      Math.max(0.8, (i.w * s) / 38),
      this.reduced,
      this.random,
    );
  }
  private gesture(i: Item) {
    const expression: CompanionExpression =
      i.actor === 'ember'
        ? 'excited'
        : i.actor === 'plum'
          ? 'shy'
          : i.actor === 'pudding'
            ? 'content'
            : i.actor === 'pebble'
              ? 'determined'
              : i.actor === 'tide'
                ? 'wink'
                : i.actor === 'cloud'
                  ? 'yawning'
                  : 'happy';
    this.setExpression(i, expression);
    i.until = this.time + 2000;
    this.companionEffect(i);
  }
  private actors() {
    for (const i of this.items.values()) {
      if (i.away) continue;
      const b = i.body;
      if (i.bubble && i.bubbleUntil < this.time) {
        i.bubble = undefined;
        this.dirty = true;
      }
      if (this.grip?.item === i) continue;
      if (i.arrival) {
        if (this.time < i.arrival.until) continue;
        this.world.add(b);
        this.unlock(i);
        i.arrival = undefined;
        this.setExpression(i, 'looking');
      }
      if (i.floats && !i.cloud) {
        b.force(0, -this.world.gravity / i.mass);
        b.vx *= Math.exp(-0.8 * this.dt);
        b.vy *= Math.exp(-0.8 * this.dt);
        b.omega *= Math.exp(-1.4 * this.dt);
        if (i.prop === 'cloud' && this.time > i.thrownUntil) {
          b.vx +=
            clamp((i.homeX - b.x) * 1.5 - b.vx * 2.3, -180, 180) * this.dt;
          b.vy +=
            clamp((i.homeY - b.y) * 1.5 - b.vy * 2.3, -140, 140) * this.dt;
          b.omega +=
            (-Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * 3 -
              b.omega * 1.3) *
            this.dt;
        }
      }
      if (!i.actor) {
        if (i.prop === 'sun' && this.time > i.until) {
          if (this.time > i.next) {
            const expressions: CompanionExpression[] = [
              'content',
              'wink',
              'happy',
              'looking',
              'sleepy',
            ];
            this.setExpression(
              i,
              expressions[Math.floor(this.random() * expressions.length)]!,
            );
            i.until = this.time + 1400 + this.random() * 1200;
            i.next = i.until + 3000 + this.random() * 4500;
          } else this.setExpression(i, 'idle');
        }
        if (
          !i.fixed &&
          ['mill', 'house', 'table'].includes(i.prop ?? '') &&
          this.time > i.thrownUntil &&
          Math.abs(b.angle) < 0.42 &&
          b.y + i.h * 0.46 > this.floor - 12
        ) {
          b.omega += (-b.angle * 12 - b.omega * 5) * this.dt;
        }
        continue;
      }
      if (
        this.pond?.controls(i) ||
        this.burrow?.actor(i) ||
        this.sky?.directs(i)
      )
        continue;
      if (i.actor === 'calculator') {
        const fault = calculatorReaction(b).active(this.time);
        i.flying = !fault;
        hoverCalculator(b, this.dt, this.world.gravity, this.time);
        this.setExpression(i, fault ? 'crying' : 'unimpressed');
        continue;
      }
      if (
        i.actor === 'comet' &&
        this.activity !== 'playing' &&
        this.time > i.thrownUntil
      ) {
        const expression = this.cometFlight.update(
          b,
          i.w,
          this.time,
          this.dt,
          { width: 1000, height: this.height, floor: this.floor },
          this.particles,
          this.reduced,
          this.random,
        );
        b.force(0, -this.world.gravity / i.mass);
        if (this.time > i.hitUntil && this.time > i.until)
          this.setExpression(i, expression);
        i.mode = 'fly';
        continue;
      }
      const grounded = b.y >= this.floor - i.h * 0.5 - 8;
      if (i.airborne && grounded && b.vy >= 0) {
        i.airborne = false;
        if (i.actor !== 'cloud') this.companionEffect(i);
      } else if (!grounded && b.vy < -20) i.airborne = true;
      if (i.cloud) {
        const c = i.cloud;
        chooseCloudMotion(c, this.time, 1000, this.height, this.random);
        if (c.mode === 'sleep') {
          b.force(0, -this.world.gravity / i.mass);
          b.vx *= Math.exp(-8 * this.dt);
          b.vy *= Math.exp(-8 * this.dt);
          this.setExpression(i, 'sleepy');
        } else if (c.mode === 'float') {
          b.force(0, -this.world.gravity / i.mass);
          steerCloud(b, c, this.time, this.dt);
          if (this.time > i.until) this.setExpression(i, 'content');
          if (Math.hypot(b.vx, b.vy) > 12) this.companionEffect(i);
        } else if (b.y > this.floor - i.h * 0.48 && this.time > i.next) {
          b.vy = -95;
          i.next = this.time + 3000;
        }
      } else if (this.activity !== 'playing' && this.time > i.thrownUntil) {
        if (i.actor === 'sprout') {
          const space = {
            width: 1000,
            height: this.height,
            floor: this.floor,
            gravity: this.world.gravity,
          };
          if (!i.excursion && this.time > i.next) {
            i.excursion = chooseSproutExcursion(
              { x: b.x, y: b.y, w: i.w },
              this.time,
              space,
              this.random,
            );
            if (i.excursion)
              i.next = i.excursion.end + 1800 + this.random() * 2200;
          }
          if (i.excursion) {
            const motion = advanceSproutExcursion(
              i.excursion,
              b,
              this.time,
              this.dt,
              space,
            );
            if (motion) {
              if (motion.levitating) b.force(0, -this.world.gravity / i.mass);
              i.mode = motion.hovering
                ? 'hover'
                : motion.levitating
                  ? 'fly'
                  : 'hop';
              i.until = i.excursion.end;
              this.setExpression(i, motion.expression);
              continue;
            }
            i.excursion = undefined;
            i.until = this.time;
          }
        }
        const ground = b.y >= this.floor - i.h * 0.5 - 8;
        if (this.time > i.next) {
          i.homeX = clamp(b.x + (this.random() - 0.5) * 310, 270, 720);
          i.homeY = this.height * (0.27 + this.random() * 0.34);
          i.mode =
            i.actor === 'sprout'
              ? this.random() < 0.2
                ? 'hop'
                : this.random() < 0.5
                  ? 'fly'
                  : 'hover'
              : 'hop';
          i.next = this.time + 4000 + this.random() * 5000;
          i.until = this.time + 1500 + this.random() * 2000;
          if (ground) {
            b.wake();
            b.vy = isRollingCompanion(i.actor)
              ? Math.min(0, b.vy)
              : -(i.actor === 'pudding' ? 125 : 185) * this.size;
            b.vx = (i.homeX - b.x) * 0.35;
          }
          if (i.actor === 'sprout')
            this.setExpression(
              i,
              i.mode === 'fly'
                ? 'flying'
                : i.mode === 'hover'
                  ? 'looking'
                  : 'happy',
            );
          else this.gesture(i);
          if (i.actor === 'sprout') {
            i.tone =
              (i.tone +
                1 +
                Math.floor(this.random() * (sproutTints.length - 1))) %
              sproutTints.length;
            this.dirty = true;
          }
        }
        if (i.actor === 'sprout' && i.mode !== 'hop' && this.time < i.until) {
          b.force(0, -this.world.gravity / i.mass);
          b.vx += clamp((i.homeX - b.x) * 1.8 - b.vx * 2, -230, 230) * this.dt;
          b.vy +=
            clamp(
              (i.homeY + Math.sin(this.time * 0.0018) * 12 - b.y) * 4 -
                b.vy * 2.6,
              -360,
              360,
            ) * this.dt;
        } else if (this.time > i.until) this.setExpression(i, 'idle');
      }
      if (this.time > i.hitUntil)
        if (isRollingCompanion(i.actor)) driveCompanionRoll(b, this.dt);
        else b.omega += (-b.angle * 8 - b.omega * 3) * this.dt;
    }
    if (this.reply && this.time > this.reply.at) {
      const next = this.reply;
      this.reply = undefined;
      const actor = this.items.get(`actor-${next.actor}`);
      if (actor && this.grip?.item !== actor)
        this.speakText(actor, next.line[this.locale]);
    }
    if (
      this.activity !== 'playing' &&
      this.time > this.speechAt &&
      !this.reply
    ) {
      this.speechAt = this.time + 24000 + this.random() * 32000;
      const actors = [...this.items.values()].filter(
        (i) =>
          i.actor &&
          i.actor !== 'calculator' &&
          i.expression !== 'sleepy' &&
          !i.away &&
          i.cloud?.mode !== 'sleep' &&
          this.grip?.item !== i,
      );
      let actor: Item | undefined =
        actors[Math.floor(this.random() * actors.length)];
      const lines = sceneIdleDialogue[this.scene]
        .map((line, index) => ({ line, index }))
        .filter(
          ({ line, index }) =>
            index !== this.lastIdle &&
            !this.items.get(`actor-${line.actor}`)?.away &&
            this.items.has(`actor-${line.actor}`) &&
            this.dialogueCondition(line.needs),
        );
      if (lines.length && this.random() < 0.75) {
        const chosen = lines[Math.floor(this.random() * lines.length)]!;
        actor = this.items.get(`actor-${chosen.line.actor}`);
        if (
          this.grip?.item !== actor &&
          this.speakText(actor, chosen.line.line[this.locale])
        ) {
          this.lastIdle = chosen.index;
          if (chosen.line.reply)
            this.reply = { ...chosen.line.reply, at: this.time + 2800 };
        }
      } else this.speak(actor, 8);
      // A quiet, scene-specific action mixed with the shared roaming behaviour.
      if (actor && this.random() < 0.5) {
        actor.next = this.time + 4000;
        actor.until = this.time + 2200;
        this.setExpression(
          actor,
          this.scene === 'meadow' ? 'yawning' : 'looking',
        );
        if (this.scene === 'beach')
          this.burst(actor.body.x, this.floor - 5, '#f2d59e', 7, 45);
      }
    }
  }
  private tick = (now: number) => {
    if (this.disposed) return;
    const seconds = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    if (!document.hidden && !this.paused) {
      let remaining = seconds;
      while (remaining > 0.00001) {
        this.dt = Math.min(1 / 120, remaining);
        remaining -= this.dt;
        this.time += this.dt * 1000;
        this.director();
        this.actors();
        this.mill();
        this.burrow?.hinges();
        this.sky?.physics();
        this.pond?.physics();
        this.world.step(this.dt);
        for (const item of this.breaks) this.fracture(item);
        this.breaks.clear();
        this.supports();
        this.beachResponse();
      }
      for (const i of this.items.values()) this.paint(i);
      this.paintRotor();
      this.paintParticles(seconds);
      if (this.dirty) this.publish();
    }
    this.frame = requestAnimationFrame(this.tick);
  };
  private mill() {
    const mill = this.items.get('mill');
    if (!mill) return;
    if (!this.grip?.rotor) {
      this.rotorSpeed +=
        ((this.reduced ? 0.12 : 0.36) - this.rotorSpeed) * this.dt * 0.4;
      this.rotor += this.rotorSpeed * this.dt;
    }
    // Sails act on nearby bodies; the restrained motor cannot cause spontaneous damage.
    if (Math.abs(this.rotorSpeed) < 0.8) return;
    const pivot = this.pivot(mill),
      r = mill.w * 0.83;
    for (const item of this.items.values()) {
      if (item === mill || item.away || item.fixed || item.floats) continue;
      const dx = item.body.x - pivot.x,
        dy = item.body.y - pivot.y,
        d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) - this.rotor - mill.body.angle;
      if (d < r && d > r * 0.25 && Math.abs(Math.sin(a * 2)) < 0.17) {
        item.body.wake();
        item.body.vx += -dy * this.rotorSpeed * this.dt * 0.7;
        item.body.vy += dx * this.rotorSpeed * this.dt * 0.7;
        if (this.grip?.rotor && Math.abs(this.rotorSpeed) > 4) {
          item.thrownUntil = this.time + 400;
          this.damage(item, 360);
        }
      }
    }
  }
  private pivot(mill: Item) {
    const d = -mill.h * 0.25,
      a = mill.body.angle;
    return {
      x: mill.body.x - Math.sin(a) * d,
      y: mill.body.y + Math.cos(a) * d,
    };
  }
  private paintRotor() {
    if (this.rotorNode)
      this.rotorNode.style.transform = `translate(-50%,-50%) rotate(${this.rotor}rad)`;
  }
  private paint(i: Item) {
    if (i.node && i.actor === 'calculator') syncCalculatorWeapon(i.node, i.body, this.time, i.body.angle);
    const b = i.body;
    this.paintBubble(i);
    if (i.node) {
      const progress = i.arrival
          ? clamp(
              (this.time - i.arrival.from) / (i.arrival.until - i.arrival.from),
              0,
              1,
            )
          : 1,
        visibility = i.away
          ? 0
          : i.arrival
            ? clamp((progress - 0.38) / 0.5, 0, 1)
            : 1;
      i.node.style.transform = `translate3d(${(b.x - i.w / 2).toFixed(2)}px,${(b.y - i.h / 2).toFixed(2)}px,0) rotate(${b.angle.toFixed(4)}rad) scale(${0.72 + visibility * 0.28})`;
      i.node.style.opacity = String(visibility);
      i.node.style.visibility = visibility < 0.01 ? 'hidden' : 'visible';
      i.node.style.pointerEvents = i.arrival || i.away ? 'none' : '';
      i.node.tabIndex = i.arrival || i.away || i.fragment ? -1 : 0;
      i.node.dataset.arrival = i.arrival ? 'arriving' : 'present';
      i.node.dataset.detached = String(!!i.detached);
      i.node.classList.toggle('is-hit', this.time < i.hitUntil);
      i.node.classList.toggle('is-held', this.grip?.item === i);
      i.node.dataset.motion =
        i.cloud?.mode ??
        (i.actor === 'sprout' && this.time < i.until ? i.mode : 'hop');
    }
    if (i.shadow) {
      const lift = clamp((this.floor - b.y - i.h * 0.4) / this.height, 0, 0.7);
      i.shadow.style.transform = `translate3d(${b.x - i.w * 0.32}px,${this.floor - 3}px,0) scale(${1 - lift * 0.65},${1 + lift * 0.6})`;
      i.shadow.style.opacity = String(
        i.floats ? 0.08 : clamp(0.22 - lift * 0.35, 0.04, 0.22),
      );
    }
  }
  down(id: string, x: number, y: number, rotor = false) {
    this.up(true);
    const item = this.items.get(id);
    if (!item || item.arrival || item.away) return;
    if (this.burrow?.down(item, x, y)) return;
    this.pond?.interact(item);
    this.sceneInteraction(item, rotor);
    const said =
      this.sky?.interact(item) ||
      this.commonSpeech(item, 'grab', this.activity === 'playing');
    item.placedAt = item.restingAt = undefined;
    item.excursion = undefined;
    if (
      !this.pond &&
      !item.cloud &&
      (item.actor ||
        sceneProps[this.scene].some((p) => p.id === id && p.activity) ||
        this.burrow?.isEssential(item))
    )
      this.interrupt(said);
    if (item.cloud) this.wake(item);
    const b = item.body,
      pivot = item.prop === 'mill' ? this.pivot(item) : { x: b.x, y: b.y };
    if (!rotor) {
      this.unlock(item);
      b.static = true;
      b.invMass = 0;
      b.invInertia = 0;
    }
    this.grip = {
      item,
      rotor,
      dx: x - b.x,
      dy: y - b.y,
      x,
      y,
      vx: 0,
      vy: 0,
      at: performance.now(),
      moved: false,
      contact: '',
      angularOffset: Math.atan2(y - pivot.y, x - pivot.x) - this.rotor,
      radius: Math.hypot(y - pivot.y, x - pivot.x),
    };
    if (
      (item.actor || item.prop === 'sun') &&
      !(item.actor === 'comet' && this.sky && said)
    ) {
      this.setExpression(item, 'surprised');
      item.until = this.time + 1200;
    }
    this.dirty = true;
    this.paint(item);
    this.publish();
  }
  move(x: number, y: number) {
    if (this.burrow?.move(x, y)) return;
    const g = this.grip;
    if (!g) return;
    const now = performance.now(),
      dt = Math.max(8, now - g.at) / 1000;
    g.vx = clamp((x - g.x) / dt, -1100, 1100);
    g.vy = clamp((y - g.y) / dt, -1100, 1100);
    if (Math.hypot(x - g.x, y - g.y) > 2) g.moved = true;
    g.x = x;
    g.y = y;
    g.at = now;
    const i = g.item,
      b = i.body;
    if (g.rotor) {
      const p = this.pivot(i),
        a = Math.atan2(y - p.y, x - p.x) - g.angularOffset;
      if (Math.hypot(x - p.x, y - p.y) - g.radius > 28) {
        g.rotor = false;
        this.unlock(i);
        b.static = true;
        b.invMass = 0;
        b.invInertia = 0;
      } else {
        const delta = Math.atan2(
          Math.sin(a - this.rotor),
          Math.cos(a - this.rotor),
        );
        this.rotorSpeed = clamp(delta / dt, -7, 7);
        this.rotor += delta;
        this.paintRotor();
        return;
      }
    }
    const previous = { x: b.x, y: b.y },
      rawX = x - g.dx,
      rawY = y - g.dy;
    const left = i.w * 0.44,
      right = 1000 - left,
      top = i.h * 0.46,
      bottom = this.floor - i.h * 0.46;
    b.x = clamp(rawX, left, right);
    b.y = clamp(rawY, top, bottom);
    b.vx = g.vx;
    b.vy = g.vy;
    b.omega = 0;
    const contact =
      rawX <= left
        ? 'left'
        : rawX >= right
          ? 'right'
          : rawY <= top
            ? 'top'
            : rawY >= bottom
              ? 'bottom'
              : '';
    const speed =
      contact === 'left'
        ? Math.max(0, -g.vx)
        : contact === 'right'
          ? Math.max(0, g.vx)
          : contact === 'top'
            ? Math.max(0, -g.vy)
            : contact === 'bottom'
              ? Math.max(0, g.vy)
              : 0;
    if (speed > 290 && contact !== g.contact) this.damage(i, speed);
    g.contact = contact;
    const distance = Math.hypot(b.x - previous.x, b.y - previous.y),
      force = Math.hypot(g.vx, g.vy);
    if (i.prop === 'castle' && distance > 0.5) i.displaced = true;
    if (force > 290 && distance > 2) {
      i.thrownUntil = this.time + 2000;
      // Swept contacts make a held object hit things along its path, too.
      for (const other of this.items.values()) {
        if (other === i || other.fragment || other.support?.id === i.id)
          continue;
        const t = clamp(
          ((other.body.x - previous.x) * (b.x - previous.x) +
            (other.body.y - previous.y) * (b.y - previous.y)) /
            (distance * distance),
          0,
          1,
        );
        const px = previous.x + (b.x - previous.x) * t,
          py = previous.y + (b.y - previous.y) * t;
        let touches =
          Math.hypot(
            (other.body.x - px) / ((i.w + other.w) * 0.35),
            (other.body.y - py) / ((i.h + other.h) * 0.35),
          ) < 1;
        if (other.prop === 'castle') {
          const radius = Math.min(i.w, i.h) * 0.38,
            steps = Math.max(1, Math.ceil(distance / Math.max(5, radius)));
          touches = false;
          for (let n = 0; n <= steps && !touches; n++)
            touches = other.body.overlapsCircle(
              previous.x + ((b.x - previous.x) * n) / steps,
              previous.y + ((b.y - previous.y) * n) / steps,
              radius,
            );
        }
        if (touches) {
          this.damage(i, force);
          this.damage(other, force);
          this.unlock(other);
          const transfer = clamp(Math.sqrt(other.mass / i.mass), 0.035, 1.3);
          other.body.impulse(
            ((b.x - previous.x) / distance) * 240 * transfer,
            ((b.y - previous.y) / distance) * 240 * transfer,
          );
          other.thrownUntil = this.time + 1000;
          if (other.cloud) this.wake(other);
        }
      }
    }
    b.sync();
    this.supports();
    this.paint(i);
    for (const child of this.items.values())
      if (child.support?.id === i.id) this.paint(child);
  }
  up(cancel = false) {
    this.burrow?.up();
    const g = this.grip;
    if (!g) return;
    this.grip = null;
    const i = g.item,
      b = i.body;
    if (!g.rotor) {
      b.static = false;
      b.invMass = i.mass;
      b.invInertia = i.inertia;
      b.wake();
      const fresh = !cancel && g.moved && performance.now() - g.at < 120;
      b.vx = fresh ? g.vx : 0;
      b.vy = fresh ? g.vy : 0;
      i.thrownUntil = fresh ? this.time + 2300 : 0;
      if (!cancel && !g.moved) {
        if (i.prop === 'sun') {
          this.setExpression(i, this.random() < 0.5 ? 'happy' : 'wink');
          i.until = this.time + 1800;
        }
        if (
          i.actor &&
          !(
            this.sky &&
            i.actor === 'comet' &&
            this.cues.has(129) &&
            i.bubbleUntil > this.time
          )
        ) {
          b.vy = -110 * this.size;
          this.gesture(i);
        }
        if (i.actor === 'sprout') {
          i.tone = (i.tone + 1) % sproutTints.length;
          emitCompanionBurst(
            this.companionParticles,
            b.x * this.scale,
            b.y * this.scale,
            i.color,
            7,
            Math.max(0.8, (i.w * this.scale) / 50),
            this.random,
          );
        }
        if (i.prop === 'ball') b.vy = -240;
      }
    }
    if (i.cloud) {
      wakeCloud(i.cloud, this.time);
      i.cloud.x = b.x;
      i.cloud.y = b.y;
    }
    if (!cancel && g.moved && i.actor === 'pebble' && this.burrow) {
      i.placedAt = this.time;
      i.bubble = undefined;
      i.bubbleUntil = 0;
    }
    if (
      !cancel &&
      g.moved &&
      i.actor === 'pebble' &&
      this.scene === 'beach' &&
      this.activity === 'done' &&
      !this.cues.has(40)
    ) {
      const castle = this.items.get('castle');
      if (castle && !castle.displaced && castle.lastHit < 0) {
        const roof = castle.body.y - castle.h * 0.43,
          feet = b.y + i.h * 0.38;
        if (
          Math.abs(b.x - castle.body.x) < castle.w * 0.19 &&
          feet < roof + 12 * this.size &&
          feet > roof - i.h
        ) {
          i.placedAt = this.time;
          i.restingAt = undefined;
          i.next = Math.max(i.next, this.time + 4000);
        }
      }
    }
    this.dirty = true;
    this.paint(i);
  }
  nudge(id: string, key: string) {
    const i = this.items.get(id);
    if (!i) return;
    this.down(id, i.body.x, i.body.y);
    this.up();
    if (key === 'ArrowLeft' || key === 'ArrowRight')
      i.body.impulse(key === 'ArrowLeft' ? -110 : 110, 0);
  }
  private damage(i: Item, speed: number) {
    this.sky?.damaged(i);
    this.pond?.interact(i);
    if (i.fragment || this.time - i.lastHit < 330 || !this.items.has(i.id))
      return;
    const said = this.commonSpeech(i, 'hurt', this.activity === 'playing');
    i.excursion = undefined;
    if (
      !this.pond &&
      this.activity === 'playing' &&
      ((i.actor && !i.cloud) ||
        sceneProps[this.scene].some((p) => p.id === i.id && p.activity) ||
        this.burrow?.isEssential(i))
    )
      this.interrupt(said);
    this.unlock(i);
    i.lastHit = this.time;
    if (i.actor === 'calculator') calculatorReaction(i.body).hit(this.time, this.random);
    i.hitUntil = this.time + 180;
    i.until = this.time + 900;
    if (i.actor || i.prop === 'sun') this.setExpression(i, 'hurt');
    if (i.cloud) this.wake(i);
    if (i.actor === 'sprout') {
      emitSproutSplash(
        this.companionParticles,
        i.body.x * this.scale,
        i.body.y * this.scale,
        i.w * this.scale,
        this.random,
      );
    } else {
      i.hp = Math.max(
        0,
        i.hp - Math.min(i.actor ? 76 : 42, Math.max(10, (speed - 210) * 0.085)),
      );
      if (i.actor)
        emitCompanionBurst(
          this.companionParticles,
          i.body.x * this.scale,
          i.body.y * this.scale,
          i.color,
          5,
          Math.max(0.8, (i.w * this.scale) / 50),
          this.random,
        );
      else this.burst(i.body.x, i.body.y, i.color, 5, 85);
      if (i.hp <= 0) this.breaks.add(i);
      this.burrow?.damaged(i);
    }
    this.dirty = true;
  }
  private fracture(i: Item) {
    if (!this.items.has(i.id)) return;
    this.sky?.broken(i);
    if (this.grip?.item === i) this.up(true);
    this.items.delete(i.id);
    this.bodies.delete(i.body);
    this.world.remove(i.body);
    if (i.prop === 'sky-balloon') {
      emitBalloonPop(
        this.particles,
        { ...i.body, w: i.w, h: i.h },
        i.color,
        this.reduced,
        this.random,
      );
    } else if (i.prop === 'sun') {
      this.ripple = this.reduced ? 0 : 1300;
      emitSunExplosion(
        this.companionParticles,
        {
          x: i.body.x * this.scale,
          y: i.body.y * this.scale,
          w: i.w * this.scale,
          h: i.h * this.scale,
        },
        this.reduced,
        this.random,
      );
      for (const other of this.items.values()) {
        if (other.away) continue;
        const dx = other.body.x - i.body.x,
          dy = other.body.y - i.body.y,
          d = Math.hypot(dx, dy) || 1;
        if (d > 900) continue;
        this.unlock(other);
        other.body.impulse(
          (dx / d) * (1 - d / 1100) * 780,
          (dy / d) * (1 - d / 1100) * 780 - 150,
        );
        other.thrownUntil = this.time + 900;
        if (other.cloud) this.wake(other);
        this.damage(other, 330 + (1 - d / 700) * 270);
      }
    } else if (i.prop === 'cloud' || i.actor === 'cloud') {
      emitCompanionAccent(
        this.companionParticles,
        'cloud',
        {
          x: i.body.x * this.scale,
          y: i.body.y * this.scale,
          w: i.w * this.scale,
          h: i.h * this.scale,
        },
        Math.max(1, (i.w * this.scale) / 38),
        false,
        this.random,
      );
      this.burst(i.body.x, i.body.y, '#efffff', 8, 50);
    } else if (i.actor) {
      emitCompanionBurst(
        this.companionParticles,
        i.body.x * this.scale,
        i.body.y * this.scale,
        i.color,
        42,
        Math.max(0.8, (i.w * this.scale) / 50),
        this.random,
      );
    } else if (i.prop) {
      // Use the original scene size, so responsive scaling does not change the debris count.
      const count = clamp(
          Math.ceil((i.w * i.h) / (this.size * this.size * 9000)) + 1,
          2,
          24,
        ),
        cols = Math.max(1, Math.round(Math.sqrt((count * i.w) / i.h))),
        rows = Math.ceil(count / cols);
      for (let n = 0; n < count; n++) {
        const w = clamp(i.w / cols, 26 * this.size, 72 * this.size),
          h = clamp(i.h / rows, 22 * this.size, 64 * this.size),
          ox = ((n % cols) - (cols - 1) / 2) * w * 1.1,
          oy = (Math.floor(n / cols) - (rows - 1) / 2) * h * 1.1;
        const a = i.body.angle;
        const part = this.add(
          {
            id: `piece-${i.id}-${++this.serial}`,
            w,
            h,
            color: i.color,
            material: i.material,
            hp: 1,
            expression: 'idle',
            tone: 0,
            fragment: { source: i.id, part: n, cols, rows, prop: i.prop },
            variant: i.variant,
          },
          clamp(
            i.body.x + ox * Math.cos(a) - oy * Math.sin(a),
            w * 0.5,
            1000 - w * 0.5,
          ),
          clamp(
            i.body.y + ox * Math.sin(a) + oy * Math.cos(a),
            h * 0.5,
            this.floor - h * 0.5,
          ),
        );
        part.body.angle = a;
        part.body.vx = i.body.vx * 0.45 + ((n % cols) - (cols - 1) / 2) * 65;
        part.body.vy = i.body.vy * 0.2 - 75;
        part.body.omega = (this.random() - 0.5) * 4;
        part.body.sync();
      }
      if (i.prop === 'mill') {
        // Four complete wooden sail sections remain after the axle breaks.
        for (let n = 0; n < 4; n++) {
          const part = this.add(
            {
              id: `sail-${++this.serial}`,
              prop: 'fence',
              w: 26 * this.size,
              h: 110 * this.size,
              color: '#d7bf92',
              material: 'wood',
              hp: 1,
              expression: 'idle',
              tone: 0,
              fragment: {
                source: 'mill-rotor',
                part: n % 2,
                cols: 2,
                rows: 1,
                prop: 'fence',
              },
            },
            i.body.x + (n - 1.5) * 35,
            i.body.y - i.h * 0.22,
          );
          part.body.omega = n - 1.5;
          part.body.vy = -100;
        }
      }
      this.burst(i.body.x, i.body.y, i.color, 10, 120);
    }
    this.dirty = true;
  }
  private burst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
  ) {
    emitCompanionBurst(
      this.particles,
      x,
      y,
      color,
      count,
      speed / 130,
      this.random,
    );
  }
  private paintParticles(dt: number) {
    const ctx = this.context;
    ctx?.clearRect(0, 0, 1000, this.height);
    if (ctx) this.burrow?.paintFixtures(ctx);
    if (ctx) this.sky?.paint(ctx);
    if (ctx) this.pond?.paint(ctx);
    const sprout = this.items.get('actor-sprout');
    if (
      sprout &&
      !sprout.away &&
      !sprout.arrival &&
      !this.reduced &&
      this.grip?.item !== sprout &&
      sprout.body.y < this.floor - sprout.h
    ) {
      const s = this.scale;
      emitSproutTrail(
        this.companionParticles,
        {
          x: sprout.body.x * s,
          y: sprout.body.y * s,
          w: sprout.w * s,
          h: sprout.h * s,
          vx: sprout.body.vx * s,
          vy: sprout.body.vy * s,
          dashing: sprout.excursion?.kind === 'dash',
          expression: sprout.expression,
        },
        this.time,
        dt * 1000,
        sprout.mode === 'hover',
        this.random,
      );
    }
    this.ripple = Math.max(0, this.ripple - dt * 1000);
    this.host.classList.toggle('has-sun-burst', this.ripple > 0);
    this.particles = paintCompanionParticles(ctx, this.particles, dt * 1000);
    if (ctx) {
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.scale(1 / this.scale, 1 / this.scale);
      for (const item of this.items.values()) {
        if (
          !item.actor ||
          item.away ||
          item.arrival ||
          item.expression === 'sleepy'
        )
          continue;
        const s = this.scale;
        this.flourishes.update(
          this.companionParticles,
          item.body,
          item.actor,
          {
            x: item.body.x * s,
            y: item.body.y * s,
            w: item.w * s,
            h: item.h * s,
            flying:
              item.actor === 'cloud' &&
              item.flying !== false &&
              item.cloud?.mode === 'float',
            expression: item.expression,
            vx: item.body.vx * s,
            vy: item.body.vy * s,
          },
          this.time,
          this.reduced,
        );
      }
      this.companionParticles = paintCompanionParticles(
        ctx,
        this.companionParticles,
        dt * 1000,
      );
      for (const prop of this.items.values()) {
        const flight = prop.levitation,
          shellFlight =
            this.scene === 'beach' &&
            this.activity === 'playing' &&
            prop.id === 'shell' &&
            this.time >= 2200 &&
            this.time < 12800;
        if (!flight && !shellFlight) continue;
        const from = flight?.from ?? 2200,
          until = flight?.until ?? 12800,
          fade = clamp(
            Math.min((this.time - from) / 350, (until - this.time) / 450),
            0,
            1,
          );
        paintSproutControl(
          ctx,
          {
            x: prop.body.x * this.scale,
            y: prop.body.y * this.scale,
            w: prop.w * this.scale,
            h: prop.h * this.scale,
          },
          this.time,
          fade,
          this.reduced,
        );
      }
      if (
        this.scene === 'beach' &&
        this.activity === 'playing' &&
        this.cues.has(21) &&
        this.time < 27400 &&
        sprout
      ) {
        const partner = this.items.get('actor-tide');
        if (partner)
          paintCompanionLink(
            ctx,
            {
              x: sprout.body.x * this.scale,
              y: (sprout.body.y + sprout.h * 0.24) * this.scale,
            },
            {
              x: partner.body.x * this.scale,
              y: (partner.body.y - partner.h * 0.32) * this.scale,
            },
            this.time,
          );
      }
      if (sprout?.arrival)
        paintCompanionArrival(
          ctx,
          {
            x: sprout.body.x * this.scale,
            y: sprout.body.y * this.scale,
            w: sprout.w * this.scale,
            h: sprout.h * this.scale,
          },
          (this.time - sprout.arrival.from) /
            (sprout.arrival.until - sprout.arrival.from),
          this.reduced,
        );
      if (sprout && !sprout.away && !sprout.arrival && !this.reduced) {
        const controlled =
          [...this.items.values()].some((item) => item.levitation) ||
          !!this.burrow?.controls.length ||
          (this.scene === 'beach' &&
            this.activity === 'playing' &&
            this.time >= 2200 &&
            this.time < 27400);
        if (controlled) {
          sprout.orbit ??= { next: 0, until: 0 };
          sprout.orbit.until = Math.max(sprout.orbit.until, this.time + 300);
          sprout.orbit.next = Math.max(sprout.orbit.next, this.time + 4000);
        }
        if (sprout.excursion) {
          ctx.save();
          ctx.scale(this.scale, this.scale);
          paintSproutDash(
            ctx,
            {
              x: sprout.body.x,
              y: sprout.body.y,
              w: sprout.w,
              h: sprout.h,
              expression: sprout.expression,
            },
            sprout.excursion,
            this.time,
            this.reduced,
          );
          ctx.restore();
        }
        sprout.orbit ??= { next: 0, until: 0 };
        paintSproutOrbit(
          ctx,
          {
            x: sprout.body.x * this.scale,
            y: sprout.body.y * this.scale,
            w: sprout.w * this.scale,
            h: sprout.h * this.scale,
            expression: sprout.expression,
          },
          this.time,
          sprout.orbit,
          this.random,
        );
      }
      for (const item of this.burrow?.controls ?? []) {
        paintSproutControl(
          ctx,
          {
            x: item.body.x * this.scale,
            y: item.body.y * this.scale,
            w: item.w * this.scale,
            h: item.h * this.scale,
            angle: item.body.angle,
          },
          this.time,
          1,
          this.reduced,
        );
      }
      ctx.restore();
    } else {
      this.companionParticles = paintCompanionParticles(
        null,
        this.companionParticles,
        dt * 1000,
      );
    }
  }
  dispose() {
    this.sky?.dispose();
    this.pond?.dispose();
    this.up(true);
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.world.onImpact = null;
    this.world.clear();
    this.items.clear();
    this.bodies.clear();
    this.bubbles.clear();
    this.particles = [];
    this.companionParticles = [];
  }
}
