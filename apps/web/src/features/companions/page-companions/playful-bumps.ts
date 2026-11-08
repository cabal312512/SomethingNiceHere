import type { CompanionKind } from '@snh/contracts/companions';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { PageActor } from './world';
import type { PairSeat } from './card-geometry';
import { lookAt } from './event-gaze';
import { emitCompanionBurst } from '../companion-effects';
import type { CompanionExpression } from '../companion-expressions';

const fireHitFaces = ['excited', 'wink'] as const;
const stoneHitFaces = ['surprised', 'excited', 'dizzy'] as const;

/** Each hop is ballistic: recoil, land, catch a breath, then jump toward each other again. */
export class PlayfulBumps implements AuthoredPageEvent {
  stage = 'waiting-for-card';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  readonly preserveMomentumOnFinish = true;
  finished = false;
  private seat?: PairSeat;
  private seatedAt?: number;
  private frame?: Frame;
  private airborne = false;
  private collided = false;
  private readyAt?: number;
  private annoyedUntil = 0;
  private hitFaceUntil = 0;
  private fireHitFace: CompanionExpression = 'excited';
  private stoneHitFace: CompanionExpression = 'surprised';
  private impacts = 0;
  private layoutVersion = -1;

  interact() {
    this.finish();
  }
  private finish() {
    this.stage = 'released';
    this.finished = true;
    for (const a of this.frame?.actors ?? []) a.gaze = undefined;
  }
  impact(a: PageActor, b: PageActor, speed: number, time: number) {
    if (
      this.stage !== 'bumping' ||
      !this.airborne ||
      this.collided ||
      speed < 75 ||
      !this.frame
    )
      return;
    if (
      !['ember', 'pebble'].includes(a.kind) ||
      !['ember', 'pebble'].includes(b.kind)
    )
      return;
    const f = this.frame;
    this.collided = true;
    this.impacts++;
    this.hitFaceUntil = time + 180;
    this.fireHitFace = fireHitFaces[(this.impacts - 1) % fireHitFaces.length]!;
    this.stoneHitFace =
      stoneHitFaces[(this.impacts - 1) % stoneHitFaces.length]!;
    const fire = f.actors.find((actor) => actor.kind === 'ember')!;
    const stone = f.actors.find((actor) => actor.kind === 'pebble')!;
    const scale = fire.size / 48;
    const strong = this.impacts >= 3 && f.random() < 0.09;
    const force =
      (strong ? 690 + f.random() * 190 : 100 + f.random() * 65) * scale;
    const direction = fire.body.x <= stone.body.x ? 1 : -1;
    // A short outward kick, followed by unsteered gravity, makes contact readable.
    fire.body.vx = -direction * force;
    stone.body.vx = direction * force * (0.88 + f.random() * 0.24);
    fire.body.vy = -(85 + f.random() * 60) * scale;
    stone.body.vy = -(80 + f.random() * 65) * scale;
    fire.body.omega = -direction * (3 + f.random() * 3.5);
    stone.body.omega = direction * (2.5 + f.random() * 4);
    this.annoyedUntil = f.random() < 0.55 ? time + 800 + f.random() * 650 : 0;
    emitCompanionBurst(
      f.particles,
      (fire.body.x + stone.body.x) / 2,
      (fire.body.y + stone.body.y) / 2,
      '#fff2c2',
      9,
      0.8,
      f.random,
    );
  }
  private grounded(actor: PageActor) {
    return (
      Math.abs(actor.body.y + actor.body.circle - this.seat!.y) < 2 &&
      Math.abs(actor.body.vy) < 30
    );
  }
  private launch(f: Frame, fire: PageActor, stone: PageActor) {
    const gap = Math.abs(fire.body.x - stone.body.x);
    const direction = fire.body.x <= stone.body.x ? 1 : -1;
    const flight =
      0.22 + f.random() * 0.09 + Math.min(0.09, (gap / fire.size) * 0.012);
    const middle =
      (fire.body.x + stone.body.x) / 2 + (f.random() - 0.5) * fire.size * 0.25;
    const contactY =
      Math.min(fire.body.y, stone.body.y) - f.gravity * flight * flight * 0.5;
    const separation = (fire.body.circle + stone.body.circle) * 0.46;
    for (const a of [fire, stone]) {
      const side = a === fire ? -direction : direction;
      a.body.vx = ((middle + side * separation - a.body.x) / flight) * 1.02;
      a.body.vy =
        (contactY - a.body.y - f.gravity * flight * flight * 0.5) / flight;
      a.body.omega = -side * (0.4 + f.random() * 0.6);
      a.body.wake();
    }
    this.airborne = true;
    this.collided = false;
    this.readyAt = undefined;
  }
  step(f: Frame) {
    this.frame = f;
    const fire = f.actors.find((a) => a.kind === 'ember')!;
    const stone = f.actors.find((a) => a.kind === 'pebble')!;
    if (!this.seat || f.layoutVersion !== this.layoutVersion) {
      const next = f.pairSeat(fire.size * 5, fire.size * 1.2, this.seat);
      this.layoutVersion = f.layoutVersion;
      if (
        this.stage === 'bumping' &&
        (!next.support ||
          Math.hypot(next.x - this.seat!.x, next.y - this.seat!.y) > fire.size)
      ) {
        this.finish();
        return;
      }
      this.seat = next;
    }
    if (!this.seat.support) {
      fire.visible = stone.visible = false;
      this.seatedAt = undefined;
      return;
    }
    fire.visible = stone.visible = true;
    this.seatedAt ??= f.time;
    if (f.time - this.seatedAt < 1250) {
      this.stage = 'glancing';
      for (const [index, a] of [fire, stone].entries()) {
        f.pose(
          a,
          this.seat.x + (index ? 1 : -1) * fire.size * 0.9,
          this.seat.y - a.body.circle,
          index ? 'looking' : 'happy',
        );
        a.body.vx = a.body.vy = a.body.angle = a.body.omega = 0;
        a.body.sync();
      }
      lookAt(fire, stone.body);
      lookAt(stone, fire.body);
      return;
    }
    const launching = this.stage !== 'bumping';
    this.stage = 'bumping';
    if (launching) this.launch(f, fire, stone);
    else {
      const bothLanded = this.grounded(fire) && this.grounded(stone);
      if (bothLanded) {
        if (this.airborne) {
          this.airborne = false;
          this.readyAt = f.time + 140 + f.random() * 170;
        }
        if (this.readyAt !== undefined && f.time >= this.readyAt)
          this.launch(f, fire, stone);
      }
      // Only the ledge supplies braking and recovery. Airborne actors keep their momentum.
      for (const a of [fire, stone])
        if (this.grounded(a)) {
          a.body.vx *= Math.exp(-f.dt * 19);
          const upright = Math.atan2(
            Math.sin(a.body.angle),
            Math.cos(a.body.angle),
          );
          a.body.omega += (-upright * 65 - a.body.omega * 13) * f.dt;
          a.body.wake();
        }
    }
    for (const a of [fire, stone]) {
      if (this.airborne) a.gaze = undefined;
      else lookAt(a, a === fire ? stone.body : fire.body);
    }
    f.physicsStep(f.dt);
    fire.expression = f.time < this.hitFaceUntil ? this.fireHitFace : 'happy';
    stone.expression =
      f.time < this.hitFaceUntil
        ? this.stoneHitFace
        : f.time < this.annoyedUntil
          ? 'unimpressed'
          : this.airborne
            ? 'determined'
            : 'looking';
    const distance = Math.hypot(
      fire.body.x - stone.body.x,
      fire.body.y - stone.body.y,
    );
    if (
      distance > Math.max(fire.size * 6.5, Math.min(f.width * 0.45, 180)) ||
      [fire, stone].some((a) => a.body.y > this.seat!.y + a.size * 1.8)
    )
      this.finish();
  }
  paint() {}
}
