import { objectHealth } from '@snh/contracts/entity-attributes';
import { planetTexture } from './toy-art.js';
import { toyPalettes as palettes } from './toy-palettes.js';
import { oval } from './assembly-geometry.js';
import { Physics } from './physics.js';
const { Body } = Physics;
import { math } from './config.js';
const { clamp, pick, rand } = math;
const TAU = Math.PI * 2;
import { isHeld as held } from './entity-budget.js';
import { stepCurio } from './curio-toys.js';

export function updatePlanetExpression(game, e, dt, heldIDs, nearby) {
  const b = e.body,
    p = e.planet,
    speed = Math.hypot(b.vx, b.vy),
    grabbed = heldIDs.has(e.id);
  let mood;
  if (e.abduction) mood = 'surprise';
  else if (e.hp < e.maxHp * 0.34) mood = 'panic';
  else if (game.time < (p.hurtUntil || 0))
    mood = e.hp < e.maxHp * 0.65 ? 'angry' : 'hurt';
  else if (Math.abs(b.omega) > 5.5 || (grabbed && speed > 490)) mood = 'dizzy';
  else if (grabbed) mood = speed > 170 ? 'surprise' : 'happy';
  else if (speed > 470) mood = 'surprise';
  else if (nearby > 2) mood = 'delight';
  else if (nearby) mood = 'curious';
  else {
    const phase = (game.time + e.seed * 29) % 13;
    mood =
      phase > 11.8
        ? 'sleepy'
        : phase > 9.9
          ? 'wink'
          : p.face === 4
            ? 'smug'
            : 'calm';
  }
  if (p.nextMood !== mood) {
    p.nextMood = mood;
    p.moodSince = game.time;
  }
  if (
    !p.mood ||
    e.abduction ||
    ['panic', 'hurt', 'angry'].includes(mood) ||
    game.time - p.moodSince > 0.1
  )
    p.mood = mood;
  const pointer = game.pointers.get(game.primary),
    target = pointer || p.neighbor || b,
    dx = clamp((target.x - b.x) / Math.max(1, b.circle * 3), -1, 1),
    dy = clamp((target.y - b.y) / Math.max(1, b.circle * 3), -1, 1),
    k = 1 - Math.exp(-8 * dt);
  p.lookX = (p.lookX || 0) + (dx - (p.lookX || 0)) * k;
  p.lookY = (p.lookY || 0) + (dy - (p.lookY || 0)) * k;
}

export function chooseSaucerTarget(game, e, targets, heldIDs, claimed) {
  const b = e.body,
    u = e.ufo,
    r = u.radius,
    old = game.entities.get(u.targetID);
  let best = null,
    bestScore = Infinity;
  for (const q of targets) {
    if (
      q === e ||
      q.ufo ||
      q.bomb ||
      q.abduction ||
      q.sceneAnchored ||
      heldIDs.has(q.id) ||
      claimed.has(q.id)
    )
      continue;
    const p = game.position(q);
    if (p.y < game.world.ceiling + r * 0.65 + 22) continue;
    const dx = p.x - b.x,
      dy = p.y - b.y,
      score =
        dx * dx +
        dy * dy * 0.2 +
        (q === old ? -8500 : 0) +
        (q.planet ? 1800 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = q;
    }
  }
  u.targetID = best?.id || 0;
  if (best) claimed.add(best.id);
  u.nextScan = game.time + 0.22;
  return best;
}

export function rayHitsSpecial(game, e, a, b) {
  const body = e.body,
    c = Math.cos(body.angle),
    s = Math.sin(body.angle),
    local = (p) => ({
      x: (p.x - body.x) * c + (p.y - body.y) * s,
      y: -(p.x - body.x) * s + (p.y - body.y) * c,
    }),
    p = local(a),
    q = local(b);
  const ellipse = (rx, ry, cy = 0) => {
    const ax = p.x / rx,
      ay = (p.y - cy) / ry,
      dx = (q.x - p.x) / rx,
      dy = (q.y - p.y) / ry,
      t = clamp(
        -(ax * dx + ay * dy) / Math.max(0.00001, dx * dx + dy * dy),
        0,
        1,
      );
    return (ax + t * dx) ** 2 + (ay + t * dy) ** 2 <= 1.035;
  };
  if (e.planet) return ellipse(body.circle, body.circle);
  const r = e.ufo.radius;
  return (
    ellipse(r, r * 0.32, r * 0.05) || ellipse(r * 0.53, r * 0.5, -r * 0.15)
  );
}

