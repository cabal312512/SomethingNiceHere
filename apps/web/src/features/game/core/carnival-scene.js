import { objectHealth } from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
import { oval } from './assembly-geometry.js';
import { playroomPalette as p } from './playroom-palette.js';
import { buildCarnivalPavilion } from './carnival-pavilion.js';
const TAU = Math.PI * 2;

/** The wheel retains the shared motor, upright cabins and normal release mechanics. */
export function buildCarnival(game) {
  const { W, H } = game,
    top = game.world.ceiling,
    floor = H - 18,
    height = floor - top,
    portrait = W / Math.max(1, height) < 1.1,
    r = Math.min(W * (portrait ? 0.255 : 0.235), height * 0.335),
    u = r / 120,
    x = W * (portrait ? 0.31 : 0.315),
    y = top + r + 14 * u,
    group = 'wheel-' + game.time,
    links = [];
  const anchor = (e) => {
    if (!e) return e;
    const b = e.body;
    b._sceneInvInertia = b.invInertia;
    b.static = true;
    b.invMass = b.invInertia = 0;
    e.sceneAnchored = true;
    return e;
  };
  const add = (body, color, role, material = 'candy', structure = group) => {
    const e = game.addRigid(body, material, {
      color,
      hp: objectHealth.clayToy,
      maxHp: objectHealth.clayToy,
      detail: 'carnival',
      face: false,
      structure,
      buildDetail: { role },
    });
    if (e) {
      body.group = structure;
      body.bounce = 0.18;
      anchor(e);
    }
    return e;
  };
  const box = (
    cx,
    cy,
    w,
    h,
    color,
    role,
    material = 'wood',
    structure = group,
  ) =>
    add(Physics.Body.rectangle(cx, cy, w, h), color, role, material, structure);
  const link = (e, extra = {}) => {
    if (e)
      links.push({
        e,
        dx: e.body.x - x,
        dy: e.body.y - y,
        angle: e.body.angle,
        ...extra,
      });
  };

  // The broad A-frame stays put while the glass rim turns above it.
  box(x, floor - 5 * u, r * 1.45, 10 * u, p.wood, 'platform');
  for (const side of [-1, 1]) {
    const footX = x + side * r * 0.52,
      footY = floor - 9 * u,
      beam = box(
        (x + footX) / 2,
        (y + footY) / 2,
        10 * u,
        Math.hypot(x - footX, y - footY),
        p.mint,
        'support',
      );
    if (beam) {
      beam.body.angle = Math.atan2(y - footY, x - footX) + Math.PI / 2;
      beam.body.sync();
    }
  }
  // Real curved rim pieces meet edge to edge and can all be torn apart.
  for (let n = 0; n < 16; n++) {
    const a = (n * TAU) / 16,
      b = ((n + 1) * TAU) / 16,
      points = [];
    for (let k = 0; k <= 4; k++) {
      const t = a + ((b - a) * k) / 4;
      points.push({
        x: x + Math.cos(t) * (r + 2.5 * u),
        y: y + Math.sin(t) * (r + 2.5 * u),
      });
    }
    for (let k = 4; k >= 0; k--) {
      const t = a + ((b - a) * k) / 4;
      points.push({
        x: x + Math.cos(t) * (r - 2.5 * u),
        y: y + Math.sin(t) * (r - 2.5 * u),
      });
    }
    link(add(Physics.Body.fromPolygon(points), p.aqua, 'rim', 'glass'));
  }
  for (let n = 0; n < 8; n++) {
    const a = (n * TAU) / 8,
      dx = Math.cos(a),
      dy = Math.sin(a),
      arm = box(
        x + dx * r * 0.5,
        y + dy * r * 0.5,
        3.5 * u,
        r,
        p.ivory,
        'spoke',
      );
    if (arm) {
      arm.body.angle = a - Math.PI / 2;
      arm.body.sync();
      link(arm);
    }
  }
  for (let n = 0; n < 8; n++) {
    const a = (n * TAU) / 8,
      dx = Math.cos(a) * r,
      dy = Math.sin(a) * r,
      color = [p.mint, p.cream, p.blue, p.cream][n % 4];
    link(
      box(x + dx, y + dy + 11 * u, 33 * u, 25 * u, color, 'cabin', 'candy'),
      { upright: true, orbitDX: dx, orbitDY: dy, drop: 11 * u },
    );
    link(box(x + dx, y + dy - 3 * u, 38 * u, 5 * u, p.ivory, 'canopy'), {
      upright: true,
      orbitDX: dx,
      orbitDY: dy,
      drop: -3 * u,
    });
  }
  const root = add(
    Physics.Body.circle(x, y, 13 * u, { density: 1.5 }),
    p.honey,
    'hub',
    'candy',
  );
  if (!root) return;
  root.sceneMotor = { radius: r, speed: 0.38, group, unit: u };
  (game.eggAssemblies ??= []).push({ root, links, group, motor: true });

  // A cohesive little locomotive replaces the mixed-colour block pile at the right.
  const train = 'carnival-train-' + game.time,
    tx = W * (portrait ? 0.57 : 0.575),
    trainScale = Math.min(u * 0.95, W / (portrait ? 530 : 650)),
    ty = floor - 25 * trainScale,
    trainParts = [];
  const trainAdd = (body, color, role, material = 'candy') => {
    const e = add(body, color, role, material, train);
    if (e) trainParts.push(e);
    return e;
  };
  const tb = (dx, dy, w, h, color, role, material = 'candy') =>
    trainAdd(
      Physics.Body.rectangle(
        tx + dx * trainScale,
        ty + dy * trainScale,
        w * trainScale,
        h * trainScale,
      ),
      color,
      role,
      material,
    );
  // Boiler and cab share the same base; the roof and chimney meet their supports.
  tb(-16, -10, 56, 28, p.mint, 'train-body');
  tb(27, -22.5, 30, 53, p.cream, 'train-cab');
  tb(27, -31, 19, 21, p.glass, 'train-window', 'glass');
  tb(27, -52, 40, 6, p.coral, 'canopy');
  tb(-29, -35.5, 9, 23, p.wood, 'chimney', 'wood');
  tb(-29, -49, 17, 4, p.ivory, 'canopy');
  tb(0, 8, 91, 8, p.wood, 'platform', 'wood');
  for (const dx of [-28, 3, 30])
    trainAdd(
      Physics.Body.circle(
        tx + dx * trainScale,
        ty + 16 * trainScale,
        9 * trainScale,
      ),
      p.blue,
      'train-wheel',
    );
  trainAdd(
    oval(
      tx - 44 * trainScale,
      ty - 10 * trainScale,
      5 * trainScale,
      14 * trainScale,
    ),
    p.honey,
    'train-nose',
  );
  game.linkAssembly(trainParts, train);

  buildCarnivalPavilion(game, { add, box, u, top, floor, height, portrait });
  // A small, orderly stack echoes the cabins instead of adding six unrelated colours.
  const balls = 'carnival-balls-' + game.time;
  for (let n = 0; n < 3; n++) {
    const size = Math.min(14 * u, W * 0.035),
      cx = 12 + size * 0.5 + (n % 2) * size,
      cy = floor - size * 0.5 - Math.floor(n / 2) * size;
    add(
      Physics.Body.circle(cx, cy, size * 0.5),
      n === 1 ? p.honey : p.aqua,
      'ball',
      'candy',
      balls,
    );
  }
}
