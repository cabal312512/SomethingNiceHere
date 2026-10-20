import { objectHealth } from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
/** Two physical grips stretch one jelly, then split that same surface into two playable halves. */
export class FloatingOpening {
  constructor(actors) {
    this.world = actors;
    this.game = actors.game;
    this.target = [...this.game.entities.values()].find(
      (e) => e.sceneToy === 'moon',
    );
    this.finished = false;
    if (this.target) {
      const soft = this.target.soft;
      this.origin = { x: soft.center.x, y: soft.center.y };
      this.outline = soft.nodes.map((node) => ({
        x: node.x - this.origin.x,
        y: node.y - this.origin.y,
      }));
      soft.setKinematic(true);
    }
    this.roles = actors.actors.slice(0, 2).map((e, n) => ({
      e,
      sign: n ? 1 : -1,
      from: { x: e.body.x, y: e.body.y },
      group: e.body.group,
    }));
    this.keys = ['opening:left', 'opening:right'];
  }
  stop() {
    this.target?.soft.setKinematic(false);
    for (const key of this.keys) this.game.grips.delete(key);
    for (const role of this.roles) {
      role.e.body.group = role.group;
      delete role.e.actor.scriptPose;
    }
    this.finished = true;
    this.world.introDone = true;
  }
  step(elapsed) {
    if (this.finished) return;
    const g = this.game,
      target = this.target;
    if (
      !target ||
      !g.entities.has(target.id) ||
      this.roles.some((r) => !g.entities.has(r.e.id)) ||
      [...g.grips.values()].some(
        (v) =>
          !v.opening &&
          (v.entity === target || this.roles.some((r) => r.e === v.entity)),
      )
    ) {
      this.stop();
      return;
    }
    if (elapsed < 0.25) return;
    const s = target.soft,
      center = this.origin,
      radius = s.radius,
      approach = ease((elapsed - 0.25) / 1.7),
      pull = ease((elapsed - 3.85) / 1.65),
      spread = radius * (0.9 + pull * 0.3);
    // The performance is a bounded deformation around a fixed center. User grabs
    // cancel it and immediately hand the same body back to the ordinary solver.
    s.center.x = center.x;
    s.center.y = center.y;
    s.center.sync();
    s.nodes.forEach((node, n) => {
      const point = this.outline[n];
      node.x = center.x + point.x * (1 + pull * 0.3);
      node.y = center.y + point.y / (1 + pull * 0.12);
      node.sync();
    });
    for (const role of this.roles) {
      const e = role.e,
        b = e.body,
        x = center.x + role.sign * (spread + b.circle * 0.85),
        y = center.y;
      e.body.group = s.id;
      e.actor.scriptPose = {
        x: role.from.x + (x - role.from.x) * approach,
        y: role.from.y + (y - role.from.y) * approach,
        expression: pull > 0 ? 'determined' : 'flying',
      };
      if (elapsed > 2) {
        role.node ??= s.nodes.reduce((best, node) =>
          role.sign < 0
            ? node.x < best.x
              ? node
              : best
            : node.x > best.x
              ? node
              : best,
        );
        let grip = g.grips.get(this.keys[role.sign < 0 ? 0 : 1]);
        if (!grip) {
          const p = { x: role.node.x, y: role.node.y };
          grip = {
            entity: target,
            origin: { ...p },
            target: { ...p },
            lastTarget: { ...p },
            velocity: { x: 0, y: 0 },
            weights: [{ body: role.node, w: 1 }],
            opening: true,
          };
          g.grips.set(this.keys[role.sign < 0 ? 0 : 1], grip);
        }
        grip.target = { x: role.node.x, y: role.node.y };
      }
    }
    if (elapsed > 5.65) {
      const poly = g.polygon(target),
        points = Physics.split(
          poly,
          { x: center.x, y: center.y - radius * 3 },
          { x: center.x, y: center.y + radius * 3 },
          50,
        );
      if (!points) {
        this.stop();
        return;
      }
      const prepared = points.map((part) => {
        const sign = Math.sign(Physics.centroid(part).x - center.x) || 1;
        const poly = part.map((point) => ({
          x: point.x + sign * 3,
          y: point.y,
        }));
        return { poly, sign, soft: new Physics.SoftBody(poly) };
      });
      if (
        !g.budget.fits({
          entities: 1,
          softBodies: 1,
          bodies:
            prepared.reduce((sum, part) => sum + part.soft.bodies.length, 0) -
            s.bodies.length,
        })
      ) {
        this.stop();
        return;
      }
      for (const key of this.keys) g.grips.delete(key);
      const color = target.color,
        cx = center.x,
        cy = center.y;
      g.remove(target);
      for (const part of prepared) {
        const child = g.addSoft(part.poly, {
          material: 'jelly',
          color,
          sceneToy: 'floating-half',
          gen: 1,
          hp: objectHealth.floatingJelly,
          maxHp: objectHealth.floatingJelly,
          ttl: Infinity,
          preparedSoft: part.soft,
        });
        if (child)
          for (const b of child.soft.bodies) {
            b.vx = part.sign * 24;
            b.vy = 0;
          }
      }
      g.fx.burst(cx, cy, color, 'jelly', 14, 0.65);
      g.fx.ring(cx, cy, '#dcffdc', radius * 0.6);
      g.audio.play('jelly', 0.4);
      this.world.cues.add('jelly-torn');
      this.stop();
      for (const role of this.roles) {
        const a = role.e.actor;
        const scale = Math.max(0.65, a.w / 48);
        role.e.body.vx = role.sign * (140 + this.world.random() * 70) * scale;
        role.e.body.vy = (this.world.random() - 0.65) * 230 * scale;
        a.scatterUntil = g.time + 2.6 + this.world.random() * 1.6;
        a.scatterNext = g.time + 0.7;
        a.expression = a.kind === 'comet' ? 'twinkle' : 'surprised';
        role.e.actor.hitUntil = 0;
      }
    }
  }
}
