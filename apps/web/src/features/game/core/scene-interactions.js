import { math } from './config.js';
const { clamp } = math;
import { sceneColors as colors, shapePoints } from './toy-shapes.js';
export function sceneTap(game, p) {
  if (game.preset === 'space') {
    for (const e of game.entities.values())
      for (const b of game.bodies(e)) {
        const dx = b.x - p.x,
          dy = b.y - p.y,
          d = Math.hypot(dx, dy);
        if (d > 0.1 && d < 240 && !b.static) {
          const kick = 78 * (1 - d / 240);
          b.vx += (dx / d) * kick;
          b.vy += (dy / d) * kick;
          b.wake();
        }
      }
    game.fx.ring(p.x, p.y, '#DBFFF2', 76);
    game.audio.play('jelly', 0.2);
  } else if (game.preset === 'clay' && game.world.soft.length < 9) {
    const stamp = [...game.entities.values()].find(
      (e) =>
        e.sceneToy === 'clay-stamp' &&
        Math.hypot(e.body.x - p.x, e.body.y - p.y) <
          Math.max(18, e.body.visualMetrics().r * 0.65),
    );
    const size = clamp(Math.min(game.W, game.H) * 0.065, 16, 28);
    const e = game.addSoft(
      shapePoints(
        clamp(p.x, size + 10, game.W - size - 10),
        clamp(
          p.y - (stamp ? size * 1.7 : 0),
          game.world.ceiling + size + 8,
          game.H - size - 22,
        ),
        size,
        stamp?.clayShape || 'star',
      ),
      {
        material: 'clay',
        color: colors[game.world.soft.length % colors.length],
        sceneToy: 'clay',
        clayShape: stamp?.clayShape || 'star',
      },
    );
    if (e) game.fx.ring(p.x, p.y, e.color, 25);
  }
}

export function beforeSceneStep(game, dt) {
  if (game.paused) return;
  for (const e of game.entities.values()) {
    if (e.villageRotor && e.sceneAnchored && e.body.group === e.structure) {
      e.body.angle += e.villageRotor * dt;
      e.body.sync();
    }
  }
  game.sceneLinks = (game.sceneLinks || []).filter(
    (link) => game.entities.has(link.a.id) && game.entities.has(link.b.id),
  );
  for (const link of game.sceneLinks) {
    const a = link.a.body,
      b = link.b.body,
      dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.max(1, Math.hypot(dx, dy));
    if (d > link.rest * 2.5) {
      link.broken = true;
      game.fx.ring((a.x + b.x) / 2, (a.y + b.y) / 2, '#DFFFF5', 18);
      continue;
    }
    const relative = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / d;
    const acceleration = clamp((d - link.rest) * 8 + relative * 1.4, -200, 200);
    a.force((dx / d) * acceleration * a.mass, (dy / d) * acceleration * a.mass);
    b.force(
      (-dx / d) * acceleration * b.mass,
      (-dy / d) * acceleration * b.mass,
    );
    if (Math.abs(d - link.rest) > 0.3) {
      a.wake();
      b.wake();
    }
  }
  game.sceneLinks = game.sceneLinks.filter((link) => !link.broken);
}

export function afterSceneStep(game) {
  if (game.preset === 'space')
    for (const e of game.entities.values()) {
      if (e.kind !== 'rigid' || !e.sceneToy) continue;
      e.trail ??= [];
      if (!e.lastTrail || game.time - e.lastTrail > 0.075) {
        e.lastTrail = game.time;
        e.trail.push({ x: e.body.x, y: e.body.y });
        if (e.trail.length > 7) e.trail.shift();
      }
    }
}
