import { hoverCalculator } from '../../companions/calculator-behavior';
import {
  emitCompanionHit,
  emitCompanionDeath,
} from '../../companions/companion-reactions';
import { companionAttributes } from '@snh/contracts/entity-attributes';
import { calculatorReaction } from '../../companions/calculator-reaction';
import { syncCalculatorWeapon } from '../../companions/calculator-weapon';
import {
  driveCompanionRoll,
  isRollingCompanion,
} from '../../companions/companion-locomotion.js';
import { Physics } from './physics.js';
import { CometFlight } from '../../companions/comet-behavior';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
} from '../../companions/cloud-behavior';
import { FloatingOpening } from './floating-opening.js';
import { companionCatalog, companionSize } from '@snh/contracts/companions';
import { workshopLines } from '../scene-dialogue';
import {
  CompanionChatter,
  companionCanSpeak,
} from '../../companions/companion-dialogue';
import {
  bindSpeechBubble,
  paintSpeechBubble,
} from '../../companions/dialogue-layout';
import {
  startSproutDash,
  chooseSproutExcursion,
  advanceSproutExcursion,
} from '../../companions/sprout-behavior';
import {
  emitCompanionAccent,
  emitSproutTrail,
  paintCompanionParticles,
  paintSproutOrbit,
  paintSproutDash,
  CompanionFlourishes,
} from '../../companions/companion-effects';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class WorkshopActorWorld {
  constructor(game) {
    this.game = game;
    this.random = game.random ?? (() => Math.random());
    this.started = game.time;
    this.nodes = new Map();
    this.bubbles = new Map();
    this.actors = [];
    this.particles = [];
    this.flourishes = new CompanionFlourishes();
    this.cometFlight = new CometFlight();
    this.cues = new Set();
    this.chatter = new CompanionChatter();
    this.lastView = '';
    this.nextView = 0;
    this.lastDraw = game.time;
    this.interrupted = false;
    this.welcome = game.preset === 'welcome';
    this.entry = game.preset === 'entry';
    this.introDone = this.entry;
    this.balloon = [...game.entities.values()].find(
      (e) => e.villagePart === 'balloon',
    );
    game.companionRoster.insideKinds.forEach((kind, n) =>
      this.spawnActor(kind, n),
    );
    if (game.preset === 'space') this.opening = new FloatingOpening(this);
    this.publish(true);
  }
  /** Scene entry and preview respawns use the same entity creation and attributes. */
  spawnActor(kind, n = 0, fromAbove = false) {
    if (
      this.entry &&
      kind === 'moss' &&
      this.game.settings.entryMushroom === false
    )
      return false;
    if (
      this.actors.some(
        (e) => e.actorKind === kind && this.game.entities.has(e.id),
      )
    )
      return false;
    const game = this.game,
      size = this.actorSize();
    const instance = game.companionRoster.get(kind);
    if (instance.placement !== 'inside') return;
    const w = Math.min(
        companionSize(kind, size),
        game.actorSpawns?.[n]?.maxWidth ?? Infinity,
      ),
      h = w * 1.1,
      x =
        game.actorSpawns?.[n]?.x ??
        game.W *
          (this.entry
            ? 0.71
            : this.welcome
              ? [0.29, 0.28, 0.6, 0.93, 0.09, 0.66, 0.39][n]
              : game.preset === 'castle'
                ? [0.46, 0.54][n]
                : game.preset === 'carnival'
                  ? [0.1, 0.1 + (size * 1.2) / game.W][n]
                  : [0.1, 0.91][n]),
      radius = w * 0.34,
      y =
        this.welcome && kind === 'sprout'
          ? game.H * 0.43
          : (game.actorSpawns?.[n]?.floor ?? this.space().floor) - radius;
    const body = Physics.Body.circle(x, y, radius, {
        density: this.entry ? 2.6 : 1.05,
      }),
      e = game.addRigid(body, 'rubber', {
        color: companionCatalog[kind].color,
        hp: companionAttributes[kind].hp,
        maxHp: companionAttributes[kind].hp,
        actorKind: kind,
        workshopActor: true,
        face: false,
        ttl: Infinity,
      });
    if (!e) return false;
    body.bounce = 0.24;
    body.friction = 0.4;
    e.actor = {
      instance,
      cloud: kind === 'cloud' ? cloudMotion(x, y) : undefined,
      kind,
      w,
      h,
      homeX: x,
      homeY: y,
      homeFloor: game.actorSpawns?.[n]?.floor,
      maxWidthRatio: game.actorSpawns?.[n]?.maxWidth / game.W,
      expression: instance.expression,
      entryMode: 'bounce',
      entryDirection: x < game.W / 2 ? 1 : -1,
      tone: instance.tone,
      nextHop: game.time + 1 + n * 0.55,
      nextChoice: game.time + (this.entry ? 1 + this.random() : 12 + n * 2),
      nextAccent: game.time + 4 + n,
      hitUntil: 0,
      speechUntil: 0,
      hoverUntil: 0,
    };
    this.actors.push(e);
    if (fromAbove) {
      const e = this.actors[this.actors.length - 1];
      e.body.x = game.W * (0.2 + this.random() * 0.6);
      e.body.y = game.world.ceiling + e.body.circle + 2;
      e.body.sync();
    }
    this.publish(true);
    return true;
  }
  space() {
    const g = this.game;
    return {
      width: g.W,
      height: g.H,
      floor: g.H - g.world.floorInset - 1,
      gravity: Math.max(100, Math.abs(g.world.gravity)),
    };
  }
  actorSize() {
    const g = this.game;
    return g.preset === 'entry'
      ? Math.min(46, Math.max(28, g.H * 0.36), g.H - 10, g.W * 0.42)
      : clamp(Math.min(g.W / 17, g.H / 9), 24, 48);
  }
  speak(e, text) {
    const g = this.game;
    if (
      !e ||
      !companionCanSpeak(e.actorKind) ||
      !g.entities.has(e.id) ||
      this.actors.some((a) => a.actor.speechUntil > g.time)
    )
      return;
    e.actor.bubble = text;
    e.actor.speechUntil = g.time + 2.4;
    this.publish(true);
  }
  cue(id, at, action) {
    if (!this.cues.has(id) && this.game.time - this.started >= at) {
      this.cues.add(id);
      action();
    }
  }
  interact(e, trigger) {
    if (e.actor.cloud) wakeCloud(e.actor.cloud, this.game.time * 1000);
    if (this.welcome && !this.introDone && e.actorKind === 'sprout') {
      this.interrupted = true;
      this.introDone = true;
      e.actor.excursion = undefined;
    }
    e.actor.landing = undefined;
    if (this.opening && !this.opening.finished && trigger !== 'collision')
      this.opening.stop();
    if (
      ['entry', 'welcome', 'jelly', 'balls', 'castle', 'clay'].includes(
        this.game.preset,
      )
    )
      return;
    if (trigger === 'collision') return;
    const text = this.chatter.choose(
      trigger,
      this.game.time * 1000,
      this.random,
      e.actorKind,
    );
    if (text) this.speak(e, text[this.game.settings.locale || 'zh']);
  }
  stepEntryActor(e, grounded, time, dt) {
    const { body: b, actor: a } = e,
      g = this.game;
    const supported = grounded || b.sleeping || Math.abs(b.vy) < 8;
    if (time >= a.nextChoice) {
      const roll = this.random();
      a.entryMode = roll < 0.48 ? 'rush' : roll < 0.78 ? 'bounce' : 'watch';
      const toys = [...g.entities.values()].filter(
        (toy) => !toy.workshopActor && !toy.bomb,
      );
      const target = toys[Math.floor(this.random() * toys.length)];
      a.entryDirection =
        b.x < a.w
          ? 1
          : b.x > g.W - a.w
            ? -1
            : target && Math.abs(target.body.x - b.x) > a.w * 0.4
              ? Math.sign(target.body.x - b.x)
              : this.random() < 0.5
                ? -1
                : 1;
      a.entrySpeed = (130 + this.random() * 110) * Math.min(1.25, g.W / 280);
      a.entryUntil = time + 0.45 + this.random() * 0.65;
      a.nextChoice = time + 1.25 + this.random() * 2.25;
      a.nextHop = Math.min(a.nextHop, time + this.random() * 0.3);
    }
    if (a.entryMode === 'rush' && time < a.entryUntil) {
      b.wake();
      if (b.x < b.circle + 4) a.entryDirection = 1;
      else if (b.x > g.W - b.circle - 4) a.entryDirection = -1;
      b.vx += (a.entryDirection * a.entrySpeed - b.vx) * Math.min(1, dt * 10);
      a.expression = 'happy';
    } else if (a.entryMode === 'watch') {
      if (grounded) b.vx *= Math.max(0, 1 - dt * 5);
      a.expression = 'looking';
    }
    if (supported && time >= a.nextHop && a.entryMode !== 'watch') {
      b.wake();
      b.vy = -Math.min(g.H * (1.45 + this.random() * 0.8), 225);
      b.vx += a.entryDirection * (25 + this.random() * 60);
      a.nextHop =
        time +
        (a.entryMode === 'bounce'
          ? 0.32 + this.random() * 0.45
          : 0.8 + this.random() * 0.9);
      a.expression = this.random() < 0.2 ? 'surprised' : 'happy';
    }
  }
  beforeStep(dt) {
    const g = this.game,
      time = g.time,
      elapsed = time - this.started,
      held = new Set([...g.grips.values()].map((v) => v.entity.id)),
      locale = g.settings.locale || 'zh';
    this.actors = this.actors.filter((e) => g.entities.has(e.id));
    this.opening?.step(elapsed, dt);
    if (!this.introDone) {
      const lines = workshopLines[g.preset] || [];
      if (this.welcome) {
        const sprout = this.actors.find((e) => e.actorKind === 'sprout');
        if (!sprout) this.introDone = true;
        else if (held.has(sprout.id)) {
          this.interact(sprout, 'grab');
        } else {
          this.cue(0, 0.8, () => this.speak(sprout, lines[0][locale]));
          this.cue(3, 4.3, () => {
            if (!this.balloon || !g.entities.has(this.balloon.id)) {
              this.introDone = true;
              return;
            }
            const b = this.balloon.body;
            sprout.actor.excursion = startSproutDash(
              sprout.body,
              { x: b.x + sprout.actor.w * 0.5, y: b.y },
              time * 1000,
              1300,
            );
            sprout.actor.dashTarget = this.balloon.id;
            g.fx.ring(
              sprout.body.x,
              sprout.body.y,
              '#b8f9df',
              sprout.actor.w * 0.7,
            );
          });
          if (elapsed > 6.4) this.introDone = true;
        }
      } else {
        lines.forEach((line, n) =>
          this.cue(n, n ? 3.85 : 1.1, () =>
            this.speak(this.actors[n] || this.actors[0], line[locale]),
          ),
        );
        if (elapsed > 7) this.introDone = true;
      }
    }
    for (const e of this.actors) {
      const a = e.actor,
        b = e.body,
        grounded = b.y + b.circle >= (a.homeFloor ?? this.space().floor) - 3,
        heldNow = held.has(e.id),
        previous = a.held;
      a.held = heldNow;
      if (heldNow) {
        if (!previous) this.interact(e, 'grab');
        a.excursion = undefined;
        a.expression = Math.abs(b.omega) > 5 ? 'dizzy' : 'surprised';
        continue;
      }
      if (a.kind === 'calculator') {
        hoverCalculator(b, dt, g.world.gravity, time * 1000);
        a.expression = calculatorReaction(b).active(time * 1000)
          ? 'crying'
          : 'unimpressed';
        continue;
      }
      if (a.speechUntil <= time) a.bubble = undefined;
      if (a.scriptPose) {
        const pose = a.scriptPose;
        b.wake();
        b.vx += ((pose.x - b.x) * 8 - b.vx) * Math.min(1, dt * 12);
        b.vy += ((pose.y - b.y) * 8 - b.vy) * Math.min(1, dt * 12);
        b.force(-g.world.gravityX * b.mass, -g.world.gravity * b.mass);
        b.omega += (-b.angle * 8 - b.omega * 4) * dt;
        a.expression = pose.expression;
        continue;
      }
      if (a.scatterUntil > time) {
        if (time >= a.scatterNext) {
          const angle = this.random() * Math.PI * 2;
          const speed = (110 + this.random() * 95) * Math.max(0.65, a.w / 48);
          b.vx = Math.cos(angle) * speed;
          b.vy = Math.sin(angle) * speed;
          a.scatterNext = time + 0.45 + this.random() * 0.5;
        }
        b.force(-g.world.gravityX * b.mass, -g.world.gravity * b.mass);
        b.omega += (-b.angle * 6 - b.omega * 3) * dt;
        continue;
      }
      let flight = false,
        hover = false;
      if (a.kind === 'sprout') {
        if (this.welcome && !this.introDone && !a.excursion) {
          flight = hover = true;
          const targetY = a.homeY + Math.sin(time * 1.8) * 4;
          b.vy += (targetY - b.y) * dt * 12 - b.vy * dt * 5;
          b.vx += (a.homeX - b.x) * dt * 7 - b.vx * dt * 4;
          a.expression = 'looking';
        }
        if (this.introDone && time > a.nextChoice && !a.excursion) {
          a.excursion = chooseSproutExcursion(
            { x: b.x, y: b.y, w: a.w },
            time * 1000,
            this.space(),
            this.random,
          );
          a.nextChoice = time + 9 + this.random() * 8;
          if (!a.excursion && this.random() < 0.4) {
            a.hoverUntil = time + 3 + this.random() * 3;
            a.homeY = g.H * (0.25 + this.random() * 0.3);
            a.homeX = g.W * (0.18 + this.random() * 0.64);
          }
        }
        if (a.excursion) {
          const motion = advanceSproutExcursion(
            a.excursion,
            b,
            time * 1000,
            dt,
            this.space(),
          );
          if (motion) {
            flight = motion.levitating;
            hover = motion.hovering;
            a.expression = motion.expression;
            const target = g.entities.get(a.dashTarget);
            if (
              target &&
              a.excursion.kind === 'dash' &&
              Math.hypot(b.x - target.body.x, b.y - target.body.y) <
                b.circle + target.body.visualMetrics().r * 0.48 + 9
            ) {
              g.releaseKit(target.structure);
              g.damage(
                target,
                target.hp + 2,
                { x: target.body.x, y: target.body.y },
                'dash',
              );
              a.dashTarget = null;
              a.excursion = undefined;
              b.vx *= 0.12;
              b.vy *= 0.12;
              a.hoverUntil = time + 1.1;
              a.homeX = b.x;
              a.homeY = b.y;
              a.landing = {
                from: time + 1.1,
                until: time + 3.8,
                x: b.x,
                y: b.y,
              };
              this.cues.add('balloon-broken');
            }
          } else {
            a.excursion = undefined;
            a.nextChoice = time + 7 + this.random() * 6;
          }
        } else if (a.hoverUntil > time) {
          flight = hover = true;
          b.vx += (a.homeX - b.x) * dt * 12 - b.vx * dt * 5;
          b.vy +=
            (a.homeY + Math.sin(time * 2) * 5 - b.y) * dt * 14 - b.vy * dt * 5;
          a.expression = 'looking';
        }
        if (a.landing && time >= a.landing.from) {
          const t = clamp(
              (time - a.landing.from) / (a.landing.until - a.landing.from),
              0,
              1,
            ),
            ease = t * t * (3 - 2 * t),
            x = a.landing.x + (g.W * 0.3 - a.landing.x) * ease,
            y = a.landing.y + (g.H - 16 - b.circle - a.landing.y) * ease;
          flight = true;
          hover = false;
          b.vx += ((x - b.x) * 7 - b.vx) * Math.min(1, dt * 12);
          b.vy += ((y - b.y) * 7 - b.vy) * Math.min(1, dt * 12);
          a.expression = 'flying';
          if (
            t >= 1 &&
            Math.hypot(b.x - g.W * 0.3, b.y - (g.H - 16 - b.circle)) < 12
          ) {
            a.landing = undefined;
            a.homeX = g.W * 0.3;
            a.nextChoice = time + 8;
            flight = false;
            b.vy = Math.min(25, b.vy);
          }
        }
      }
      if (a.kind === 'cloud' && !this.welcome) {
        flight = hover = true;
        chooseCloudMotion(a.cloud, time * 1000, g.W, g.H, this.random);
        if (a.cloud.mode === 'sleep') {
          b.vx *= Math.exp(-dt * 6);
          b.vy *= Math.exp(-dt * 6);
          a.expression = 'sleepy';
        } else {
          steerCloud(b, a.cloud, time * 1000, dt);
          a.expression = 'content';
        }
      }
      if (a.kind === 'comet') {
        flight = true;
        a.expression = this.cometFlight.update(
          b,
          a.w,
          time * 1000,
          dt,
          { width: g.W, height: g.H, floor: g.H - 16 },
          this.particles,
          this.random,
        );
      }
      if (flight) {
        b.force(-g.world.gravityX * b.mass, -g.world.gravity * b.mass);
        if (a.kind === 'sprout')
          emitSproutTrail(
            this.particles,
            {
              x: b.x,
              y: b.y,
              vx: b.vx,
              vy: b.vy,
              w: a.w,
              h: a.h,
              dashing: a.excursion?.kind === 'dash',
              expression: a.expression,
            },
            time * 1000,
            dt * 1000,
            hover,
            this.random,
          );
      } else if (this.entry) {
        this.stepEntryActor(e, grounded, time, dt);
      } else if (grounded && time > a.nextHop) {
        b.wake();
        b.vy =
          -(this.welcome
            ? 200 + this.random() * 55
            : g.preset === 'castle'
              ? 50 + this.random() * 15
              : 100 + this.random() * 35) * Math.max(0.65, a.w / 48);
        b.vx += clamp(a.homeX - b.x, -25, 25) * 0.4;
        if (isRollingCompanion(a.kind)) {
          b.vy = 0;
          b.vx += (this.random() < 0.5 ? -1 : 1) * 65;
        }
        a.nextHop =
          time +
          (this.welcome
            ? 0.7 + this.random() * 1.6
            : 1.3 + this.random() * 2.8);
        a.expression = this.random() < 0.4 ? 'happy' : 'idle';
      }
      if (!flight && grounded && time > a.nextAccent) {
        a.nextAccent = time + 5 + this.random() * 7;
        emitCompanionAccent(
          this.particles,
          a.kind,
          { x: b.x, y: b.y, w: a.w, h: a.h, expression: a.expression },
          a.w / 65,
          this.random,
        );
      }
      if (isRollingCompanion(a.kind)) driveCompanionRoll(b, dt);
      else b.omega += (-b.angle * 7 - b.omega * 3) * dt;
      if (time < a.hitUntil) a.expression = 'hurt';
      else if (!this.entry && !flight && time > a.nextHop - 0.5)
        a.expression = 'idle';
      if (a.kind === 'sprout') a.tone = Math.floor(time / 14) % 5;
    }
    if (time >= this.nextView) {
      this.nextView = time + 0.14;
      this.publish();
    }
  }
  publish(force = false) {
    const view = this.actors
        .filter((e) => this.game.entities.has(e.id))
        .map((e) => ({
          id: e.id,
          companionId: this.game.companionRoster.get(e.actorKind).id,
          kind: e.actorKind,
          w: e.actor.w,
          h: e.actor.h,
          expression: e.actor.expression,
          tone: e.actor.tone,
          bubble: e.actor.bubble,
        })),
      signature = JSON.stringify(view);
    if (force || signature !== this.lastView) {
      this.lastView = signature;
      this.game.settings.onActors?.(view);
    }
  }
  draw(ctx) {
    const g = this.game,
      dt = Math.min(50, Math.max(0, (g.time - this.lastDraw) * 1000));
    this.lastDraw = g.time;
    for (const e of this.actors) {
      const b = e.body,
        a = e.actor;
      if (a.expression === 'sleepy') continue;
      this.flourishes.update(
        this.particles,
        b,
        a.kind,
        {
          x: b.x,
          y: b.y,
          w: a.w,
          h: a.h,
          flying: a.cloud?.mode === 'float',
          expression: a.expression,
          vx: b.vx,
          vy: b.vy,
        },
        g.time * 1000,
        this.random,
      );
    }
    const limit = Math.min(g.limits.particles, g.settings.lowPower ? 70 : 140);
    if (this.particles.length > limit)
      this.particles.splice(0, this.particles.length - limit);
    this.particles = paintCompanionParticles(ctx, this.particles, dt);
    const boxes = this.actors.map((e) => ({
      x: e.body.x,
      y: e.body.y - e.actor.h * 0.12,
      w: e.actor.w,
      h: e.actor.h,
      angle: e.body.angle,
    }));
    for (const e of this.actors) {
      const b = e.body,
        a = e.actor,
        node = this.nodes.get(e.id);
      if (node) this.positionNode(e, node);
      if (a.excursion)
        paintSproutDash(
          ctx,
          { x: b.x, y: b.y, w: a.w, h: a.h, expression: a.expression },
          a.excursion,
          g.time * 1000,
        );
      if (a.kind === 'sprout' && a.excursion?.kind !== 'dash') {
        a.orbit ??= { next: g.time * 1000 + 18000, until: 0 };
        paintSproutOrbit(
          ctx,
          { x: b.x, y: b.y, w: a.w, h: a.h, expression: a.expression },
          g.time * 1000,
          a.orbit,
          this.random,
        );
      }
      const bubble = this.bubbles.get(e.id);
      if (bubble && a.bubble)
        paintSpeechBubble(
          bubble,
          boxes.find((_, n) => this.actors[n] === e),
          boxes,
          g.W,
          g.H,
          g.time * 1000,
        );
    }
  }
  positionNode(e, node) {
    const b = e.body,
      a = e.actor,
      time = this.game.time,
      charging =
        a.excursion?.kind === 'dash' &&
        (time * 1000 - a.excursion.start) /
          (a.excursion.end - a.excursion.start) <
          0.32,
      speed = Math.min(0.12, Math.abs(b.vy) / 1800),
      sx = charging ? 1.1 : 1 - speed * 0.4,
      sy = charging ? 0.86 : 1 + speed;
    node.style.transform = `translate3d(${(b.x - a.w / 2).toFixed(2)}px,${(b.y - a.w * 0.62).toFixed(2)}px,0) rotate(${b.angle.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    node.classList.toggle('is-hit', time < a.hitUntil);
    if (a.kind === 'calculator')
      syncCalculatorWeapon(node, b, time * 1000, b.angle);
    node.dataset.hp = e.hp.toFixed(1);
  }
  bind(id, node) {
    if (node) {
      this.nodes.set(id, node);
      const e = this.actors.find((e) => e.id === id);
      if (e) this.positionNode(e, node);
    } else this.nodes.delete(id);
  }
  bindBubble(id, node) {
    if (node) {
      const bubble = bindSpeechBubble(node, 1, this.game.W);
      this.bubbles.set(id, bubble);
      const boxes = this.actors.map((e) => ({
          x: e.body.x,
          y: e.body.y - e.actor.h * 0.12,
          w: e.actor.w,
          h: e.actor.h,
          angle: e.body.angle,
        })),
        index = this.actors.findIndex((e) => e.id === id);
      if (index >= 0)
        paintSpeechBubble(
          bubble,
          boxes[index],
          boxes,
          this.game.W,
          this.game.H,
          this.game.time * 1000,
        );
    } else this.bubbles.delete(id);
  }
  nudge(id, key) {
    const e = this.game.entities.get(id);
    if (!e?.workshopActor) return;
    this.interact(e, 'grab');
    e.body.impulse(
      key === 'ArrowLeft' ? -65 : key === 'ArrowRight' ? 65 : 0,
      -130,
    );
  }
  wakeOnImpact(a, b, speed) {
    if (speed < 35) return;
    for (const body of [a, b]) {
      const actor = body.entity?.actor;
      if (actor?.cloud) wakeCloud(actor.cloud, this.game.time * 1000);
    }
  }
  protectsScenery(target, source) {
    const actor = source.entity?.actor;
    return (
      target.entity?.sceneAnchored &&
      actor &&
      !(actor.userThrowUntil > this.game.time) &&
      ![...this.game.grips.values()].some(
        (grip) => grip.entity === source.entity,
      )
    );
  }
  canHurt(e) {
    return this.game.time - (e.lastActorHit ?? -10) >= 0.14;
  }
  // Called only after the world's damage authority accepts the hit.
  hurt(e, point, source = 'hammer') {
    const g = this.game;
    e.lastActorHit = g.time;
    if (e.actorKind === 'calculator')
      calculatorReaction(e.body).hit(g.time * 1000);
    const feedback = emitCompanionHit(
      this.particles,
      e.actorKind,
      { ...point, w: e.actor.w, h: e.actor.h, color: e.color },
      g.time * 1000,
      this.random,
    );
    e.actor.hitUntil = feedback.flashUntil / 1000;
    e.actor.excursion = undefined;
    this.interact(e, source === 'collision' ? 'collision' : 'hurt');
    return true;
  }
  burst(e) {
    emitCompanionDeath(
      this.particles,
      e.actorKind,
      { ...e.body, w: e.actor.w, h: e.actor.h, color: e.color },
      this.random,
    );
    this.game.fx.ring(e.body.x, e.body.y, e.color, e.actor.w * 0.9);
    this.game.remove(e);
  }
  resize(oldW, oldH) {
    const g = this.game;
    this.opening?.stop();
    for (const e of this.actors) {
      const a = e.actor,
        w = Math.min(
          companionSize(a.kind, this.actorSize()),
          Number.isFinite(a.maxWidthRatio) ? a.maxWidthRatio * g.W : Infinity,
        );
      e.body.scale(w / a.w);
      a.w = w;
      a.h = w * 1.1;
      a.homeX *= g.W / oldW;
      a.homeY *= g.H / oldH;
      if (a.homeFloor !== undefined) a.homeFloor *= g.H / oldH;
      a.excursion = undefined;
      g.world.contain(e.body);
    }
    this.publish(true);
  }
  dispose() {
    this.opening?.stop();
    this.nodes.clear();
    this.bubbles.clear();
    this.particles = [];
  }
}
