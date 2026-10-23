import { Physics } from './physics.js';
import { oval } from './assembly-geometry.js';
import { playroomPalette as p } from './playroom-palette.js';
const TAU = Math.PI * 2;

/** A second ride uses the same independent assembly motor and upright links as the wheel. */
export function buildCarnivalPavilion(
  game,
  { add, box, u, top, floor, height, portrait },
) {
  const { W } = game,
    cx = W * 0.8,
    radius = Math.min(83 * u, W * (portrait ? 0.135 : 0.16)),
    roofY = top + height * 0.25,
    roofH = radius * 0.45,
    group = 'carnival-pavilion-' + game.time,
    drop = height * 0.42,
    links = [];
  const pole = box(
    cx,
    (roofY + floor) / 2,
    6 * u,
    floor - roofY,
    p.ivory,
    'support',
    'wood',
    group,
  );
  if (pole) pole.body.bounce = 0.15;
  box(cx, floor - 5 * u, 32 * u, 10 * u, p.wood, 'platform', 'wood', group);
  for (let n = 0; n < 3; n++) {
    const a = (n * TAU) / 3,
      dx = Math.cos(a) * radius * 0.67,
      dy = Math.sin(a) * radius * 0.67,
      rope = box(
        cx + dx,
        roofY + dy * 0.18 + drop / 2,
        1.8 * u,
        drop,
        p.wood,
        'swing-cord',
        'wood',
        group,
      ),
      seat = box(
        cx + dx,
        roofY + dy * 0.18 + drop,
        24 * u,
        18 * u,
        [p.mint, p.blue, p.cream][n],
        'swing-seat',
        'candy',
        group,
      );
    for (const [e, offset] of [
      [rope, drop / 2],
      [seat, drop],
    ])
      if (e)
        links.push({
          e,
          dx,
          dy: dy * 0.18 + offset,
          angle: 0,
          upright: true,
          orbitDX: dx,
          orbitDY: dy,
          orbitScaleY: 0.18,
          drop: offset,
        });
  }
  const roofPoints = [{ x: cx - radius, y: roofY }];
  for (let n = 0; n <= 12; n++) {
    const t = (n / 12) * Math.PI;
    roofPoints.push({
      x: cx - Math.cos(t) * radius,
      y: roofY - Math.sin(t) * roofH - 4 * u,
    });
  }
  roofPoints.push({ x: cx + radius, y: roofY });
  add(
    Physics.Body.fromPolygon(roofPoints),
    p.cream,
    'carousel-canopy',
    'candy',
    group,
  );
  add(
    oval(cx, roofY, radius + 3 * u, 5 * u),
    p.mint,
    'carousel-valance',
    'candy',
    group,
  );
  box(
    cx,
    roofY - roofH - 12 * u,
    2 * u,
    19 * u,
    p.wood,
    'flagpole',
    'wood',
    group,
  );
  add(
    Physics.Body.fromPolygon([
      { x: cx, y: roofY - roofH - 21 * u },
      { x: cx + 17 * u, y: roofY - roofH - 15 * u },
      { x: cx, y: roofY - roofH - 9 * u },
    ]),
    p.coral,
    'flag',
    'candy',
    group,
  );
  const root = add(
    Physics.Body.circle(cx, roofY, 5 * u),
    p.honey,
    'hub',
    'candy',
    group,
  );
  if (root) {
    root.sceneMotor = { radius: radius * 0.67, speed: 0.55, unit: u, group };
    (game.eggAssemblies ??= []).push({ root, links, group, motor: true });
  }

  // A small ticket booth sits under the ride, clear of its chairs and the train.
  const booth = 'carnival-booth-' + game.time,
    x = W * 0.915,
    w = Math.min(62 * u, W * 0.17);
  box(x, floor - 29 * u, w, 52 * u, p.cream, 'booth', 'candy', booth);
  box(
    x,
    floor - 36 * u,
    w * 0.63,
    25 * u,
    p.glass,
    'ticket-window',
    'glass',
    booth,
  );
  box(x, floor - 19 * u, w * 0.81, 4 * u, p.wood, 'counter', 'wood', booth);
  box(x, floor - 4 * u, w * 1.12, 8 * u, p.wood, 'platform', 'wood', booth);
  add(
    Physics.Body.fromPolygon([
      { x: x - w * 0.64, y: floor - 56 * u },
      { x, y: floor - 79 * u },
      { x: x + w * 0.64, y: floor - 56 * u },
    ]),
    p.mint,
    'roof',
    'candy',
    booth,
  );
  box(x, floor - 56 * u, w * 1.28, 4 * u, p.ivory, 'canopy', 'wood', booth);
}
