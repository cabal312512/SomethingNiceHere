import type { CanvasBody } from '@snh/contracts/canvas';
type Context = CanvasRenderingContext2D;
type Point = [number, number];
type Stroke = Extract<CanvasBody, { kind: 'stroke' }>;
const tau = Math.PI * 2;
function mix(color: string, other: string, amount: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(color.slice(i, i + 2), 16) * (1 - amount) +
            parseInt(other.slice(i, i + 2), 16) * amount,
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function random(id: string) {
  let seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
/** Midpoint curves stay inside the saved path's convex hull. */
function soften(input: Point[]) {
  const points = input.filter(
    (p, i) =>
      !i || Math.hypot(p[0] - input[i - 1]![0], p[1] - input[i - 1]![1]) > 0.01,
  );
  if (points.length < 3) return points;
  const result: Point[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const from = result.at(-1)!,
      control = points[i]!,
      after = points[i + 1]!,
      to: Point = [(control[0] + after[0]) / 2, (control[1] + after[1]) / 2],
      steps = Math.max(
        2,
        Math.ceil(
          (Math.hypot(from[0] - control[0], from[1] - control[1]) +
            Math.hypot(to[0] - control[0], to[1] - control[1])) /
            5,
        ),
      );
    for (let j = 1; j <= steps; j++) {
      const t = j / steps,
        u = 1 - t;
      result.push([
        u * u * from[0] + 2 * u * t * control[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * control[1] + t * t * to[1],
      ]);
    }
  }
  result.push(points.at(-1)!);
  return result;
}
function path(ctx: Context, points: Point[]) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
}
function circle(ctx: Context, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
}
function oval(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, tau);
}
function scatter(
  points: Point[],
  spacing: number,
  draw: (x: number, y: number, angle: number, index: number) => void,
) {
  if (!points.length) return;
  let rest = 0,
    index = 0;
  const next = points[1] ?? points[0]!;
  draw(
    ...points[0]!,
    Math.atan2(next[1] - points[0]![1], next[0] - points[0]![0]),
    index++,
  );
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!distance) continue;
    for (let at = spacing - rest; at <= distance; at += spacing)
      draw(
        a[0] + ((b[0] - a[0]) * at) / distance,
        a[1] + ((b[1] - a[1]) * at) / distance,
        Math.atan2(b[1] - a[1], b[0] - a[0]),
        index++,
      );
    rest = (rest + distance) % spacing;
  }
}
function sparkle(ctx: Context, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r);
  ctx.closePath();
}
function leaf(
  ctx: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  angle: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -height * 0.3, -width, -height * 0.9, 0, -height);
  ctx.bezierCurveTo(width, -height * 0.65, width, -height * 0.2, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#f1ffe06b';
  ctx.lineWidth = 0.6;
  path(ctx, [
    [0, -1],
    [0, -height * 0.82],
  ]);
  ctx.stroke();
  ctx.restore();
}
function ribbon(ctx: Context, points: Point[], size: number, color: string) {
  if (points.length === 1) {
    ctx.fillStyle = mix(color, '#b6dacc', 0.22);
    circle(ctx, points[0]![0], points[0]![1], size * 0.55 + 2);
    ctx.fill();
    return;
  }
  const left: Point[] = [],
    right: Point[] = [],
    seam: Point[] = [];
  points.forEach((p, i) => {
    const before = points[Math.max(0, i - 1)]!,
      after = points[Math.min(points.length - 1, i + 1)]!,
      a = Math.atan2(after[1] - before[1], after[0] - before[0]),
      nx = -Math.sin(a),
      ny = Math.cos(a),
      r = (size * 0.55 + 2.5) * (0.78 + 0.2 * Math.sin(i * 0.13));
    left.push([p[0] + nx * r, p[1] + ny * r]);
    right.push([p[0] - nx * r, p[1] - ny * r]);
    seam.push([p[0] + nx * r * 0.46, p[1] + ny * r * 0.46]);
  });
  const first = points[0]!,
    last = points.at(-1)!,
    paint = ctx.createLinearGradient(
      first[0],
      first[1],
      last[0] + 1,
      last[1] + 1,
    );
  paint.addColorStop(0, mix(color, '#9ad8ca', 0.28));
  paint.addColorStop(0.5, mix(color, '#e6aeca', 0.44));
  paint.addColorStop(1, mix(color, '#b6b1e5', 0.2));
  ctx.strokeStyle = paint;
  ctx.lineWidth = size + 3;
  path(ctx, points);
  ctx.stroke();
  path(ctx, [...left, ...right.reverse()]);
  ctx.closePath();
  ctx.fillStyle = paint;
  ctx.fill();
  ctx.strokeStyle = mix(color, '#fff4d4', 0.6) + 'b8';
  ctx.lineWidth = Math.max(0.75, size * 0.08);
  path(ctx, seam);
  ctx.stroke();
  scatter(points, 50 + size, (x, y, a, i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = mix(color, i % 2 ? '#fff4d4' : '#507c90', 0.38) + '6b';
    ctx.lineWidth = 0.7;
    path(ctx, [
      [-2, -size * 0.4],
      [2, size * 0.4],
    ]);
    ctx.stroke();
    ctx.restore();
  });
}
function garden(
  ctx: Context,
  points: Point[],
  size: number,
  color: string,
  rand: () => number,
  detailed: boolean,
) {
  scatter(points, 17 + size * 1.5, (x, y, _a, i) => {
    const stem = 10 + size * 0.5 + rand() * 3,
      lean = (rand() - 0.5) * 9,
      r = 3 + size * 0.24,
      flowerColor =
        i % 4 === 1
          ? mix(color, '#f1c87d', 0.7)
          : i % 4 === 2
            ? mix(color, '#edb6cb', 0.45)
            : color;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#70a38a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.quadraticCurveTo(lean - 3, -stem * 0.5, lean, -stem);
    ctx.stroke();
    leaf(
      ctx,
      lean * 0.3,
      -stem * 0.3,
      3 + size * 0.08,
      7 + size * 0.17,
      -1.0,
      '#91bc91',
    );
    if (i % 2)
      leaf(
        ctx,
        lean * 0.45,
        -stem * 0.58,
        2.5 + size * 0.07,
        6 + size * 0.14,
        0.85,
        '#a4c48f',
      );
    ctx.translate(lean, -stem);
    ctx.rotate((rand() - 0.5) * 0.8);
    if (i % 4 === 3) {
      ctx.beginPath();
      ctx.moveTo(-r, 1);
      ctx.bezierCurveTo(-r * 1.3, -r, 0, -r * 0.3, 0, -r);
      ctx.bezierCurveTo(r * 0.7, -r * 0.5, r * 1.5, -r, r, 1);
      ctx.quadraticCurveTo(0, r * 1.7, -r, 1);
      ctx.fillStyle = flowerColor;
      ctx.fill();
      ctx.strokeStyle = mix(flowerColor, '#fff5db', 0.6);
      ctx.lineWidth = 0.7;
      path(ctx, [
        [0, -r * 0.5],
        [0, r * 0.6],
      ]);
      ctx.stroke();
    } else {
      const count = detailed ? (i % 3 === 0 ? 7 : 5) : 4;
      for (let p = 0; p < count; p++) {
        const a = (p * tau) / count;
        oval(
          ctx,
          Math.cos(a) * r * 0.68,
          Math.sin(a) * r * 0.68,
          r * 0.65,
          r * 0.35,
          a,
        );
        ctx.fillStyle = p % 2 ? mix(flowerColor, '#fff5df', 0.25) : flowerColor;
        ctx.fill();
      }
      circle(ctx, 0, 0, r * 0.36);
      ctx.fillStyle = '#f1ce7c';
      ctx.fill();
      if (detailed) {
        circle(ctx, -0.6, -0.5, 0.7);
        ctx.fillStyle = '#fff2c4';
        ctx.fill();
      }
    }
    ctx.restore();
  });
}
/** Seeded decoration is identical in previews, remote browsers and PNG exports. */
export function drawCreativeBrush(
  ctx: Context,
  stroke: Stroke,
  id: string,
  zoom: number,
) {
  const points = soften(stroke.points),
    s = stroke.size,
    color = stroke.color,
    rand = random(id),
    detailed = zoom > 0.3;
  if (!points.length) return;
  if (stroke.brush === 'ribbon') {
    ribbon(ctx, points, s, color);
    return;
  }
  if (stroke.brush === 'garden') {
    garden(ctx, points, s, color, rand, detailed);
    return;
  }
  if (stroke.brush === 'stitch') {
    ctx.strokeStyle = color + '45';
    ctx.lineWidth = 0.7;
    path(ctx, points);
    ctx.stroke();
    scatter(points, 9 + s * 0.55, (x, y, a, i) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const h = 2.8 + s * 0.24;
      ctx.strokeStyle = mix(color, '#496c7d', 0.18) + '80';
      circle(ctx, -2.2, -h, 0.75);
      ctx.stroke();
      circle(ctx, 2.2, h, 0.75);
      ctx.stroke();
      ctx.lineWidth = 1.4 + s * 0.045;
      ctx.strokeStyle = i % 5 === 4 ? mix(color, '#e3ba83', 0.4) : color;
      path(ctx, [
        [-2.2, -h],
        [2.2, h],
      ]);
      ctx.stroke();
      ctx.strokeStyle = mix(color, '#fff8dd', 0.6) + 'ba';
      ctx.lineWidth = 0.45;
      path(ctx, [
        [-2.9, -h],
        [1.5, h],
      ]);
      ctx.stroke();
      ctx.restore();
    });
    return;
  }
  if (stroke.brush === 'constellation') {
    const nodes: { x: number; y: number; r: number }[] = [];
    scatter(points, 31 + s * 1.1, (x, y, a, i) => {
      const offset = (rand() - 0.5) * (s + 10);
      nodes.push({
        x: x - Math.sin(a) * offset,
        y: y + Math.cos(a) * offset,
        r: i % 3 === 0 ? 4 + s * 0.17 : 1.7 + s * 0.06,
      });
    });
    ctx.strokeStyle = color + '79';
    ctx.lineWidth = 0.9;
    path(
      ctx,
      nodes.map((n) => [n.x, n.y]),
    );
    ctx.stroke();
    nodes.forEach((n, i) => {
      if (i % 3 === 0) {
        sparkle(ctx, n.x, n.y, n.r);
        ctx.fillStyle = mix(color, '#fff1b9', 0.28);
        ctx.fill();
        ctx.strokeStyle = '#fff9dfb3';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      } else {
        circle(ctx, n.x, n.y, n.r + 1.5);
        ctx.strokeStyle = color + '55';
        ctx.lineWidth = 0.6;
        ctx.stroke();
        circle(ctx, n.x, n.y, n.r);
        ctx.fillStyle = color;
        ctx.fill();
      }
      if (detailed && i % 3 === 1) {
        sparkle(ctx, n.x + 10, n.y - 8, 2);
        ctx.fillStyle = '#dcbf79';
        ctx.fill();
      }
    });
    return;
  }
  scatter(
    points,
    stroke.brush === 'ripple'
      ? 33 + s
      : stroke.brush === 'cloud'
        ? 17 + s
        : stroke.brush === 'firefly'
          ? 18 + s
          : 12 + s * 0.9,
    (x, y, a, i) => {
      const r = 4 + s * 0.4 + rand() * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = 1;
      if (stroke.brush === 'bubbles') {
        ctx.translate(
          -Math.sin(a) * (i % 2 ? 4 : -4),
          Math.cos(a) * (i % 2 ? 4 : -4),
        );
        const glass = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r);
        glass.addColorStop(0, '#f5fff320');
        glass.addColorStop(0.75, color + '13');
        glass.addColorStop(1, color + '49');
        circle(ctx, 0, 0, r);
        ctx.fillStyle = glass;
        ctx.fill();
        ctx.strokeStyle = mix(color, '#d9e7f5', 0.3) + 'a6';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, Math.PI * 1.08, Math.PI * 1.58);
        ctx.strokeStyle = '#fffef0e6';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.87, 0.15, 1.25);
        ctx.strokeStyle = '#e7b9d7a6';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        if (detailed) {
          circle(ctx, -r * 0.36, -r * 0.4, 1);
          ctx.fillStyle = '#fffcee';
          ctx.fill();
          if (i % 3 === 0) {
            circle(ctx, r * 1.15, -r * 0.85, r * 0.28);
            ctx.strokeStyle = color + '91';
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      } else if (stroke.brush === 'mosaic') {
        ctx.rotate((rand() - 0.5) * 0.8 + a * 0.12);
        ctx.translate(0, (rand() - 0.5) * 6);
        const w = r * (0.8 + rand() * 0.6),
          h = r * (0.8 + rand() * 0.5),
          tile = [
            color,
            mix(color, '#f1d599', 0.6),
            mix(color, '#bbdccc', 0.5),
            mix(color, '#c4bee5', 0.5),
          ][i % 4]!;
        ctx.beginPath();
        if (i % 5 === 1) {
          ctx.moveTo(-w, -h);
          ctx.lineTo(w, -h * 0.6);
          ctx.lineTo(w * 0.4, h);
          ctx.closePath();
        } else if (i % 5 === 3) ctx.ellipse(0, 0, w * 0.8, h * 0.8, 0, 0, tau);
        else
          ctx.roundRect(-w * 0.75, -h * 0.7, w * 1.5, h * 1.4, [1.8, 3, 2, 1]);
        ctx.fillStyle = tile + 'dc';
        ctx.fill();
        ctx.strokeStyle = '#fff4d8b8';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        if (detailed) {
          ctx.strokeStyle = mix(tile, '#677d89', 0.3) + '45';
          ctx.lineWidth = 0.55;
          path(ctx, [
            [-w * 0.4, -h * 0.35],
            [w * 0.3, -h * 0.23],
          ]);
          ctx.stroke();
          circle(ctx, w * 0.22, h * 0.25, 0.65);
          ctx.fillStyle = '#fff8e499';
          ctx.fill();
        }
      } else if (stroke.brush === 'cloud') {
        ctx.translate(0, (rand() - 0.5) * 5);
        ctx.beginPath();
        ctx.moveTo(-r * 1.3, r * 0.3);
        ctx.bezierCurveTo(
          -r * 2,
          -r * 0.2,
          -r * 1.3,
          -r * 0.95,
          -r * 0.7,
          -r * 0.65,
        );
        ctx.bezierCurveTo(
          -r * 0.5,
          -r * 1.5,
          r * 0.65,
          -r * 1.35,
          r * 0.8,
          -r * 0.55,
        );
        ctx.bezierCurveTo(r * 1.8, -r * 0.9, r * 2, r * 0.5, r, r * 0.7);
        ctx.bezierCurveTo(
          r * 0.3,
          r * 0.95,
          -r * 0.9,
          r * 0.9,
          -r * 1.3,
          r * 0.3,
        );
        const fluff = ctx.createLinearGradient(0, -r, 0, r);
        fluff.addColorStop(0, mix(color, '#fffdf1', 0.88));
        fluff.addColorStop(1, mix(color, '#e9f4ec', 0.76));
        ctx.fillStyle = fluff;
        ctx.fill();
        ctx.strokeStyle = mix(color, '#d9e7e3', 0.6) + '99';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, -r * 0.5);
        ctx.quadraticCurveTo(-r * 0.25, -r * 1.2, r * 0.3, -r * 0.8);
        ctx.strokeStyle = '#fffdf0ba';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else if (stroke.brush === 'ripple') {
        const radius = r * 1.55;
        for (let ring = 0; ring < 3; ring++) {
          const scale = 1 - ring * 0.27;
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            radius * scale,
            radius * 0.34 * scale,
            0,
            ring === 0 ? 0.15 : 0,
            ring === 0 ? tau - 0.2 : tau,
          );
          ctx.strokeStyle = color + ['66', '9c', 'bf'][ring];
          ctx.lineWidth = ring === 2 ? 1.05 : 0.7;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          radius * 0.85,
          radius * 0.28,
          0,
          Math.PI * 1.1,
          Math.PI * 1.8,
        );
        ctx.strokeStyle = '#fff9e9ce';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        if (i % 3 === 0 && detailed) {
          ctx.beginPath();
          ctx.moveTo(3, -r * 1.15);
          ctx.bezierCurveTo(-3, -r * 0.5, 8, -r * 0.4, 3, -r * 1.15);
          ctx.fillStyle = mix(color, '#baded8', 0.3) + 'b3';
          ctx.fill();
          sparkle(ctx, -radius * 0.75, -r * 0.7, 2);
          ctx.fillStyle = '#d7be7a';
          ctx.fill();
        }
      } else if (stroke.brush === 'firefly') {
        const shift = (rand() - 0.5) * 19;
        ctx.translate(-Math.sin(a) * shift, Math.cos(a) * shift);
        const halo = 5 + s * 0.35;
        const glow = ctx.createRadialGradient(0, 0, 0.4, 0, 0, halo);
        glow.addColorStop(0, '#ffe4a6b3');
        glow.addColorStop(0.23, color + '60');
        glow.addColorStop(1, color + '00');
        ctx.fillStyle = glow;
        ctx.fillRect(-halo, -halo, halo * 2, halo * 2);
        if (detailed) {
          ctx.fillStyle = '#f3f5da6e';
          oval(ctx, -1.7, -2, 2.5, 1, -0.65);
          ctx.fill();
          oval(ctx, 1.7, -2, 2.5, 1, 0.65);
          ctx.fill();
        }
        circle(ctx, 0, 0, 1.4 + s * 0.035);
        ctx.fillStyle = '#fff0b1';
        ctx.fill();
        circle(ctx, -0.4, -0.5, 0.55);
        ctx.fillStyle = '#fffdef';
        ctx.fill();
        for (let p = 0; p < 2; p++) {
          const dx = (rand() - 0.5) * 18,
            dy = (rand() - 0.5) * 14;
          circle(ctx, dx, dy, 0.55 + rand() * 0.5);
          ctx.fillStyle = p ? color + '80' : '#dec986a6';
          ctx.fill();
        }
      }
      ctx.restore();
    },
  );
}
