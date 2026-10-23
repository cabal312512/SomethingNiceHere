import {
  objectHealth,
  materialAttributes,
} from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
const { Body } = Physics;
import { math } from './config.js';
const { clamp, pick, rand } = math;
import { config } from './config.js';
const TAU = Math.PI * 2;
import { oval, rotateParts, fitParts } from './assembly-geometry.js';
import { isHeld as held } from './entity-budget.js';
import { toyPartCounts as kits } from './toy-kits.js';
import { toyPalettes as palettes } from './toy-palettes.js';
import { buildDecoratedAssembly } from './assembly-recipes.js';
import { findSpawnPosition } from './spawn-placement.js';
export function releaseKit(game, group) {
  if (!group) return;
  const connected = game.villageConnections?.get(group);
  for (const e of game.entities.values())
    if (e.structure === group || (connected && e.structure === connected)) {
      const b = e.body;
      b.group = 0;
      if (e.sceneAnchored) {
        b.static = false;
        b.invMass = 1 / b.mass;
        b.invInertia = b._sceneInvInertia;
        delete e.sceneAnchored;
      }
      delete e.sceneMotor;
      b.wake();
    }
}

export function buildToy(game, type, x, y, width = 100) {
  if (!game.reserveParts(kits[type] || 12)) return [];
  const s = Math.min(width, game.W * 0.48, (game.H - 50) * 0.8) / 100,
    x0 = clamp(x, 58 * s + 8, game.W - 58 * s - 8),
    y0 = clamp(y, 65 * s + 18, game.H - 48 * s - 18),
    group = 'kit-' + type + '-' + game.time + '-' + Math.random();
  const list = [],
    add = (mat, dx, dy, w, h, color, detail) => {
      const e = game.addRigid(
        Body.rectangle(x0 + dx * s, y0 + dy * s, w * s, h * s),
        mat,
        { color, detail: detail || 'kit', face: false },
      );
      if (e) {
        e.structure = group;
        list.push(e);
      }
      return e;
    };
  const disk = (dx, dy, r, color) => {
    const e = game.addRigid(
      Body.circle(x0 + dx * s, y0 + dy * s, r * s),
      'rubber',
      { color, detail: 'kit', face: false },
    );
    if (e) {
      e.structure = group;
      list.push(e);
    }
    return e;
  };
  const tri = (dx, dy, w, h, color) => {
    const e = game.addRigid(
      Body.fromPolygon([
        { x: x0 + (dx - w / 2) * s, y: y0 + (dy + h / 2) * s },
        { x: x0 + dx * s, y: y0 + (dy - h / 2) * s },
        { x: x0 + (dx + w / 2) * s, y: y0 + (dy + h / 2) * s },
      ]),
      'candy',
      { color, detail: 'kit', face: false },
    );
    if (e) {
      e.structure = group;
      list.push(e);
    }
    return e;
  };
  const petal = (dx, dy, rx, ry, color, angle = 0) => {
    const e = game.addRigid(
      oval(x0 + dx * s, y0 + dy * s, rx * s, ry * s),
      'rubber',
      { color, detail: 'kit', face: false },
    );
    if (e) {
      e.structure = group;
      e.body.angle = angle;
      e.body.sync();
      list.push(e);
    }
    return e;
  };
  if (buildDecoratedAssembly(type, { add, disk, tri, petal })) {
    // The recipe supplies parts; common assembly linking stays below.
  } else if (type === 'rocket') {
    tri(0, -41, 36, 30, '#C4B1E8');
    for (let i = 0; i < 3; i++)
      add('candy', 0, -18 + i * 16, 34, 15, '#A2DDE9');
    disk(0, -15, 8, '#94BEE5');
    tri(-26, 25, 20, 28, '#F1AEC4');
    tri(26, 25, 20, 28, '#F1AEC4');
    tri(0, 49, 20, 25, '#F5D084');
    add('wood', 0, 30, 38, 9, '#B6BFDC');
  } else if (type === 'bridge') {
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++)
        add('candy', sign * 37, 34 - i * 18, 20, 17, '#B8D9E2');
    for (let i = 0; i < 5; i++)
      add('wood', -40 + i * 20, -22, 19, 12, '#E6C39F');
  } else if (type === 'train') {
    add('candy', -20, 5, 59, 28, '#92D5DB');
    add('candy', 19, -9, 25, 54, '#B5AFE7');
    add('glass', 19, -17, 16, 18, '#C5EFF4');
    add('wood', 19, -40, 35, 7, '#D8C3E7');
    add('wood', -30, -21, 10, 25, '#E6BDA5');
    add('candy', -30, -35, 19, 6, '#D8B8CC');
    add('wood', -4, 23, 87, 7, '#A8B5CC');
    for (const xx of [-28, 5, 29]) disk(xx, 34, 11, '#A7C9E4');
    add('glass', -25, 3, 18, 10, '#CFF6F1');
    add('candy', 47, 14, 14, 18, '#F2CF98');
  } else if (type === 'cake') {
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++)
        add(
          row % 2 ? 'wood' : 'candy',
          (col - 1) * 25,
          25 - row * 17,
          24,
          16,
          row % 2 ? '#F2D6AA' : '#EAB6D1',
        );
    add('wood', 0, -27, 7, 17, '#B6D9D9');
    tri(0, -42, 12, 15, '#F5D091');
  }
  for (const e of list) e.body.group = group;
  game.linkAssembly(list, group);
  game.fx.burst(x0, y0, '#C6E8ED', 'spark', 8, 0.25);
  return list;
}

