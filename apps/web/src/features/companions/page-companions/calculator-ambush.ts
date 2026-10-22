import type { CompanionKind } from '@snh/contracts/companions';
import { CombatSession } from '../combat/session';
import { combatId, type Combatant } from '../combat/model';
import { paintCompanionCombat } from '../companion-combat-paint';
import type { AuthoredPageEvent, Frame } from './authored-events';
import { eventStage } from './event-stage';
/** Only the entrance is authored. Once provoked, each fighter runs its own brain. */
export class CalculatorAmbush implements AuthoredPageEvent {
  dispose() {
    this.session.stop();
  }
  stage = 'chatting';
  readonly offscreen = new Set<CompanionKind>();
  readonly session = new CombatSession();
  readonly combat = this.session.combat;
  isParalyzed(kind: CompanionKind, now: number) {
    return this.combat.isParalyzed(kind, now);
  }
  finished = false;
  cometDash = false;
  private frame?: Frame;
  private peaceAt?: number;
  private charged = false;
  get replicas() {
    return this.combat.replicas.actors;
  }
  get activeSkills() {
    return [
      ...this.combat.auras.map((a) => a.kind),
      ...(this.combat.meteors.circles.length ? ['meteorstorm'] : []),
      ...(this.combat.starNets.active.length ? ['starnet'] : []),
      ...(this.combat.pulses.casts.length ? ['pulse'] : []),
      ...(this.combat.infernos.active.some((a) => a.phase !== 'ending')
        ? ['inferno']
        : []),
      ...(this.combat.prisms.active.length ? ['prism'] : []),
      ...(this.replicas.length ? ['replicas'] : []),
      ...[...this.combat.calculators.units.values()].flatMap((u) =>
        u.scan ? [u.scan.lock ? 'locked-scan' : 'scan'] : [],
      ),
    ];
  }
  interact(time: number) {
    this.peaceAt ??= time;
    this.session.stop();
    this.offscreen.clear();
  }
  step(f: Frame) {
    this.frame = f;
    const leaf = f.actors.find((a) => a.kind === 'sprout')!,
      star = f.actors.find((a) => a.kind === 'comet')!,
      calc = f.actors.find((a) => a.kind === 'calculator')!;
    if (this.peaceAt !== undefined) {
      this.stage = 'surprised';
      this.cometDash = false;
      for (const a of f.actors)
        if (a.visible) {
          a.expression = 'surprised';
          a.hitUntil = 0;
          a.reactionUntil = f.time + 200;
          if (a.body !== f.held) {
            a.body.vx = a.body.vy = 0;
            a.body.angle *= Math.exp(-f.dt * 6);
            a.body.sync();
          }
        }
      if (f.time - this.peaceAt >= 850) {
        this.finished = true;
        this.stage = 'peaceful';
      }
      return;
    }
    this.offscreen.clear();
    leaf.visible = star.visible = true;
    calc.visible = f.time >= 2700;
    if (f.time < 4600) {
      const stage = eventStage(f.width, f.height);
      this.stage =
        f.time < 2700 ? 'chatting' : f.time < 4050 ? 'arrival' : 'surprised';
      const surprised = f.time >= 4050;
      f.pose(
        leaf,
        f.width * 0.2,
        stage.top + stage.height * 0.22 + Math.sin(f.time * 0.002) * 5,
        surprised
          ? 'surprised'
          : Math.floor(f.time / 700) % 2
            ? 'happy'
            : 'wink',
      );
      f.pose(
        star,
        f.width * 0.32,
        stage.top + stage.height * 0.18 + Math.sin(f.time * 0.003 + 1) * 6,
        surprised
          ? 'surprised'
          : Math.floor(f.time / 900) % 2
            ? 'excited'
            : 'content',
      );
      if (calc.visible) {
        const p = Math.min(1, (f.time - 2700) / 1100),
          e = 1 - (1 - p) ** 3;
        if (p < 1) this.offscreen.add('calculator');
        f.pose(
          calc,
          f.width +
            calc.size * 1.5 +
            (f.width * 0.73 - f.width - calc.size * 1.5) * e,
          stage.top + stage.height * (0.78 - e * 0.16),
          'unimpressed',
        );
        this.combat.calculators.unit({
          ...calc.body,
          kind: 'calculator',
          size: calc.size,
          team: 1,
        });
      }
      return;
    }
    const samples: Combatant[] = f.actors.map((a) => ({
      kind: a.kind,
      visualKey: a.body,
      x: a.body.x,
      y: a.body.y,
      vx: a.body.vx,
      vy: a.body.vy,
      size: a.size,
      contact: a.contact,
      team: a.kind === 'calculator' ? 1 : 0,
    }));
    if (!this.charged) {
      this.charged = true;
      this.combat.request(
        'dash',
        samples.find((a) => a.kind === 'comet')!,
        samples.find((a) => a.kind === 'calculator')!,
        f.time,
      );
    }
    this.stage = 'battling';
    this.cometDash = this.combat.dashes.has('comet');
    this.session.step(
      samples,
      f.time,
      f.dt,
      {
        width: f.width,
        height: f.height,
        project: f.project,
        navigate: f.navigate,
      },
      f.particles,
      f.random,
    );
    for (const sample of samples) {
      const a = f.actors.find((a) => a.kind === sample.kind)!;
      Object.assign(a.body, {
        x: sample.x,
        y: sample.y,
        vx: sample.vx,
        vy: sample.vy,
      });
      a.body.angle = this.session.orient(sample, a.body.angle, f.time, f.dt);
      a.body.sync();
      a.expression = this.combat.feedback(combatId(sample), f.time);
      a.hitUntil = this.combat.flashUntil(combatId(sample));
    }
  }
  paint(
    ctx: CanvasRenderingContext2D,
    time: number,
    foreground?: CanvasRenderingContext2D,
  ) {
    const f = this.frame;
    if (!f) return;
    if (this.peaceAt === undefined)
      paintCompanionCombat(
        ctx,
        this.combat,
        time,
        f.width,
        f.height,
        foreground,
      );
    const calc = f.actors.find((a) => a.kind === 'calculator')!;
    if (
      calc.visible &&
      f.time > 3450 &&
      f.time < 4250 &&
      this.peaceAt === undefined
    ) {
      ctx.save();
      ctx.translate(calc.body.x, calc.body.y - calc.size * 0.8);
      ctx.fillStyle = '#f6fcffff';
      ctx.strokeStyle = '#c3d9ee';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-17, -12, 34, 23, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#456a8a';
      ctx.font = '15px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('...', 0, 3);
      ctx.restore();
    }
  }
}
