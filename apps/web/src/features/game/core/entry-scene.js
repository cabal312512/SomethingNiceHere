import { Physics } from './physics.js';
import { math } from './config.js';
import { isHeld } from './entity-budget.js';
import { shapePoints } from './toy-shapes.js';

const { Body } = Physics;
const variants = [
  ['glass', 'square', '#78d6bb'],
  ['wood', 'bar', '#e8c59b'],
  ['rubber', 'circle', '#f2c38f'],
  ['ice', 'hexagon', '#7ac9de'],
  ['candy', 'triangle', '#bea3e6'],
  ['glass', 'diamond', '#7ac9de'],
  ['candy', 'star', '#eaa4bc'],
  ['glass', 'ring', '#78d6bb'],
  ['wood', 'triangle', '#f1d295'],
  ['glass', 'pentagon', '#91b9f0'],
  ['rubber', 'capsule', '#f0b1c1'],
  ['ice', 'drop', '#74d9e7'],
  ['candy', 'pillow', '#b8a8e9'],
  ['wood', 'kite', '#eeb897'],
  ['superball', 'circle', '#b0dc91'],
  ['glass', 'octagon', '#97d8cb'],
  ['wood', 'square', '#eedc9b'],
  ['candy', 'circle', '#f1ca7d'],
  ['glass', 'bar', '#85c6e8'],
  ['rubber', 'triangle', '#99ccd9'],
];

function toyBody(shape, x, y, size) {
  if (shape === 'circle') return Body.circle(x, y, size / 2);
  if (shape === 'bar') return Body.rectangle(x, y, size * 1.45, size * 0.46);
  if (shape === 'square') return Body.rectangle(x, y, size, size);
  if (['drop', 'pillow', 'capsule'].includes(shape)) {
    const points = shapePoints(
      x,
      y,
      size * 0.55,
      shape === 'capsule' ? 'pillow' : shape,
    ).filter((_, n) => n % 2 === 0);
    return Body.fromPolygon(
      shape === 'capsule'
        ? points.map((p) => ({
            x: x + (p.x - x) * 1.35,
            y: y + (p.y - y) * 0.6,
          }))
        : points,
    );
  }
  if (shape === 'kite')
    return Body.fromPolygon([
      { x, y: y - size * 0.65 },
      { x: x + size * 0.42, y },
      { x, y: y + size * 0.5 },
      { x: x - size * 0.42, y },
    ]);
  if (shape === 'ring') {
    const point = (angle, radius) => ({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    });
    return Body.compound(
      x,
      y,
      Array.from({ length: 12 }, (_, n) => {
        const a = (n * Math.PI) / 6,
          b = ((n + 1) * Math.PI) / 6,
          r = size * 0.52;
        return [
          point(a, r),
          point(b, r),
          point(b, r * 0.65),
          point(a, r * 0.65),
        ];
      }),
    );
  }
  const sides = {
    triangle: 3,
    pentagon: 5,
    hexagon: 6,
    octagon: 8,
    diamond: 4,
    star: 10,
  }[shape];
  const points = Array.from({ length: sides }, (_, n) => {
    const angle = (n / sides) * Math.PI * 2 - Math.PI / 2;
    const radius = size * 0.55 * (shape === 'star' && n % 2 ? 0.5 : 1);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
  return shape === 'star'
    ? Body.compound(
        x,
        y,
        points.map((point, n) => [
          { x: 0, y: 0 },
          point,
          points[(n + 1) % sides],
        ]),
      )
    : Body.fromPolygon(
        points.map((point) => ({ x: point.x + x, y: point.y + y })),
      );
}

function addToy(game, variant, x, y, size) {
  const [material, shape, color] = variants[variant % variants.length];
  const entity = game.addRigid(toyBody(shape, x, y, size), material, {
    color,
    face: false,
    sceneToy: 'entry',
  });
  if (entity)
    entity.body.bounce =
      material === 'superball' ? 0.88 : material === 'rubber' ? 0.75 : 0.3;
  return entity;
}

function entryToySize(game, initial = false) {
  const phone = globalThis.matchMedia?.('(max-width: 700px)').matches;
  return Math.max(
    phone ? 16 : initial ? 10 : 11,
    Math.min(
      game.H * (initial ? 0.24 : 0.26),
      game.W * (phone ? 0.2 : initial ? 0.12 : 0.13),
      34,
    ),
  );
}

export function buildEntryScene(game) {
  game.entryVariety = 0;
  game.entryBag = [];
  game.entryAutoCount = 0;
  game.entryNextSpawn = game.time + 2;
  const unit = entryToySize(game, true);
  const floor = game.H - game.world.floorInset;
  for (const [kind, x, height, scale] of [
    [0, 0.19, 0.5, 1],
    [5, 0.19, 1.48, 0.64],
    [1, 0.42, 0.23, 1.05],
    [4, 0.43, 0.85, 0.7],
    [2, 0.63, 0.4, 0.8],
    [3, 0.88, 0.43, 0.82],
    [6, 0.86, 1.27, 0.72],
  ])
    addToy(game, kind, game.W * x, floor - unit * height, unit * scale);
}

export function tickEntryScene(game) {
  if (game.time < game.entryNextSpawn) return;
  game.entryNextSpawn = game.time + 2;
  if (!game.budget.fits({ entities: 1, bodies: 1 })) {
    const oldest = [...game.entities.values()].find(
      (entity) =>
        !entity.workshopActor && !entity.bomb && !isHeld(game, entity),
    );
    if (!oldest) return;
    const p = game.position(oldest);
    game.fx.burst(p.x, p.y, oldest.color, 'spark', 4, 0.3);
    game.remove(oldest);
  }
  const hasMushroom = [...game.entities.values()].some(
    (e) => e.actorKind === 'moss',
  );
  if (
    !hasMushroom &&
    game.settings.entryMushroom !== false &&
    (game.random ?? Math.random)() < 0.25 &&
    game.actorWorld?.spawnActor('moss', 0, true)
  )
    return;
  addEntryToy(game, true);
}

export function addEntryToy(game, random = false) {
  if (!game.makeRoom('glass')) return;
  const baseSize = entryToySize(game);
  const small = random && game.entryAutoCount++ % 3 === 2;
  const size = random
    ? Math.max(
        7,
        baseSize * (small ? math.rand(0.38, 0.58) : math.rand(0.74, 1.05)),
      )
    : baseSize;
  const x = game.W * math.rand(0.25, 0.75),
    y = game.world.ceiling + size * 0.8;
  if (random && !game.entryBag.length)
    game.entryBag = variants.map((_, n) => n);
  const variant = random
    ? game.entryBag.splice(
        Math.floor(Math.random() * game.entryBag.length),
        1,
      )[0]
    : game.entryVariety++;
  if (addToy(game, variant, x, y, size))
    game.fx.burst(x, y, '#d7f5dc', 'spark', 5, 0.4);
}