export function randomSpawn(game, count = Math.floor(4 + Math.random() * 10)) {
  game.waitingForInput = false;
  const kinds = Object.keys(config.materials),
    structures = Object.keys(kits);
  for (let i = 0; i < count && game.spawnQueue.length < 200; i++) {
    const material = Math.random() < 0.34 ? pick(structures) : pick(kinds),
      size = 25 + Math.random() * 50;
    game.spawnQueue.push({
      material,
      size,
      shape: pick(['circle', 'square', 'triangle', 'hexagon']),
      x: 35 + Math.random() * (game.W - 70),
      y: 65 + Math.random() * Math.max(1, game.H * 0.52 - 65),
    });
  }
}

export function startToyRain(game) {
  game.waitingForInput = false;
  game.rainUntil = Math.max(game.rainUntil || 0, game.time) + 4.5;
  game.nextRain = game.time;
  game.rainIndex = game.rainIndex || 0;
}

export function emitToyRain(game) {
  const kinds = [
      'glass',
      'rubber',
      'candy',
      'wood',
      'ice',
      'superball',
      'jelly',
      'foam',
      'clay',
    ],
    shapes = ['circle', 'triangle', 'square', 'hexagon'];
  const i = game.rainIndex++,
    material = kinds[i % kinds.length],
    soft = config.materials[material].soft;
  if (!game.reserveParts(soft ? 21 : 1, soft)) return;
  const size = rand(9, 18),
    x = rand(14 + size, game.W - size - 14),
    y = game.world.ceiling + size * 0.75 + 1;
  const e = game.spawn(
    material,
    x,
    y,
    size,
    shapes[(i + Math.floor(i / 9)) % 4],
    { color: pick(config.palette), ttl: 5 },
  );
  if (e) {
    const speed = rand(730, 1020);
    e.rain = {
      startY: y,
      until:
        game.time + Math.min(0.58, Math.max(0.16, (game.H - y - 24) / speed)),
      speed,
      minTravel: Math.min(game.H * 0.5, 260),
    };
    for (const b of game.bodies(e)) {
      b.vx = rand(-25, 25);
      b.vy = speed;
    }
  }
}

