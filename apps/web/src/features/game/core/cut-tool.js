import { toolDamage } from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
const { Body, SoftBody, centroid, split } = Physics;
import { math } from './config.js';
const { dist } = math;
import { config } from './config.js';

export function slice(game, a, b, laser = false) {
  const length = dist(a, b);
  if (length < 12) return 0;
  let count = 0;
  const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
  let specialHits = 0;
  for (const e of game.entities.values()) {
    if (
      !(e.planet || e.ufo) ||
      e.abduction ||
      game.time - e.born < 0.16 ||
      !game.rayHitsSpecial(e, a, b)
    )
      continue;
    const pos = e.body;
    if (laser && e.ufo) {
      const u = e.ufo;
      u.heat = Math.min(2, (u.heat || 0) + 0.15);
      u.laserUntil = game.time + 0.22;
      game.damage(
        e,
        toolDamage.heatedCut + u.heat * toolDamage.heatBonus,
        pos,
        'laser',
      );
      game.fx.burst(pos.x, pos.y, e.color, 'spark', 5, 0.8);
    } else
      game.damage(
        e,
        laser ? toolDamage.hammer : toolDamage.cut,
        pos,
        laser ? 'laser' : 'cut',
      );
    specialHits++;
  }
  for (const e of [...game.entities.values()]) {
    if (
      count >= (laser ? 3 : 10) ||
      e.bomb ||
      !game.entities.has(e.id) ||
      e.abduction ||
      game.time - e.born < 0.16
    )
      continue;
    if (e.planet || e.ufo) continue;
    const poly = game.polygon(e),
      parts = split(poly, a, b, e.kind === 'soft' ? 95 : 45);
    if (!parts) continue;
    if (e.workshopActor) {
      game.damage(
        e,
        laser ? toolDamage.hammer : toolDamage.cut,
        game.position(e),
        laser ? 'laser' : 'cut',
      );
      count++;
      continue;
    }
    const soft = e.kind === 'soft',
      m = config.materials[e.material];
    const prepared = parts.map((part, i) => {
      const sign = i ? -1 : 1,
        poly = part.map((p) => ({
          x: p.x + normal.x * 1.3 * sign,
          y: p.y + normal.y * 1.3 * sign,
        }));
      return {
        poly,
        sign,
        body: soft
          ? new SoftBody(poly, { plastic: m.plastic })
          : Body.fromPolygon(poly, { density: m.density }),
      };
    });
    const nodes = prepared.reduce(
      (n, p) => n + (soft ? p.body.bodies.length : 1),
      0,
    );
    if (
      game.entities.size + 1 > game.limits.entities ||
      game.ownedBodyCount() - game.bodies(e).length + nodes >
        game.limits.bodies ||
      (soft &&
        [...game.entities.values()].filter((e) => e.kind === 'soft').length +
          1 >
          game.limits.softBodies)
    ) {
      e.flash = 0.3;
      continue;
    }
    // Reserve the complete replacement first. Generation count never destroys a cut piece.
    const vel = game.averageVelocity(e),
      omega = soft ? 0 : e.body.omega,
      pos = centroid(poly);
    game.remove(e);
    for (const p of prepared) {
      const opts = {
        color: e.color,
        material: e.material,
        gen: e.gen + 1,
        hp: Math.max(m.toughness * 0.7, e.hp),
        ttl: Infinity,
        seed: e.seed,
      };
      const child = soft
        ? game.addSoft(p.poly, { ...opts, preparedSoft: p.body })
        : game.addRigid(p.body, e.material, { ...opts, detail: 'shard' });
      if (!child) throw new Error('Cut capacity reservation failed');
      for (const body of game.bodies(child)) {
        body.vx = vel.x + normal.x * 42 * p.sign;
        body.vy = vel.y + normal.y * 42 * p.sign;
        body.omega = omega;
      }
    }
    game.fx.line(a, b, '#62BFA9', laser ? 2 : 4, 0.18);
    game.fx.burst(
      pos.x,
      pos.y,
      e.color,
      soft ? 'jelly' : 'spark',
      laser ? 4 : 10,
      0.48,
    );
    game.fx.ring(pos.x, pos.y, '#A4CEBB', 24);
    game.audio.play(e.material, 0.55);
    count++;
  }
  if (count && !laser) {
    game.audio.play('knife');
    game.fx.kick(0.8);
  }
  if (!laser)
    game.fx.line(a, b, count ? '#83CDBA' : '#C7DDD2', count ? 4 : 2, 0.18);
  return count + specialHits;
}
