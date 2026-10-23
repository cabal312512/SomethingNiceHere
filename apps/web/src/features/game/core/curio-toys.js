import { objectHealth } from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
import { findSpawnPosition } from './spawn-placement.js';

export function spawnCurio(game, kind) {
  if (!['snowglobe', 'jellyfish'].includes(kind)) return null;
  const previous = game.curioVariants?.[kind],
    variant =
      ((previous?.variant ?? -1) + 1 + Math.floor(Math.random() * 2)) % 3,
    maximum =
      Math.min(62, game.W * 0.15, (game.H - 60) * 0.22) *
      (kind === 'jellyfish' ? 0.42 : 1);
  let radius = maximum * (0.55 + Math.random() * 0.45);
  if (previous && Math.abs(radius - previous.radius) < maximum * 0.1)
    radius = maximum * (previous.radius > maximum * 0.77 ? 0.6 : 0.95);
  const point = findSpawnPosition(game, {
    material: kind,
    size: radius * 2.5,
    x: game.W * (0.25 + Math.random() * 0.5),
    y: game.H * 0.32,
  });
  if (!point || !game.reserveParts(1)) return null;
  const body = Physics.Body.circle(
    point.x,
    point.y,
    radius * (kind === 'jellyfish' ? 0.72 : 1),
    { density: 0.9 },
  );
  const material = kind === 'snowglobe' ? 'glass' : 'rubber',
    hp = objectHealth[kind],
    e = game.addRigid(body, material, {
      color:
        kind === 'snowglobe'
          ? ['#78d9f0', '#e5a4d6', '#9ce1c4'][variant]
          : ['#9981f4', '#f29ec5', '#70dacb'][variant],
      hp,
      maxHp: hp,
      face: false,
      detail: 'curio',
      curio: { kind, radius, variant, phase: 0, energy: 1, hoverY: point.y },
    });
  if (e) {
    (game.curioVariants ??= {})[kind] = { radius, variant };
    body.bounce = kind === 'snowglobe' ? 0.28 : 0.5;
    body.friction = 0.4;
    game.waitingForInput = false;
    game.audio.play('spawn');
    game.fx.ring(point.x, point.y, e.color, radius * 1.5);
  }
  return e;
}

export function stepCurio(game, e, dt, held) {
  if (!e.curio || e.abduction) return;
  const b = e.body,
    toy = e.curio,
    speed = Math.hypot(b.vx, b.vy);
  toy.energy = Math.min(
    1,
    Math.max(toy.energy * Math.exp(-dt * 0.55), held ? 1 : speed / 600),
  );
  toy.phase += dt * (0.5 + toy.energy * 2);
  if (toy.kind === 'jellyfish') {
    const jolt = Math.hypot(
      b.vx - (toy.lastVX ?? b.vx),
      b.vy - (toy.lastVY ?? b.vy),
    );
    toy.flare =
      held || e.flash > 0.1 || jolt > 90
        ? 1
        : Math.max(0, (toy.flare ?? 0) - dt * 1.8);
    toy.lastVX = b.vx;
    toy.lastVY = b.vy;
  }
  if (held) toy.hoverY = b.y;
  if (toy.kind === 'jellyfish' && !held) {
    const target = Math.max(
      game.world.ceiling + toy.radius,
      Math.min(game.H - toy.radius * 1.6, toy.hoverY),
    );
    b.force(
      (-game.world.gravityX - b.vx * 1.2 + Math.sin(toy.phase * 0.7) * 18) *
        b.mass,
      (-game.world.gravity +
        (target + Math.sin(toy.phase) * 16 - b.y) * 7 -
        b.vy * 3) *
        b.mass,
    );
    b.omega *= Math.exp(-dt * 3);
  }
}