export function tickEggs(game, dt) {
  if (game.time < (game.rainUntil || 0) && game.time >= (game.nextRain || 0)) {
    game.nextRain = game.time + 1 / 35;
    game.emitToyRain();
  }
  const snapshot = game._eggSnapshot || (game._eggSnapshot = []),
    heldIDs = game._eggHeld || (game._eggHeld = new Set()),
    claimed = game._eggClaims || (game._eggClaims = new Set()),
    counts = game._eggCounts || (game._eggCounts = new Map());
  snapshot.length = 0;
  heldIDs.clear();
  claimed.clear();
  counts.clear();
  for (const e of game.entities.values()) {
    snapshot.push(e);
    if (e.abduction)
      counts.set(e.abduction.ship, (counts.get(e.abduction.ship) || 0) + 1);
  }
  for (const grip of game.grips.values()) heldIDs.add(grip.entity.id);
  const gx = game.world.gravityX,
    gy = game.world.gravity;
  for (const e of snapshot) {
    if (!game.entities.has(e.id)) continue;
    if (e.curio) stepCurio(game, e, dt, heldIDs.has(e.id));
    if (e.rain && game.time < e.rain.until) {
      for (const b of game.bodies(e)) {
        b.vx *= Math.exp(-8 * dt);
        b.vy = Math.max(b.vy, e.rain.speed);
        b.force(-gx * b.mass, (60 - gy) * b.mass);
      }
    }
    if (
      e.flight &&
      game.time < e.flight.until &&
      !heldIDs.has(e.id) &&
      e.body.group
    ) {
      const b = e.body,
        f = e.flight;
      b.force(
        ((f.dx * f.speed - b.vx) * 8 - gx) * b.mass,
        ((f.dy * f.speed - b.vy) * 8 - gy) * b.mass,
      );
      b.omega *= 0.9;
    }
    if (e.sceneMotor && e.body.group === e.sceneMotor.group) {
      e.body.angle += e.sceneMotor.speed * dt;
      e.body.sync();
    }
    if (e.planet) {
      const b = e.body,
        p = e.planet;
      p.ringVelocity += clamp(
        (b.vx - p.lastVX) * 0.006 + (b.vy - p.lastVY) * 0.003,
        -1.6,
        1.6,
      );
      p.lastVX = b.vx;
      p.lastVY = b.vy;
      p.ringVelocity +=
        ((p.baseAngle - p.ringAngle) * 22 - p.ringVelocity * 4.8) * dt;
      p.ringAngle = clamp(p.ringAngle + p.ringVelocity * dt, -1.1, 0.7);
      p.ringVelocity = clamp(p.ringVelocity, -6, 6);
      const reach = b.circle + 245,
        rr = reach * reach;
      let nearby = 0,
        closest = Infinity;
      p.neighbor = null;
      if (!e.abduction)
        for (const q of snapshot) {
          if (
            q === e ||
            q.abduction ||
            q.ufo ||
            q.sceneAnchored ||
            heldIDs.has(q.id)
          )
            continue;
          const pos = game.position(q),
            dx = b.x - pos.x,
            dy = b.y - pos.y,
            ds = dx * dx + dy * dy;
          if (ds >= rr || ds < 25) continue;
          const d = Math.sqrt(ds);
          if (ds < closest) {
            closest = ds;
            p.neighbor = pos;
          }
          if (d < b.circle + 115) nearby++;
          const strength = 1080 * (1 - d / reach) ** 1.25;
          for (const body of game.bodies(q))
            body.force(
              (dx / d) * strength * body.mass,
              (dy / d) * strength * body.mass,
            );
        }
      game.updatePlanetExpression(e, dt, heldIDs, nearby);
    }
    if (e.ufo && !e.abduction) {
      const u = e.ufo,
        b = e.body,
        r = u.radius;
      u.heat = Math.max(0, (u.heat || 0) - dt * 0.27);
      if (!heldIDs.has(e.id)) {
        let target = game.entities.get(u.targetID);
        if (
          !target ||
          target.abduction ||
          heldIDs.has(target.id) ||
          game.time >= (u.nextScan || 0)
        )
          target = game.chooseSaucerTarget(e, snapshot, heldIDs, claimed);
        else claimed.add(target.id);
        if (target) {
          const p = game.position(target),
            v = target.kind === 'soft' ? target.soft.center : target.body,
            lead = clamp(Math.abs(p.x - b.x) / 420, 0.08, 0.28),
            hover = clamp(r + 66 + Math.abs(p.x - b.x) * 0.12, 75, 155);
          u.target = {
            x: clamp(p.x + v.vx * lead, r + 10, game.W - r - 10),
            y: clamp(
              p.y - hover,
              game.world.ceiling + r * 0.68 + 6,
              game.H - r * 0.6 - 46,
            ),
          };
          u.mode = 'hunt';
          u.speed = 310 + Math.min(120, Math.abs(p.x - b.x) * 0.22);
        } else if ((counts.get(e.id) || 0) > 0) {
          u.target = {
            x: clamp(b.x, r + 10, game.W - r - 10),
            y: clamp(b.y - 8, game.world.ceiling + r * 0.68 + 6, game.H * 0.55),
          };
          u.mode = 'feed';
          u.speed = 170;
        } else {
          u.mode = 'search';
          if (
            !u.target ||
            game.time >= (u.nextTurn || 0) ||
            Math.hypot(u.target.x - b.x, u.target.y - b.y) < 25
          ) {
            u.target = {
              x: rand(r + 14, game.W - r - 14),
              y: rand(r + 35, Math.max(r + 36, game.H * 0.48)),
            };
            u.nextTurn = game.time + rand(1.1, 1.8);
            u.speed = 215;
          }
        }
        const dx = u.target.x - b.x,
          dy = u.target.y - b.y,
          d = Math.max(1, Math.hypot(dx, dy)),
          speed = Math.min(u.speed, d * 5);
        b.force(
          (((dx / d) * speed - b.vx) * 6 - gx) * b.mass,
          (((dy / d) * speed - b.vy) * 6 - gy) * b.mass,
        );
        const tilt = clamp(b.vx / 1300, -0.22, 0.22);
        b.torque +=
          ((tilt - b.angle) * 25 - b.omega * 7) /
          Math.max(b.invInertia, 0.00001);
      }
      const startY = b.y + r * 0.28,
        len = Math.max(0, Math.min(310, game.H - 17 - startY));
      u.beamLength = len;
      let captures = counts.get(e.id) || 0;
      for (const q of snapshot) {
        if (
          !game.entities.has(q.id) ||
          q === e ||
          q.ufo ||
          q.abduction ||
          q.bomb ||
          q.sceneAnchored ||
          heldIDs.has(q.id)
        )
          continue;
        const pos = game.position(q),
          dy = pos.y - startY;
        if (dy < 0 || dy > len + 2) continue;
        const width = r * 0.35 + dy * 0.18;
        if (Math.abs(pos.x - b.x) > width) continue;
        for (const body of game.bodies(q))
          body.force(
            ((b.x - body.x) * 7 - body.vx * 2.5) * body.mass,
            (-560 - gy - body.vy * 2.7) * body.mass,
          );
        if (captures < 3) {
          game.captureEntity(q, e);
          captures++;
          counts.set(e.id, captures);
        }
      }
    }
  }
  for (const e of snapshot) {
    if (!game.entities.has(e.id) || !e.abduction) continue;
    const a = e.abduction,
      ship = game.entities.get(a.ship);
    if (!ship) {
      game.releaseAbduction(e);
      continue;
    }
    a.progress = Math.min(1, a.progress + dt / (e.planet ? 2.8 : 1.45));
    const t = a.progress,
      b = ship.body,
      phase = a.phase + t * TAU * 1.8,
      orbit = (1 - t) * Math.min(28, Math.abs(a.startX - b.x) + 14),
      target = {
        x: b.x + Math.cos(phase) * orbit,
        y: a.startY + (b.y + 5 - a.startY) * (1 - (1 - t) ** 1.5),
      },
      p = game.position(e),
      dx = target.x - p.x,
      dy = target.y - p.y;
    for (const body of game.bodies(e)) {
      body.x += dx;
      body.y += dy;
      body.vx = body.vy = 0;
      body.sync();
    }
    if (t >= 1) {
      game.fx.burst(b.x, b.y + 5, e.color, 'spark', 8, 0.6);
      if (e.planet) game.detonatePlanet(e);
      else {
        game.remove(e);
      }
      if (game.entities.has(ship.id)) ship.ufo.pulse = game.time + 0.3;
    }
  }
  const blasts = game.planetBlasts || [];
  for (let i = blasts.length - 1; i >= 0; i--)
    if (game.time - blasts[i].born >= 1.2) blasts.splice(i, 1);
}