export function makeEggToy(
  game,
  type,
  x,
  y,
  width = 90,
  variant = Math.floor(rand(0, 4)),
  heading = 0,
  tone = null,
) {
  const petalCount = 5 + (variant % 3),
    count = type === 'flower' ? petalCount + 5 : type === 'mushroom' ? 6 : 9;
  if (!game.reserveParts(count)) return [];
  const scale = Math.min(width, game.W * 0.44, game.H * 0.32) / 100,
    pal = tone || pick(palettes),
    list = [],
    group = 'egg-' + type + '-' + game.time + '-' + Math.random();
  const add = (body, material, color, part) => {
    const e = game.addRigid(body, material, {
      color,
      detail: 'egg',
      face: false,
      eggPart: { type, part, variant, pal },
      hp:
        material === 'rubber'
          ? materialAttributes.rubber.hp
          : objectHealth.balloon,
    });
    if (e) {
      e.structure = group;
      list.push(e);
    }
    return e;
  };
  const box = (dx, dy, w, h, color, part, mat = 'candy') =>
    add(
      Body.rectangle(x + dx * scale, y + dy * scale, w * scale, h * scale),
      mat,
      color,
      part,
    );
  const disk = (dx, dy, rx, ry, color, part, mat = 'rubber') =>
    add(
      oval(x + dx * scale, y + dy * scale, rx * scale, ry * scale),
      mat,
      color,
      part,
    );
  const poly = (points, color, part, mat = 'candy') =>
    add(
      Body.fromPolygon(
        points.map(([dx, dy]) => ({
          x: x + dx * scale,
          y: y + dy * scale,
        })),
      ),
      mat,
      color,
      part,
    );
  if (type === 'rocket') {
    box(0, 0, 26 + variant * 2, 39, pal[1], 'hull');
    poly(
      [
        [-15, -19],
        [0, -45 - variant * 3],
        [15, -19],
      ],
      pal[0],
      'nose',
    );
    disk(0, -2, 8, 8, '#89B9D7', 'port');
    box(0, 23, 29, 7, pal[0], 'engine');
    poly(
      [
        [-13, 9],
        [-30 - variant * 3, 31],
        [-14, 30],
      ],
      pal[0],
      'fin',
    );
    poly(
      [
        [13, 9],
        [14, 30],
        [30 + variant * 3, 31],
      ],
      pal[0],
      'fin',
    );
    poly(
      [
        [-8, 28],
        [0, 52 + variant * 2],
        [8, 28],
      ],
      '#F6CA82',
      'flame',
    );
    poly(
      [
        [-4, 28],
        [0, 43],
        [4, 28],
      ],
      '#FFF5CF',
      'flame',
    );
    box(0, 11, 27 + variant * 2, 5, pal[2], 'stripe');
  } else if (type === 'flower') {
    const petals = [
      ['#ff7ba5', '#ef5289'],
      ['#b38af2', '#9666dc'],
      ['#ffbe55', '#ff974a'],
      ['#72dbc2', '#42bfa9'],
    ][variant % 4];
    box(0, 15, 5, 49 + variant * 4, '#3db993', 'stem', 'wood');
    const leaf = disk(-12, 18, 15, 6, '#70d39d', 'leaf', 'candy');
    if (leaf) {
      leaf.body.angle = -0.5;
      leaf.body.sync();
    }
    const leaf2 = disk(13, 3, 15, 6, '#46bd8c', 'leaf', 'candy');
    if (leaf2) {
      leaf2.body.angle = 0.5;
      leaf2.body.sync();
    }
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * TAU,
        q = disk(
          Math.cos(a) * 19,
          -24 + Math.sin(a) * 19,
          14 + (variant % 2),
          9.5,
          petals[i % 2],
          'petal',
        );
      if (q) {
        q.body.angle = a;
        q.body.sync();
      }
    }
    disk(0, -24, 12, 12, '#ffd25c', 'pollen');
    disk(0, 43 + variant * 2, 17, 6, '#e9b774', 'base', 'candy');
  } else {
    box(0, 16, 17 - variant, 32 + variant * 3, '#F4E4CE', 'stem', 'wood');
    box(0, 30 + variant, 23, 8, '#EBCFB9', 'root', 'wood');
    const rx = 33 + variant * 3,
      ry = 22 - variant * 2,
      cap = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI + (i / 16) * Math.PI;
      cap.push([Math.cos(a) * rx, -8 + Math.sin(a) * ry]);
    }
    cap.push([rx * 0.9, -3], [-rx * 0.9, -3]);
    poly(cap, pal[0], 'cap');
    disk(0, -5, rx * 0.86, 4, pal[1], 'gills', 'candy');
    disk(-10, 18, 3, 3, pal[2], 'button');
    disk(10, 18, 3, 3, pal[2], 'button');
  }
  rotateParts(list, heading);
  fitParts(game, list);
  for (const e of list) e.body.group = group;
  if (list.length) {
    const root = list[0].body,
      c = Math.cos(-root.angle),
      s = Math.sin(-root.angle),
      links = list.slice(1).map((e) => {
        const dx = e.body.x - root.x,
          dy = e.body.y - root.y;
        return {
          e,
          dx: dx * c - dy * s,
          dy: dx * s + dy * c,
          angle: e.body.angle - root.angle,
        };
      });
    (game.eggAssemblies ??= []).push({ root: list[0], links, group });
  }
  game.fx.burst(x, y, pal[1], 'spark', 9, 0.35);
  return list;
}

