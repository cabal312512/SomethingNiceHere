import { Physics } from './physics.js';
const { Body } = Physics;
import { math } from './config.js';
const { clamp } = math;

export function movePress(game, dt) {
  if (game.tool !== 'press') {
    if (game.press) {
      game.world.bounds = game.world.bounds.filter((b) => !b.press);
      game.press = null;
    }
    return;
  }
  if (!game.press) {
    const width = clamp(game.W * 0.022, 12, 19),
      half = width / 2,
      left = half + 9,
      right = game.W - half - 9,
      height = game.H - 29;
    game.press = {
      left,
      right,
      half,
      width,
      height,
      y: (game.world.ceiling + game.H - 15) / 2,
      gap: right - left - width,
      active: [false, false],
      closing: false,
      walls: [
        Body.rectangle(left, game.H / 2, width, game.H + 120, {
          static: true,
          bounce: 0,
          friction: 0.3,
        }),
        Body.rectangle(right, game.H / 2, width, game.H + 120, {
          static: true,
          bounce: 0,
          friction: 0.3,
        }),
      ],
    };
    for (const b of game.press.walls) {
      b.press = true;
      game.world.bounds.push(b);
    }
  }
  const p = game.press,
    oldLeft = p.left,
    oldRight = p.right;
  p.active[0] = p.active[1] = false;
  for (const pointer of game.pointers.values())
    if (pointer.tool === 'press') {
      if (pointer.pressSide === undefined) {
        pointer.pressSide =
          Math.abs(pointer.start.x - p.left) <=
          Math.abs(pointer.start.x - p.right)
            ? 0
            : 1;
        const x = pointer.pressSide ? p.right : p.left;
        pointer.pressOffset =
          Math.abs(pointer.start.x - x) < p.half + 16 ? pointer.start.x - x : 0;
      }
      const side = pointer.pressSide,
        desired = pointer.x - pointer.pressOffset;
      p.active[side] = true;
      if (side === 0) p.left = clamp(desired, p.half + 7, p.right - p.width);
      else p.right = clamp(desired, p.left + p.width, game.W - p.half - 7);
    }
  p.gap = p.right - p.left - p.width;
  p.x = (p.left + p.right) / 2;
  p.closing = p.left > oldLeft + 0.05 || p.right < oldRight - 0.05;
  p.walls.forEach((b, i) => {
    const next = i ? p.right : p.left;
    b.vx = clamp((next - b.x) / Math.max(dt, 0.001), -700, 700);
    b.x = next;
    b.sync();
  });
  if (p.left !== oldLeft || p.right !== oldRight)
    for (const b of game.world.bodies) b.wake();
}

export function enforcePress(game, dt = 1 / 120, pass = 0) {
  const p = game.press;
  if (!p || game.tool !== 'press') return;
  const left = p.left + p.half,
    right = p.right - p.half,
    gap = Math.max(0, right - left);
  let crushed = false;
  if (gap <= 0.8) {
    game.crushClosedPress(p);
    return;
  }
  for (const e of [...game.entities.values()]) {
    if (e.abduction) continue;
    if (e.structure && e.body?.group) game.releaseKit(e.structure);
    if (e.kind === 'soft') {
      let squeeze = 0;
      for (const b of e.soft.bodies) {
        const r = Math.min(b.circle, gap * 0.48),
          next = clamp(b.x, left + r, right - r),
          diff = next - b.x;
        if (Math.abs(diff) > 0.001) {
          squeeze += Math.abs(diff);
          b.x = next;
          b.vx = diff > 0 ? Math.max(0, b.vx) : Math.min(0, b.vx);
          b.sync();
          b.wake();
        }
      }
      // Hard walls bound the visible perimeter, even after internal area/grip constraints.
      if (squeeze > 0 && p.closing) e.flash = Math.max(e.flash, 0.1);
      const capacity = gap * (game.H - 29) * 0.82;
      e.pressStrain =
        e.soft.restArea > capacity
          ? (e.pressStrain || 0) + dt
          : Math.max(0, (e.pressStrain || 0) - dt);
      if (e.pressStrain > 0.36) {
        e.pressStrain = 0;
        game.shatter(e, game.position(e), 'press');
      }
    } else {
      const b = e.body;
      b.sync();
      const q = b.aabb,
        w = q.maxX - q.minX;
      if (w > gap + 0.8) {
        game.shatter(e, { x: clamp(b.x, left, right), y: b.y }, 'press');
        crushed = true;
        continue;
      }
      const dx =
        q.minX < left ? left - q.minX : q.maxX > right ? right - q.maxX : 0;
      if (dx) {
        b.x += dx;
        b.vx = dx > 0 ? Math.max(0, b.vx) : Math.min(0, b.vx);
        b.omega *= 0.8;
        b.wake();
        b.sync();
      }
    }
  }
  if (crushed && pass < 3) game.enforcePress(0, pass + 1);
}

export function crushClosedPress(game, p) {
  const all = [...game.entities.values()];
  if (!all.length) return;
  for (const e of all) {
    if (!game.entities.has(e.id)) continue;
    const q = game.position(e);
    if (e.planet) game.detonatePlanet(e);
    else {
      game.fx.burst(
        (p.left + p.right) / 2,
        q.y,
        e.color,
        'spark',
        e.kind === 'soft' ? 12 : 5,
        0.9,
      );
      game.remove(e);
    }
  }
  // A closed press also consumes debris and chain-explosion fragments in this same event.
  for (const e of [...game.entities.values()]) game.remove(e);
  game.fx.kick(5);
  if (game.time - (game.lastCrushSound || -10) > 0.15) {
    game.lastCrushSound = game.time;
    game.audio.play('hammer');
  }
}