export function spawnRingPlanet(game) {
  if (!game.reserveParts(1)) return null;
  game.waitingForInput = false;
  const r = clamp(rand(27, 59), 20, Math.min(game.W * 0.19, game.H * 0.2)),
    color = pick(['#B2A2E7', '#87CFE0', '#EFA8C3', '#96D1AD', '#E6B482']),
    seed = Math.random();
  const e = game.addRigid(
    Body.circle(
      rand(r + 12, game.W - r - 12),
      rand(r + 28, Math.max(r + 29, game.H * 0.68 - r)),
      r,
      { density: 3 },
    ),
    'rubber',
    {
      color,
      hp: objectHealth.planet,
      maxHp: objectHealth.planet,
      detail: 'planet',
      face: false,
      seed,
      planet: {
        ring: true,
        ringAngle: rand(-0.5, -0.18),
        ringVelocity: 0,
        baseAngle: rand(-0.4, -0.2),
        face: Math.floor(rand(0, 5)),
        texture: planetTexture(color, seed),
        lastVX: 0,
        lastVY: 0,
        ringColor: pick(['#F0CE8D', '#ABDCE6', '#EAC3DF', '#C8B6EB']),
      },
    },
  );
  if (e) {
    e.body.bounce = 0.46;
    e.body.friction = 0.25;
    e.body.vy = -70;
    game.fx.ring(e.body.x, e.body.y, color, r * 1.5);
  }
  return e;
}

