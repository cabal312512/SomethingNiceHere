import { fragmentHidesCracks } from './detail-visibility.js';
const TAU = Math.PI * 2;
const geometry = new WeakMap();
const surfaces = new WeakMap();
function mix(hex, target, amount) {
  const a = parseInt(hex.slice(1), 16),
    b = parseInt(target.slice(1), 16);
  return (
    'rgb(' +
    [16, 8, 0]
      .map((shift) =>
        Math.round(
          ((a >> shift) & 255) +
            (((b >> shift) & 255) - ((a >> shift) & 255)) * amount,
        ),
      )
      .join(',') +
    ')'
  );
}
function line(c, draw, color, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  draw(c);
  c.stroke();
}
function shape(body) {
  const cached = geometry.get(body),
    { w, h } = body.visualMetrics();
  if (
    cached &&
    cached.radius === body.circle &&
    cached.local === body.local &&
    cached.w === w &&
    cached.h === h
  )
    return cached;
  const path = new Path2D(),
    r = body.circle;
  if (r) path.arc(0, 0, r, 0, TAU);
  else
    for (const points of body.localParts || [body.local]) {
      if (!points.length) continue;
      path.moveTo(points[0].x, points[0].y);
      for (let n = 1; n < points.length; n++)
        path.lineTo(points[n].x, points[n].y);
      path.closePath();
    }
  const left = r ? -r : Math.min(...body.local.map((p) => p.x)),
    top = r ? -r : Math.min(...body.local.map((p) => p.y)),
    bottom = r ? r : Math.max(...body.local.map((p) => p.y)),
    value = { path, w, h, left, top, bottom, radius: r, local: body.local };
  geometry.set(body, value);
  return value;
}
function sheen(c, x, y, w, h, opacity = 0.7) {
  c.save();
  c.globalAlpha *= opacity;
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, '#fffff5cf');
  glow.addColorStop(0.6, '#fffff55c');
  glow.addColorStop(1, '#fffff500');
  c.translate(x, y);
  c.rotate(-0.25);
  c.scale(Math.max(1, w), Math.max(1, h));
  c.fillStyle = glow;
  c.beginPath();
  c.arc(0, 0, 1, 0, TAU);
  c.fill();
  c.restore();
}
// The bevel follows the actual edges; it is not a second, unrelated inset shape.
function bevel(c, b, path, width, glass = false) {
  c.save();
  c.clip(path);
  if (b.circle) {
    const edge = c.createLinearGradient(
      -b.circle,
      -b.circle,
      b.circle,
      b.circle,
    );
    edge.addColorStop(0, '#fffff8bb');
    edge.addColorStop(0.4, '#f0ffff2e');
    edge.addColorStop(1, '#3b718426');
    c.strokeStyle = edge;
    c.lineWidth = width * 2;
    c.stroke(path);
  } else
    for (const points of b.localParts || [b.local]) {
      for (let n = 0; n < points.length; n++) {
        const p = points[n],
          q = points[(n + 1) % points.length],
          dx = q.x - p.x,
          dy = q.y - p.y,
          len = Math.hypot(dx, dy) || 1,
          nx = dy / len,
          ny = -dx / len,
          light = nx * -0.65 + ny * -0.76;
        c.fillStyle =
          light > 0
            ? 'rgba(255,255,245,' + light * (glass ? 0.48 : 0.32) + ')'
            : 'rgba(42,79,98,' + -light * 0.085 + ')';
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(q.x, q.y);
        c.lineTo(q.x - nx * width, q.y - ny * width);
        c.lineTo(p.x - nx * width, p.y - ny * width);
        c.closePath();
        c.fill();
      }
    }
  c.restore();
}
function woodGrain(c, w, h) {
  const vertical = h > w * 1.3,
    length = vertical ? h : w,
    breadth = vertical ? w : h;
  if (breadth < 5 || length < 16) return;
  c.save();
  if (vertical) c.rotate(Math.PI / 2);
  for (const offset of [-0.22, 0.18]) {
    line(
      c,
      (q) => {
        q.moveTo(-length * 0.46, breadth * offset);
        q.bezierCurveTo(
          -length * 0.15,
          breadth * (offset + 0.11),
          length * 0.13,
          breadth * (offset - 0.1),
          length * 0.45,
          breadth * offset,
        );
      },
      '#76543721',
      0.65,
    );
    line(
      c,
      (q) => {
        q.moveTo(-length * 0.42, breadth * offset - 0.9);
        q.quadraticCurveTo(
          0,
          breadth * (offset + 0.08) - 0.9,
          length * 0.42,
          breadth * offset - 0.9,
        );
      },
      '#fff8d92b',
      0.65,
    );
  }
  c.restore();
}
function paintBalloon(c, e, info) {
  const { path, w, h, top, bottom } = info;
  const base = c.createLinearGradient(0, top, 0, bottom);
  base.addColorStop(0, '#cdbbf4');
  base.addColorStop(0.5, '#b99de8');
  base.addColorStop(1, '#ac8fd3');
  c.fillStyle = base;
  c.fill(path);
  c.save();
  c.clip(path);
  // Five fabric gores share one contour and one light source.
  const gore = (q, edge, reverse = false) => {
    const topX = edge * w * 0.12,
      middleX = edge * w * 0.55,
      footX = edge * w * 0.065;
    if (!reverse) {
      q.moveTo(topX, top - h * 0.04);
      q.bezierCurveTo(
        middleX * 1.22,
        top + h * 0.15,
        middleX * 1.07,
        top + h * 0.65,
        footX,
        bottom + h * 0.02,
      );
    } else {
      q.lineTo(footX, bottom + h * 0.02);
      q.bezierCurveTo(
        middleX * 1.07,
        top + h * 0.65,
        middleX * 1.22,
        top + h * 0.15,
        topX,
        top - h * 0.04,
      );
    }
  };
  for (const [a, b, color] of [
    [-0.62, -0.2, '#efd9b8'],
    [0.2, 0.62, '#d8c6f1'],
  ]) {
    const panel = new Path2D();
    gore(panel, a);
    gore(panel, b, true);
    panel.closePath();
    c.fillStyle = color;
    c.fill(panel);
  }
  const volume = c.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  volume.addColorStop(0, '#6a599f35');
  volume.addColorStop(0.23, '#ffffed38');
  volume.addColorStop(0.45, '#ffffef18');
  volume.addColorStop(0.78, '#5d4c901d');
  volume.addColorStop(1, '#5d4c9030');
  c.fillStyle = volume;
  c.fill(path);
  for (const edge of [-0.62, -0.2, 0.2, 0.62]) {
    const seam = new Path2D();
    gore(seam, edge);
    c.strokeStyle = '#fff7eb4d';
    c.lineWidth = Math.max(0.55, w * 0.006);
    c.stroke(seam);
  }
  sheen(c, -w * 0.22, top + h * 0.22, w * 0.18, h * 0.17, 0.54);
  const warm = c.createLinearGradient(0, top + h * 0.7, 0, bottom);
  warm.addColorStop(0, '#f9cda400');
  warm.addColorStop(1, '#f9cda42b');
  c.fillStyle = warm;
  c.fill(path);
  c.restore();
  c.strokeStyle = '#eadffaaf';
  c.lineWidth = 1;
  c.stroke(path);
}
function paintLocalMaterial(c, e, info) {
  const b = e.body,
    { path, w, h, top, bottom } = info,
    small = Math.min(w, h),
    glass = e.material === 'glass',
    round = !!b.circle,
    rubber = e.material === 'rubber' || e.material === 'superball',
    role = e.buildDetail?.role;
  if (e.villagePart === 'balloon') {
    paintBalloon(c, e, info);
    return;
  }
  const softLight = round && (rubber || glass),
    wood = e.material === 'wood';
  const grad = softLight
    ? c.createRadialGradient(
        -w * 0.23,
        -h * 0.28,
        0,
        w * 0.04,
        h * 0.1,
        Math.max(w, h) * 0.65,
      )
    : c.createLinearGradient(
        wood && h > w ? -w * 0.5 : 0,
        top,
        wood && h > w ? w * 0.5 : 0,
        bottom,
      );
  grad.addColorStop(
    0,
    mix(e.color, '#fffae8', glass ? 0.6 : rubber ? 0.25 : wood ? 0.17 : 0.13),
  );
  grad.addColorStop(softLight ? 0.52 : 0.38, e.color);
  grad.addColorStop(
    1,
    mix(
      e.color,
      e.material === 'wood' ? '#77593c' : '#4e6c91',
      glass ? 0.15 : rubber ? 0.13 : wood ? 0.1 : 0.07,
    ),
  );
  c.fillStyle = grad;
  c.globalAlpha = glass ? 0.69 : 1;
  c.fill(path);
  c.globalAlpha = 1;
  c.save();
  c.clip(path);
  if (glass) {
    const reflection = c.createLinearGradient(-w * 0.5, top, w * 0.5, bottom);
    reflection.addColorStop(0, '#ffffef00');
    reflection.addColorStop(0.25, '#f9ffff00');
    reflection.addColorStop(0.32, '#f9ffff43');
    reflection.addColorStop(0.4, '#f9ffff43');
    reflection.addColorStop(0.42, '#f9ffff00');
    reflection.addColorStop(0.64, '#f9ffff00');
    reflection.addColorStop(0.67, '#f9ffff1f');
    reflection.addColorStop(0.7, '#f9ffff00');
    c.fillStyle = reflection;
    c.fill(path);
    bevel(c, b, path, Math.max(1.5, Math.min(4.5, small * 0.085)), true);
  } else if (e.material === 'wood') {
    if (role !== 'roof') woodGrain(c, w, h);
    bevel(c, b, path, Math.max(0.9, Math.min(3, small * 0.1)));
  } else if (e.material === 'ice') {
    const points = b.circle ? [] : b.local,
      origin = { x: -w * 0.08, y: -h * 0.09 };
    for (let n = 0; n < points.length; n++) {
      c.fillStyle = n % 2 ? '#d4efff27' : '#fffff62e';
      c.beginPath();
      c.moveTo(origin.x, origin.y);
      c.lineTo(points[n].x, points[n].y);
      c.lineTo(
        points[(n + 1) % points.length].x,
        points[(n + 1) % points.length].y,
      );
      c.closePath();
      c.fill();
    }
    bevel(c, b, path, Math.max(1.5, small * 0.055), true);
  } else if (rubber) {
    if (e.material === 'superball')
      line(
        c,
        (q) => q.ellipse(0, 0, w * 0.44, h * 0.16, -0.55, 0, TAU),
        '#efffe9a6',
        Math.max(1.2, small * 0.065),
      );
    // Fine moulded rubber has a matte surface rather than a glass reflection.
    if (small > 24)
      for (let row = -5; row <= 5; row++)
        for (let col = -5; col <= 5; col++) {
          const x = (col + (row % 2) * 0.5) * small * 0.095,
            y = row * small * 0.095;
          c.fillStyle = '#f8ffe91c';
          c.beginPath();
          c.arc(x, y, 0.38, 0, TAU);
          c.fill();
        }
    if (e.material === 'superball')
      sheen(c, -w * 0.23, -h * 0.3, w * 0.12, h * 0.05, 0.55);
    bevel(c, b, path, Math.max(0.65, small * 0.012));
  } else {
    bevel(c, b, path, Math.max(0.85, Math.min(2.3, small * 0.045)));
    if (round || (!role && !e.detail))
      sheen(c, -w * 0.2, -h * 0.3, w * 0.18, h * 0.04, 0.4);
    if (e.detail === 'stud') {
      c.fillStyle = '#ffffed2d';
      c.strokeStyle = '#ffffe88c';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(
        -small * 0.21,
        -small * 0.2,
        small * 0.42,
        small * 0.36,
        small * 0.1,
      );
      c.fill();
      c.stroke();
    }
  }
  c.restore();
  c.strokeStyle = glass ? '#e1f8faad' : mix(e.color, '#fbfff0', 0.45);
  c.lineWidth = e.gen ? 0.65 : 0.85;
  c.stroke(path);
}
/** Cache the static material, leaving movement, faces, damage and flashes live. */
export function paintRigidMaterial(renderer, c, e, time) {
  const b = e.body,
    info = shape(b),
    { w, h, path } = info,
    transform = c.getTransform(),
    density = Math.min(3, Math.max(1.5, Math.hypot(transform.a, transform.b))),
    key = [
      e.color,
      e.material,
      e.detail,
      e.villagePart,
      e.gen,
      info.w,
      info.h,
      info.radius,
      density,
    ].join('|');
  let surface = surfaces.get(e);
  if (!surface || surface.key !== key || surface.info !== info) {
    const scale = density,
      pad = 2,
      canvas = document.createElement('canvas');
    canvas.width = Math.ceil((w + pad * 2) * scale);
    canvas.height = Math.ceil((h + pad * 2) * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.translate(-info.left + pad, -info.top + pad);
    paintLocalMaterial(ctx, e, info);
    surface = {
      key,
      info,
      canvas,
      x: info.left - pad,
      y: info.top - pad,
      w: canvas.width / scale,
      h: canvas.height / scale,
    };
    surfaces.set(e, surface);
  }
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  c.drawImage(surface.canvas, surface.x, surface.y, surface.w, surface.h);
  const small = Math.min(w, h);
  if (!e.gen && !e.detail && e.face !== false && e.seed > 0.74 && small > 28)
    renderer.face(
      c,
      0,
      h * 0.04,
      small * 0.19,
      0,
      Math.sin(time * 0.8 + e.seed * 10) > 0.998,
    );
  const damage = Math.max(0, Math.min(1, 1 - e.hp / e.maxHp));
  if (damage > 0.12 && !fragmentHidesCracks(e, w, h, c, renderer.game.dpr)) {
    c.save();
    c.clip(path);
    for (let n = 0; n < Math.ceil(damage * 3); n++) {
      const a = e.seed * TAU + n * 2.1;
      line(
        c,
        (q) => {
          q.moveTo(Math.cos(a) * w * 0.48, Math.sin(a) * h * 0.48);
          q.lineTo(
            Math.cos(a + 0.15) * w * 0.14,
            Math.sin(a + 0.15) * h * 0.14,
          );
          q.lineTo(
            Math.cos(a - 0.22) * w * 0.07,
            Math.sin(a - 0.22) * h * 0.07,
          );
        },
        e.material === 'glass' ? '#f4ffffcf' : '#586c7b80',
        0.85,
      );
    }
    c.restore();
  }
  c.restore();
}
function roofTiles(c, w, h, top) {
  // Only three broad courses; the roof silhouette clips the row ends cleanly.
  const step = w / 7;
  for (let row = 1; row <= 3; row++) {
    const y = top + h * (0.16 + row * 0.22);
    line(
      c,
      (q) => {
        q.moveTo(-w, y);
        for (let n = -7; n < 8; n++) {
          const x = (n + (row % 2) * 0.5) * step;
          q.moveTo(x, y);
          q.quadraticCurveTo(x + step * 0.5, y + h * 0.055, x + step, y);
        }
      },
      '#66558a29',
      0.7,
    );
  }
}
function windowPane(c, w, h, arched = false) {
  const pane = new Path2D();
  if (arched) {
    pane.moveTo(-w / 2, h / 2);
    pane.lineTo(-w / 2, -h * 0.1);
    pane.quadraticCurveTo(0, -h * 0.88, w / 2, -h * 0.1);
    pane.lineTo(w / 2, h / 2);
    pane.closePath();
  } else pane.roundRect(-w / 2, -h / 2, w, h, Math.min(3, w * 0.1));
  const glass = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  glass.addColorStop(0, '#c8f4ee');
  glass.addColorStop(0.55, '#89c3d2');
  glass.addColorStop(1, '#6299bd');
  c.fillStyle = '#6f98ad6b';
  c.save();
  c.translate(0, 1.5);
  c.fill(pane);
  c.restore();
  c.fillStyle = glass;
  c.fill(pane);
  c.strokeStyle = '#fcf7df';
  c.lineWidth = Math.max(1.25, w * 0.07);
  c.stroke(pane);
  c.save();
  c.clip(pane);
  line(
    c,
    (q) => {
      q.moveTo(-w * 0.4, -h * 0.11);
      q.lineTo(w * 0.2, -h * 0.48);
    },
    '#f4ffffab',
    Math.max(1, w * 0.06),
  );
  c.restore();
  line(
    c,
    (q) => {
      q.moveTo(0, -h * 0.36);
      q.lineTo(0, h * 0.43);
    },
    '#f5f3d7d9',
    Math.max(0.7, w * 0.035),
  );
}
export function paintBuildingDetail(c, e) {
  const b = e.body,
    { path, w, h, top, bottom } = shape(b),
    role = e.buildDetail.role;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  c.clip(path);
  c.lineCap = 'round';
  if (role === 'window') windowPane(c, w * 0.4, h * 0.65, true);
  else if (role === 'cabin') {
    c.save();
    c.translate(0, -h * 0.09);
    windowPane(c, w * 0.72, h * 0.38);
    c.restore();
    line(
      c,
      (q) => {
        q.moveTo(-w * 0.32, h * 0.27);
        q.lineTo(w * 0.32, h * 0.27);
      },
      '#f9edd8a8',
      Math.max(0.8, h * 0.05),
    );
  } else if (role === 'roof') roofTiles(c, w, h, top);
  else if (role === 'bridge') {
    for (let n = -3; n <= 3; n++)
      line(
        c,
        (q) => {
          q.moveTo(n * w * 0.13, top);
          q.lineTo(n * w * 0.13, bottom);
        },
        '#74567a40',
        0.8,
      );
  } else if (role === 'flag' || role === 'banner') {
    const silk = c.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    silk.addColorStop(0, '#fff9d42b');
    silk.addColorStop(0.35, '#fff9d457');
    silk.addColorStop(1, '#fff9d400');
    c.fillStyle = silk;
    c.fill(path);
    line(
      c,
      (q) => {
        q.moveTo(-w * 0.38, top + h * 0.15);
        q.lineTo(-w * 0.38, bottom - h * 0.1);
      },
      '#f7f1dd80',
      0.8,
    );
  } else if (role === 'hub') {
    c.fillStyle = '#bc8e62';
    c.beginPath();
    c.arc(0, 0, w * 0.105, 0, TAU);
    c.fill();
    c.strokeStyle = '#ffecc6b3';
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(0, 0, w * 0.29, 0, TAU);
    c.stroke();
  }
  c.restore();
}
export function paintVillageDetail(renderer, c, e, time) {
  if (e.sceneToy !== 'village' || e.gen) return;
  const b = e.body,
    { path, w, h, top, bottom } = shape(b),
    part = e.villagePart;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  c.clip(path);
  c.lineCap = 'round';
  if (part === 'window') {
    windowPane(c, w * 0.68, h * 0.76);
    line(
      c,
      (q) => {
        q.moveTo(-w * 0.32, 0);
        q.lineTo(w * 0.32, 0);
      },
      '#f8f3ddc9',
      1,
    );
  } else if (part === 'roof') roofTiles(c, w, h, top);
  else if (part === 'basket') {
    const wicker = c.createLinearGradient(0, top, 0, bottom);
    wicker.addColorStop(0, '#e5c397');
    wicker.addColorStop(0.5, '#d5ae7d');
    wicker.addColorStop(1, '#af855b');
    c.fillStyle = wicker;
    c.fill(path);
    const step = Math.max(3, w / 6);
    for (let n = 1; n <= 3; n++) {
      const y = top + (h * n) / 4;
      line(
        c,
        (q) => {
          q.moveTo(-w / 2, y);
          q.lineTo(w / 2, y);
        },
        '#f7dfb585',
        Math.max(0.7, h * 0.055),
      );
      for (let x = -w / 2 + step * (n % 2 ? 0.5 : 1); x < w / 2; x += step)
        line(
          c,
          (q) => {
            q.moveTo(x, y - h * 0.1);
            q.lineTo(x, y + h * 0.1);
          },
          '#92704a4d',
          0.6,
        );
    }
    c.fillStyle = '#f3dab0';
    c.fillRect(-w / 2, top, w, Math.max(1.6, h * 0.15));
    c.fillStyle = '#926a4840';
    c.fillRect(-w / 2, top + h * 0.16, w, Math.max(0.6, h * 0.035));
  } else if (part === 'sun')
    renderer.face(
      c,
      0,
      h * 0.03,
      w * 0.13,
      0,
      Math.sin(time * 0.75 + e.seed * 8) > 0.998,
    );
  else if (part === 'kite') {
    line(
      c,
      (q) => {
        q.moveTo(0, top);
        q.lineTo(0, bottom);
        q.moveTo(-w * 0.48, 0);
        q.lineTo(w * 0.48, 0);
      },
      '#f5ffe6ba',
      0.85,
    );
    c.fillStyle = '#f6fff42e';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w * 0.48, 0);
    c.lineTo(0, bottom);
    c.fill();
  }
  c.restore();
  if (part === 'kite') {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    line(
      c,
      (q) => {
        q.moveTo(0, bottom);
        q.bezierCurveTo(-w * 0.4, h * 0.86, w * 0.3, h * 1.1, 0, h * 1.4);
      },
      '#e9fff0a0',
      0.9,
    );
    for (const k of [0.78, 1.12]) {
      c.fillStyle = k < 1 ? '#e9d7f7' : '#f5d0c5';
      c.beginPath();
      c.moveTo(0, h * k);
      c.lineTo(-4, h * k - 3);
      c.lineTo(-4, h * k + 3);
      c.lineTo(4, h * k - 3);
      c.lineTo(4, h * k + 3);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
}
function softPath(points) {
  const p = new Path2D(),
    last = points.at(-1),
    first = points[0];
  p.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  for (let n = 0; n < points.length; n++) {
    const a = points[n],
      b = points[(n + 1) % points.length];
    p.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  p.closePath();
  return p;
}
export function paintSoftMaterial(renderer, c, e, time) {
  const points = e.soft.polygon();
  if (!points.length) return;
  const left = Math.min(...points.map((p) => p.x)),
    right = Math.max(...points.map((p) => p.x)),
    top = Math.min(...points.map((p) => p.y)),
    bottom = Math.max(...points.map((p) => p.y)),
    w = right - left,
    h = bottom - top,
    x = (left + right) / 2,
    y = (top + bottom) / 2,
    r = Math.min(w, h) / 2,
    path = softPath(points),
    cloud = e.sceneToy === 'village-cloud',
    clay = e.material === 'clay',
    foam = e.material === 'foam';
  c.save();
  c.clip(path);
  // A stretched radial light gives a soft body volume even as it is squeezed.
  c.save();
  c.translate(x, y);
  c.scale(Math.max(0.1, w / 2), Math.max(0.1, h / 2));
  const volume = c.createRadialGradient(-0.35, -0.45, 0.05, 0.1, 0.12, 1.35);
  volume.addColorStop(
    0,
    cloud ? '#fffffc' : mix(e.color, '#fff6dd', clay ? 0.32 : 0.48),
  );
  volume.addColorStop(0.48, cloud ? '#edfaff' : e.color);
  volume.addColorStop(
    1,
    cloud ? '#a7d8e9' : mix(e.color, '#4a6285', clay ? 0.17 : 0.23),
  );
  c.fillStyle = volume;
  c.fillRect(-1.5, -1.5, 3, 3);
  c.restore();
  const rim = c.createLinearGradient(0, top, 0, bottom);
  rim.addColorStop(0, '#ffffefba');
  rim.addColorStop(0.42, '#ffffef00');
  rim.addColorStop(0.65, '#ffffef00');
  rim.addColorStop(1, cloud ? '#81bdd957' : '#335c7c42');
  c.strokeStyle = rim;
  c.lineWidth = Math.max(3, r * (cloud ? 0.1 : 0.075));
  c.stroke(path);
  if (cloud) {
    for (const [xx, yy, rr] of [
      [-0.55, -0.03, 0.62],
      [0, -0.31, 0.75],
      [0.58, 0.05, 0.56],
    ]) {
      const glow = c.createRadialGradient(
        x + xx * r,
        y + yy * r,
        0,
        x + xx * r,
        y + yy * r,
        rr * r,
      );
      glow.addColorStop(0, '#fffffc82');
      glow.addColorStop(1, '#fffffc00');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(x + xx * r, y + yy * r, rr * r, 0, TAU);
      c.fill();
    }
  } else {
    sheen(
      c,
      x - w * 0.2,
      top + h * 0.24,
      w * (clay ? 0.2 : 0.24),
      h * (clay ? 0.09 : 0.1),
      clay ? 0.35 : 0.8,
    );
    if (foam)
      for (let row = -2; row <= 2; row++)
        for (let col = -3; col <= 3; col++) {
          const xx = x + (col + (row % 2) * 0.5) * r * 0.24,
            yy = y + row * r * 0.25;
          if (Math.hypot((xx - x) / r, (yy - y) / r) > 0.78) continue;
          c.fillStyle = '#386e7114';
          c.beginPath();
          c.arc(xx, yy, Math.max(0.6, r * 0.012), 0, TAU);
          c.fill();
        }
    if (!clay && !foam)
      for (const [xx, yy, rr] of [
        [0.34, 0.34, 0.055],
        [-0.38, 0.27, 0.035],
      ]) {
        c.strokeStyle = '#e6fff785';
        c.fillStyle = '#e6fff724';
        c.lineWidth = 0.8;
        c.beginPath();
        c.arc(x + xx * r, y + yy * r, Math.max(1.2, r * rr), 0, TAU);
        c.fill();
        c.stroke();
      }
  }
  if (e.clayShape === 'flower') {
    const center = c.createRadialGradient(
      x - r * 0.08,
      y - r * 0.12,
      0,
      x,
      y,
      r * 0.32,
    );
    center.addColorStop(0, '#ffeeb9');
    center.addColorStop(1, '#f3ba89');
    c.fillStyle = center;
    c.beginPath();
    c.arc(x, y, r * 0.32, 0, TAU);
    c.fill();
  }
  if (e.clayShape === 'cat' && !e.soft.molding)
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(x + sign * r * 0.69, top + h * 0.19);
      c.rotate(sign * 0.35);
      c.fillStyle = '#f6c3e052';
      c.beginPath();
      c.moveTo(0, -r * 0.15);
      c.quadraticCurveTo(r * 0.12, -r * 0.05, r * 0.13, r * 0.2);
      c.quadraticCurveTo(0, r * 0.23, -r * 0.12, r * 0.12);
      c.closePath();
      c.fill();
      c.restore();
    }
  c.restore();
  c.strokeStyle = cloud ? '#fafff5ca' : mix(e.color, '#ffffef', 0.48);
  c.lineWidth = 1.15;
  c.stroke(path);
  const strain =
    Math.max(0, w / (e.soft.radius * 2) - 1) +
    Math.max(0, h / (e.soft.radius * 2) - 1);
  if (r > 13 && e.clayShape !== 'star')
    renderer.face(
      c,
      x,
      y + (cloud ? 0.08 : 0.02) * h,
      r * (cloud ? 0.17 : 0.2),
      e.soft.molding ? 0.6 : strain,
      Math.sin(time * 0.8 + e.seed * 10) > 0.998,
    );
}
export function paintDamageFlash(c, e) {
  if (e.workshopActor || e.flash <= 0.025) return;
  c.save();
  c.globalAlpha *= Math.min(0.42, e.flash * 0.45);
  c.fillStyle = '#faffef';
  c.strokeStyle = '#f6fff0';
  c.lineWidth = 1.4;
  if (e.kind === 'soft') {
    const points = e.soft.polygon();
    if (points.length) {
      const p = softPath(points);
      c.fill(p);
      c.stroke(p);
    }
  } else {
    const b = e.body;
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    if (e.ufo) {
      c.beginPath();
      c.ellipse(0, b.circle * 0.08, b.circle, b.circle * 0.3, 0, 0, TAU);
      c.fill();
    } else {
      c.fill(shape(b).path);
      c.stroke(shape(b).path);
    }
  }
  c.restore();
}