export function spawnEggBatch(game, type) {
  const count = 1 + Math.floor(Math.random() * 3),
    result = [],
    baseVariant = Math.floor(rand(0, 4)),
    baseColor = Math.floor(rand(0, palettes.length)),
    baseEdge = Math.floor(rand(0, 3)),
    baseSize = rand(58, 75);
  game.waitingForInput = false;
  for (let i = 0; i < count; i++) {
    const size = baseSize + i * 17 + rand(0, 7),
      variant = (baseVariant + i) % 4;
    let x = rand(game.W * 0.18, game.W * 0.82),
      y = rand(Math.max(65, game.H * 0.19), Math.max(70, game.H * 0.7)),
      heading = rand(-0.17, 0.17),
      flight = null;
    if (type === 'rocket') {
      const edge = (baseEdge + i) % 3,
        dx =
          edge === 0
            ? rand(0.65, 1)
            : edge === 1
              ? -rand(0.65, 1)
              : rand(-0.6, 0.6),
        dy = edge === 2 ? rand(0.7, 1) : rand(-0.65, 0.5),
        length = Math.hypot(dx, dy),
        speed = rand(280, 530);
      heading = Math.atan2(dy, dx) + Math.PI / 2;
      x =
        edge === 0
          ? size * 0.5 + 8
          : edge === 1
            ? game.W - size * 0.5 - 8
            : rand(game.W * 0.2, game.W * 0.8);
      y =
        edge === 2
          ? size * 0.55 + game.world.ceiling
          : rand(game.H * 0.25, game.H * 0.65);
      flight = {
        dx: dx / length,
        dy: dy / length,
        speed,
        until: game.time + rand(0.65, 1.1),
      };
    }
    const open = findSpawnPosition(game, {
      material: type,
      size: size * 0.8,
      x,
      y,
    });
    if (!open) continue;
    const list = game.makeEggToy(
      type,
      open.x,
      open.y,
      size,
      variant,
      heading,
      palettes[(baseColor + i) % palettes.length],
    );
    for (const e of list) {
      if (flight) {
        e.flight = flight;
        e.body.vx = flight.dx * flight.speed;
        e.body.vy = flight.dy * flight.speed;
      } else e.body.vy = rand(-50, 40);
    }
    result.push(list);
  }
  return result;
}

export function solveEggAssemblies(game) {
  game.eggAssemblies = (game.eggAssemblies || []).filter(
    (kit) =>
      game.entities.has(kit.root.id) && kit.root.body.group === kit.group,
  );
  for (const kit of game.eggAssemblies) {
    const root = kit.root.body,
      c = Math.cos(root.angle),
      s = Math.sin(root.angle);
    for (const link of kit.links) {
      const e = link.e;
      if (!game.entities.has(e.id) || e.body.group !== kit.group || e.abduction)
        continue;
      const b = e.body,
        lx = link.orbitDX ?? link.dx,
        ly = link.orbitDY ?? link.dy,
        dx = root.x + lx * c - ly * s - b.x,
        dy =
          root.y +
          (lx * s + ly * c) * (link.orbitScaleY ?? 1) +
          (link.drop || 0) -
          b.y;
      if (held(game, e)) {
        root.x -= dx * 0.65;
        root.y -= dy * 0.65;
        root.vx = b.vx;
        root.vy = b.vy;
        root.wake();
        root.sync();
      } else {
        b.x += dx * 0.8;
        b.y += dy * 0.8;
        b.vx += (root.vx - b.vx) * 0.55;
        b.vy += (root.vy - b.vy) * 0.55;
        let a = (link.upright ? 0 : root.angle + link.angle) - b.angle;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        b.angle += a * 0.7;
        b.omega = link.upright ? 0 : root.omega;
        b.sync();
        b.wake();
      }
    }
    fitParts(
      game,
      [kit.root, ...kit.links.map((link) => link.e)].filter(
        (e) => game.entities.has(e.id) && e.body.group === kit.group,
      ),
    );
  }
}

export function linkAssembly(game, list, group) {
  if (!list.length) return;
  const root = list[0].body,
    c = Math.cos(-root.angle),
    s = Math.sin(-root.angle);
  const links = list.slice(1).map((entity) => {
    const dx = entity.body.x - root.x,
      dy = entity.body.y - root.y;
    return {
      e: entity,
      dx: dx * c - dy * s,
      dy: dx * s + dy * c,
      angle: entity.body.angle - root.angle,
    };
  });
  const assembly = { root: list[0], links, group };
  (game.eggAssemblies ??= []).push(assembly);
  return assembly;
}