export function breakPlanetRing(game, e) {
  if (!e.planet?.ring) return;
  e.planet.ring = false;
  const b = e.body,
    r = b.circle;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    game.fx.burst(
      b.x + Math.cos(a) * r * 1.55,
      b.y + Math.sin(a) * r * 0.42,
      e.planet.ringColor,
      'glass',
      2,
      1.25,
    );
  }
  game.fx.ring(b.x, b.y, e.planet.ringColor, r * 1.7);
  game.audio.play('glass', 0.8);
}

export function detonatePlanet(game, e) {
  if (!game.entities.has(e.id) || e.detonating) return;
  e.detonating = true;
  const b = e.body,
    x = b.x,
    y = b.y,
    r = b.circle,
    color = e.color;
  game.breakPlanetRing(e);
  game.remove(e);
  (game.planetBlasts ??= []).push({ x, y, r, color, born: game.time });
  game.planetBlasts = game.planetBlasts.slice(-6);
  game.explode(x, y, 2.3);
  game.fx.burst(x, y, '#FBEDBE', 'rainbow', 110, 2.8);
  game.fx.burst(x, y, color, 'glass', 60, 2.5);
  game.fx.ring(x, y, '#C8FAFF', 350);
  game.fx.ring(x, y, '#F7D6E9', 260);
  game.fx.kick(9);
  for (let i = 0; i < 9 && game.limitOK(); i++) {
    const a = (i / 9) * TAU,
      q = game.spawn(
        'ice',
        clamp(x + Math.cos(a) * r * 0.4, 16, game.W - 16),
        clamp(y + Math.sin(a) * r * 0.4, 28, game.H - 28),
        rand(12, 23),
        'hexagon',
        { color, gen: 2, hp: objectHealth.fragment, ttl: 5 },
      );
    if (q) {
      q.body.vx = Math.cos(a) * rand(320, 680);
      q.body.vy = Math.sin(a) * rand(320, 680);
      q.body.omega = rand(-12, 12);
    }
  }
}

export function spawnFlyingSaucer(game) {
  if (!game.reserveParts(1)) return null;
  game.waitingForInput = false;
  const r = clamp(rand(32, 49), 23, game.W * 0.16),
    pal = pick(palettes);
  const e = game.addRigid(
    oval(
      rand(r + 12, game.W - r - 12),
      rand(55, Math.max(56, game.H * 0.42)),
      r,
      r * 0.43,
      { density: 2.8 },
    ),
    'rubber',
    {
      color: pal[0],
      hp: objectHealth.ufo,
      maxHp: objectHealth.ufo,
      detail: 'ufo',
      face: false,
      ufo: {
        radius: r,
        pal,
        target: null,
        nextTurn: 0,
        pulse: 0,
        hitUntil: 0,
        blink: rand(0, TAU),
      },
    },
  );
  if (e) {
    e.body.bounce = 0.55;
    e.body.vx = rand(-150, 150);
    game.fx.ring(e.body.x, e.body.y, pal[0], r * 1.7);
  }
  return e;
}

export function releaseAbduction(game, e) {
  if (!e.abduction) return;
  delete e.abduction;
  if (e.kind === 'soft') game.world.addSoft(e.soft);
  else game.world.add(e.body);
  for (const b of game.bodies(e)) {
    b.wake();
    b.vy = 100;
    b.vx = rand(-65, 65);
    b.sync();
  }
}

export function captureEntity(game, e, ship) {
  if (e.abduction || e.ufo || e.bomb || held(game, e)) return;
  if (e.structure) game.releaseKit(e.structure);
  const p = game.position(e);
  e.abduction = {
    ship: ship.id,
    progress: 0,
    startX: p.x,
    startY: p.y,
    phase: rand(0, TAU),
  };
  if (e.kind === 'soft') game.world.removeSoft(e.soft);
  else game.world.remove(e.body);
  game.fx.burst(p.x, p.y, '#A9E7E0', 'spark', 6, 0.25);
}

export function damageSpecialToy(game, e, amount, p, source) {
  if (!game.entities.has(e.id)) return true;
  if (e.planet || e.ufo) {
    if (e.abduction) game.releaseAbduction(e);
    e.flash = 1;
    if (e.planet) {
      e.planet.hurtUntil = game.time + 0.8;
      e.planet.ringVelocity += rand(-3.8, 3.8);
      e.planet.mood =
        e.hp < e.maxHp * 0.34
          ? 'panic'
          : e.hp < e.maxHp * 0.65
            ? 'angry'
            : 'hurt';
      if (e.hp < e.maxHp * 0.34) game.breakPlanetRing(e);
    } else {
      e.ufo.hitUntil = game.time + 0.6;
      e.ufo.nextScan = 0;
      game.fx.ring(e.body.x, e.body.y, '#B4F0EF', Math.sqrt(e.body.area));
    }
    game.fx.burst(p.x, p.y, e.color, 'spark', 9, 0.65);
    game.audio.play('hit', 0.8);
    if (e.hp <= 0) game.shatter(e, p, source);
    return true;
  }
  return false;
}

export function shatterSpecialToy(game, e) {
  if (e.planet) {
    game.detonatePlanet(e);
    return true;
  }
  if (e.ufo) {
    const b = e.body;
    game.fx.burst(b.x, b.y, e.color, 'glass', 36, 1.6);
    game.fx.ring(b.x, b.y, '#AEE9E3', 170);
    game.fx.kick(4);
    game.remove(e);
    return true;
  }
  return false;
}

export function impactSpecialToys(game, a, b, s, p) {
  for (const body of [a, b]) {
    const e = body.entity;
    if ((e?.planet || e?.ufo) && s > 180) {
      e.flash = Math.max(e.flash, Math.min(1, s / 600));
      if (e.planet) {
        e.planet.ringVelocity += clamp(
          body.vx * 0.007 + body.vy * 0.005,
          -2,
          2,
        );
        e.planet.hurtUntil = game.time + 0.35;
      }
      if (e.ufo) e.ufo.hitUntil = game.time + 0.4;
      if (s > 470 && game.time - e.lastImpact > 0.23) {
        e.lastImpact = game.time;
        game.damageQueue.set(e.id, {
          e,
          damage: (s - 470) / 620,
          p,
          source: 'collision',
        });
      }
    }
  }
}
