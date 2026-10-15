import type { CanvasBody } from '@snh/contracts/canvas';

type Context = CanvasRenderingContext2D;
type Note = Extract<CanvasBody, { kind: 'note' }>;
type Stamp = Extract<CanvasBody, { kind: 'stamp' }>;
const tau = Math.PI * 2;
function path(ctx: Context, points: number[][], close = false) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x!, y!) : ctx.moveTo(x!, y!)));
  if (close) ctx.closePath();
}
function ellipse(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  angle = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, tau);
}
function sparkle(ctx: Context, x: number, y: number, r: number) {
  path(
    ctx,
    [
      [x, y - r],
      [x + r * 0.24, y - r * 0.24],
      [x + r, y],
      [x + r * 0.24, y + r * 0.24],
      [x, y + r],
      [x - r * 0.24, y + r * 0.24],
      [x - r, y],
      [x - r * 0.24, y - r * 0.24],
    ],
    true,
  );
}
function gradient(ctx: Context, color: string, x = 0, y = -40, height = 85) {
  const g = ctx.createLinearGradient(x, y, x + 28, y + height);
  g.addColorStop(0, tint(color, '#fff1cd', 0.3));
  g.addColorStop(0.58, tint(color, '#fff3dc', 0.12));
  g.addColorStop(1, tint(color, '#3d6264', 0.08));
  return g;
}
function tint(color: string, other: string, weight: number) {
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const a = rgb(color),
    b = rgb(other);
  return (
    '#' +
    a
      .map((n, i) =>
        Math.round(n * (1 - weight) + b[i]! * weight)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function shine(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle = -0.4,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-rx, ry * 0.2);
  ctx.quadraticCurveTo(0, -ry * 0.7, rx, 0);
  ctx.strokeStyle = '#fff1d18f';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}
export function notePath(
  ctx: Context,
  style: Note['style'],
  w: number,
  h: number,
) {
  ctx.beginPath();
  if (style === 'leaf') {
    ctx.moveTo(4, h * 0.94);
    ctx.bezierCurveTo(
      -w * 0.03,
      h * 0.54,
      w * 0.1,
      h * 0.13,
      w * 0.42,
      h * 0.09,
    );
    ctx.bezierCurveTo(w * 0.67, h * 0.02, w * 0.82, h * 0.14, w, 0);
    ctx.bezierCurveTo(
      w * 0.98,
      h * 0.5,
      w * 0.86,
      h * 0.91,
      w * 0.55,
      h * 0.96,
    );
    ctx.bezierCurveTo(w * 0.31, h * 1.01, w * 0.16, h * 0.87, 4, h * 0.94);
    ctx.closePath();
  } else if (style === 'cloud') {
    ctx.moveTo(w * 0.11, h * 0.27);
    ctx.bezierCurveTo(
      w * 0.02,
      h * 0.05,
      w * 0.27,
      -h * 0.02,
      w * 0.36,
      h * 0.08,
    );
    ctx.bezierCurveTo(
      w * 0.48,
      -h * 0.06,
      w * 0.71,
      h * 0.01,
      w * 0.75,
      h * 0.13,
    );
    ctx.bezierCurveTo(
      w * 0.93,
      h * 0.01,
      w * 1.05,
      h * 0.24,
      w * 0.95,
      h * 0.37,
    );
    ctx.bezierCurveTo(
      w * 1.06,
      h * 0.52,
      w * 1.01,
      h * 0.77,
      w * 0.9,
      h * 0.79,
    );
    ctx.bezierCurveTo(
      w * 0.94,
      h * 1.02,
      w * 0.66,
      h * 1.03,
      w * 0.57,
      h * 0.91,
    );
    ctx.bezierCurveTo(
      w * 0.45,
      h * 1.04,
      w * 0.24,
      h * 0.99,
      w * 0.22,
      h * 0.89,
    );
    ctx.bezierCurveTo(
      -w * 0.01,
      h * 0.97,
      -w * 0.05,
      h * 0.68,
      w * 0.07,
      h * 0.61,
    );
    ctx.bezierCurveTo(
      -w * 0.06,
      h * 0.49,
      -w * 0.01,
      h * 0.28,
      w * 0.11,
      h * 0.27,
    );
    ctx.closePath();
  } else if (style === 'ticket') {
    ctx.moveTo(5, 0);
    ctx.lineTo(w - 5, 0);
    ctx.quadraticCurveTo(w, 0, w, 5);
    ctx.lineTo(w, h * 0.45);
    ctx.bezierCurveTo(w - 16, h * 0.45, w - 16, h * 0.58, w, h * 0.58);
    ctx.lineTo(w, h - 5);
    ctx.quadraticCurveTo(w, h, w - 5, h);
    ctx.lineTo(5, h);
    ctx.quadraticCurveTo(0, h, 0, h - 5);
    ctx.lineTo(0, h * 0.58);
    ctx.bezierCurveTo(16, h * 0.58, 16, h * 0.45, 0, h * 0.45);
    ctx.lineTo(0, 5);
    ctx.quadraticCurveTo(0, 0, 5, 0);
  } else if (style === 'fold') {
    const f = 25;
    ctx.moveTo(5, 0);
    ctx.lineTo(w - 5, 0);
    ctx.quadraticCurveTo(w, 0, w, 5);
    ctx.lineTo(w, h - f);
    ctx.lineTo(w - f, h);
    ctx.lineTo(5, h);
    ctx.quadraticCurveTo(0, h, 0, h - 5);
    ctx.lineTo(0, 5);
    ctx.quadraticCurveTo(0, 0, 5, 0);
  } else if (style === 'torn') {
    ctx.moveTo(0, 4);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - 7);
    for (let x = w; x > 0; x -= 10)
      ctx.lineTo(Math.max(0, x - 5), h - (Math.round(x / 10) % 3) * 3);
    ctx.lineTo(0, 4);
    ctx.closePath();
  } else if (style === 'tab') {
    ctx.moveTo(5, 9);
    ctx.lineTo(w * 0.61, 9);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w - 7, 0);
    ctx.quadraticCurveTo(w, 0, w, 7);
    ctx.lineTo(w, h - 5);
    ctx.quadraticCurveTo(w, h, w - 5, h);
    ctx.lineTo(5, h);
    ctx.quadraticCurveTo(0, h, 0, h - 5);
    ctx.lineTo(0, 14);
    ctx.quadraticCurveTo(0, 9, 5, 9);
  } else ctx.roundRect(0, 0, w, h, style === 'postcard' ? 3 : 5);
}
function wrapText(ctx: Context, text: string, width: number) {
  const lines: string[] = [];
  let current = '';
  for (const c of text) {
    if (c === '\n') {
      lines.push(current);
      current = '';
    } else if (current && ctx.measureText(current + c).width > width) {
      lines.push(current);
      current = c;
    } else current += c;
  }
  lines.push(current);
  return lines;
}
export function drawNote(ctx: Context, b: Note, detailed: boolean) {
  const w = b.width,
    h = b.height;
  ctx.translate(w / 2, h / 2);
  ctx.rotate((b.rotation * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  notePath(ctx, b.style, w, h);
  ctx.shadowColor = '#35575d20';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = {
    tape: '#fff4d1',
    fold: '#ffe9e0',
    ticket: '#edf3db',
    leaf: '#e0f0d0',
    cloud: '#eff9fc',
    postcard: '#fff6e2',
    torn: '#fcf9ef',
    tab: '#e7f1fb',
  }[b.style];
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const paper = ctx.createLinearGradient(0, 0, w * 0.85, h);
  paper.addColorStop(0, '#fffef275');
  paper.addColorStop(0.6, b.color + '0d');
  paper.addColorStop(1, b.color + '30');
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = b.color + '45';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.save();
  notePath(ctx, b.style, w, h);
  ctx.clip();
  // Subtle fibres and a raised edge stay quiet behind the writing.
  if (detailed) {
    ctx.fillStyle = '#907d5d0b';
    for (let y = 8; y < h; y += 13)
      for (let x = 5; x < w; x += 17) {
        const offset = (x * 7 + y * 11) % 9;
        ctx.fillRect(x + offset, y + offset, 0.8, 1.4);
      }
    const sheen = ctx.createLinearGradient(0, 0, 9, 0);
    sheen.addColorStop(0, '#fffef2bd');
    sheen.addColorStop(1, '#fffef200');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 10, h);
  }
  ctx.restore();
  if (b.style === 'tape') {
    ctx.save();
    ctx.translate(w * 0.5, 1);
    ctx.rotate(-0.045);
    path(
      ctx,
      [
        [-32, -7],
        [-26, -5],
        [-24, -8],
        [28, -7],
        [25, -3],
        [31, 0],
        [27, 3],
        [31, 8],
        [-30, 8],
        [-27, 4],
        [-32, 2],
      ],
      true,
    );
    ctx.fillStyle = '#e2c56bd4';
    ctx.fill();
    ctx.strokeStyle = '#fbf3d48c';
    ctx.stroke();
    ctx.beginPath();
    for (let x = -25; x < 27; x += 7) {
      ctx.moveTo(x, -4);
      ctx.lineTo(x + 2, 5);
    }
    ctx.strokeStyle = '#fff8dd9e';
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(w - 7, h * 0.24);
    ctx.rotate(0.21);
    ctx.fillStyle = '#8ec3b676';
    ctx.fillRect(-9, -18, 15, 36);
    ctx.strokeStyle = '#faffee5e';
    ctx.lineWidth = 1;
    for (let y = -13; y < 16; y += 6) {
      ctx.beginPath();
      ctx.moveTo(-7, y);
      ctx.lineTo(4, y + 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (b.style === 'fold') {
    path(
      ctx,
      [
        [w - 25, h],
        [w - 25, h - 25],
        [w, h - 25],
      ],
      true,
    );
    const fold = ctx.createLinearGradient(w - 25, h - 25, w, h);
    fold.addColorStop(0, '#fffef0');
    fold.addColorStop(1, '#d2a798b8');
    ctx.fillStyle = fold;
    ctx.shadowColor = '#4d6a5a24';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(13, 11);
    ctx.lineTo(w - 14, 11);
    ctx.strokeStyle = '#fffef299';
    ctx.stroke();
  }
  if (b.style === 'ticket') {
    ctx.save();
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(31, 9);
    ctx.lineTo(31, h - 9);
    ctx.strokeStyle = b.color + '94';
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = b.color + 'a0';
    ctx.lineWidth = 1;
    for (let y = 14; y < h - 15; y += 5) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(y % 3 ? 23 : 20, y);
      ctx.stroke();
    }
    ellipse(ctx, w - 15, 14, 2);
    ctx.fillStyle = b.color + '99';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = b.color + '37';
    ctx.strokeRect(6, 7, w - 12, h - 14);
    ctx.restore();
    ctx.fillStyle = b.color + '71';
    ctx.font = '8px ui-monospace, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('NO. 001', w - 49, h - 14);
  }
  if (b.style === 'leaf') {
    ctx.save();
    notePath(ctx, b.style, w, h);
    ctx.clip();
    ctx.strokeStyle = '#648c4d6e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, h * 0.94);
    ctx.bezierCurveTo(
      w * 0.31,
      h * 0.81,
      w * 0.67,
      h * 0.38,
      w * 0.99,
      h * 0.01,
    );
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#78a16361';
    for (let i = 1; i < 7; i++) {
      const t = i / 7,
        x = w * (0.12 + 0.74 * t),
        y = h * (0.89 - 0.77 * t);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x - w * 0.22,
        y - h * 0.14,
        x - w * 0.18,
        y - h * 0.36,
      );
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + w * 0.21,
        y + h * 0.04,
        x + w * 0.22,
        y + h * 0.31,
      );
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(4, h * 0.94);
    ctx.quadraticCurveTo(-2, h * 0.99, -9, h + 5);
    ctx.strokeStyle = '#829665';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (b.style === 'cloud') {
    ctx.strokeStyle = '#ffffffb3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.25);
    ctx.bezierCurveTo(
      w * 0.15,
      h * 0.11,
      w * 0.27,
      h * 0.07,
      w * 0.34,
      h * 0.13,
    );
    ctx.stroke();
    ctx.fillStyle = '#d9b96ca6';
    sparkle(ctx, w * 0.82, h * 0.8, 7);
    ctx.fill();
    sparkle(ctx, w * 0.16, h * 0.72, 4);
    ctx.fill();
  }
  if (b.style === 'postcard') {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#bda98288';
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.save();
    ctx.beginPath();
    ctx.rect(6, 6, w - 12, h - 12);
    ctx.rect(10, 10, w - 20, h - 20);
    ctx.clip('evenodd');
    for (let x = -h; x < w; x += 18) {
      ctx.strokeStyle = Math.round(x / 18) % 2 ? '#a7c9cb99' : '#dfaa9b9c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#fffced';
    ctx.fillRect(w - 43, 13, 28, 31);
    ctx.strokeStyle = b.color + '9c';
    ctx.setLineDash([1, 3]);
    ctx.strokeRect(w - 43, 13, 28, 31);
    ctx.setLineDash([]);
    ctx.fillStyle = '#91b6a5a6';
    ellipse(ctx, w - 29, 27, 8);
    ctx.fill();
    ctx.strokeStyle = '#fffef1';
    ctx.lineWidth = 1.2;
    path(ctx, [
      [w - 35, 31],
      [w - 29, 24],
      [w - 24, 30],
    ]);
    ctx.stroke();
    ctx.save();
    ctx.translate(w - 60, 31);
    ctx.rotate(-0.13);
    ellipse(ctx, 0, 0, 13);
    ctx.strokeStyle = '#678d854f';
    ctx.stroke();
    for (let y = -7; y < 8; y += 6) {
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.bezierCurveTo(18, y - 5, 20, y + 5, 31, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (b.style === 'torn' || b.style === 'tab') {
    ctx.save();
    notePath(ctx, b.style, w, h);
    ctx.clip();
    ctx.strokeStyle = b.color + '28';
    ctx.lineWidth = 0.8;
    for (let y = 41; y < h - 8; y += 23) {
      ctx.beginPath();
      ctx.moveTo(11, y);
      ctx.lineTo(w - 12, y);
      ctx.stroke();
    }
    if (b.style === 'torn') {
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(17, h);
      ctx.strokeStyle = '#d6988847';
      ctx.stroke();
    } else {
      ctx.fillStyle = b.color + '86';
      ctx.fillRect(w * 0.68, 4, w * 0.23, 4);
      ellipse(ctx, 12, 20, 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (!detailed || !b.text) return;
  ctx.save();
  notePath(ctx, b.style, w, h);
  ctx.clip();
  const left =
      b.style === 'ticket'
        ? 42
        : b.style === 'leaf'
          ? w * 0.25
          : b.style === 'cloud'
            ? 29
            : 20,
    right = b.style === 'leaf' ? w * 0.18 : b.style === 'cloud' ? 30 : 20,
    top =
      b.style === 'postcard'
        ? 52
        : b.style === 'cloud'
          ? 39
          : b.style === 'leaf'
            ? h * 0.25
            : b.style === 'tab'
              ? 27
              : 23,
    bottom = b.style === 'cloud' ? 32 : b.style === 'leaf' ? h * 0.18 : 21;
  let fontSize = b.text.length > 150 ? 14 : b.text.length > 70 ? 17 : 19,
    lines: string[] = [];
  for (; fontSize >= 9; fontSize--) {
    ctx.font = `${fontSize}px "Microsoft YaHei", "Noto Sans", sans-serif`;
    lines = wrapText(ctx, b.text, w - left - right);
    if (lines.length * fontSize * 1.5 <= h - top - bottom) break;
  }
  const rows = Math.max(1, Math.floor((h - top - bottom) / (fontSize * 1.5)));
  ctx.fillStyle = '#345862';
  ctx.textBaseline = 'top';
  lines
    .slice(0, rows)
    .forEach((text, i) =>
      ctx.fillText(
        i === rows - 1 && lines.length > rows ? text.slice(0, -1) + '…' : text,
        left,
        top + i * fontSize * 1.5,
      ),
    );
  ctx.restore();
}

export function drawStamp(ctx: Context, b: Stamp, detailed: boolean) {
  ctx.translate(b.size / 2, b.size / 2);
  ctx.rotate((b.rotation * Math.PI) / 180);
  ctx.scale(b.size / 100, b.size / 100);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = tint(b.color, '#3d5a64', 0.33);
  ctx.fillStyle = gradient(ctx, b.color);
  if (detailed) {
    ctx.shadowColor = '#3a66781a';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 2;
  }
  const finish = () => {
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = tint(b.color, '#4e6871', 0.32);
    ctx.stroke();
    if (detailed) {
      ctx.save();
      ctx.clip();
      ctx.lineWidth = 0.55;
      ctx.strokeStyle = '#fff4d637';
      for (let y = -49; y < 51; y += 5) {
        ctx.beginPath();
        ctx.moveTo(-51, y);
        ctx.quadraticCurveTo(0, y - 2, 51, y + 1);
        ctx.stroke();
      }
      ctx.fillStyle = '#314e6212';
      for (let i = 0; i < 90; i++) {
        const x = ((i * 37) % 97) - 48,
          y = ((i * 29) % 91) - 45;
        ctx.fillRect(x, y, 0.55, 0.8);
      }
      ctx.restore();
    }
  };
  if (b.stamp === 'planet') {
    ctx.save();
    ctx.rotate(-0.35);
    ellipse(ctx, 0, 1, 46, 13);
    ctx.strokeStyle = b.color + '90';
    ctx.lineWidth = 4;
    ctx.stroke();
    ellipse(ctx, 0, 0, 28);
    ctx.fillStyle = gradient(ctx, b.color);
    finish();
    ctx.save();
    ellipse(ctx, 0, 0, 27);
    ctx.clip();
    ctx.strokeStyle = '#fffbed60';
    ctx.lineWidth = 6;
    path(ctx, [
      [-25, -11],
      [29, -4],
    ]);
    ctx.stroke();
    path(ctx, [
      [-28, 7],
      [24, 14],
    ]);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 1, 46, 13, 0, 0, Math.PI);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 46, 13, 0, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = '#fff7c9ab';
    ctx.lineWidth = 1;
    ctx.stroke();
    shine(ctx, -10, -14, 8, 3);
    ctx.restore();
    sparkle(ctx, 36, -33, 6);
    ctx.fillStyle = '#e6bb67';
    ctx.fill();
    ellipse(ctx, -38, 28, 2);
    ctx.fill();
  } else if (b.stamp === 'sprout') {
    ctx.beginPath();
    ctx.moveTo(0, 37);
    ctx.bezierCurveTo(-7, 16, 2, 0, -3, -15);
    ctx.strokeStyle = '#6b9f7c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = gradient(ctx, b.color);
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.bezierCurveTo(-35, 6, -44, -21, -35, -27);
    ctx.bezierCurveTo(-4, -31, 4, -11, -2, 0);
    finish();
    ctx.beginPath();
    ctx.moveTo(-1, 13);
    ctx.bezierCurveTo(35, 17, 42, -8, 34, -16);
    ctx.bezierCurveTo(8, -22, 1, 0, -1, 13);
    finish();
    ctx.strokeStyle = '#fffde39c';
    ctx.lineWidth = 1.2;
    path(ctx, [
      [-29, -20],
      [-4, -1],
      [0, 12],
      [29, -10],
    ]);
    ctx.stroke();
    ellipse(ctx, 0, 39, 17, 4);
    ctx.fillStyle = '#a9b17c80';
    ctx.fill();
    ellipse(ctx, -9, 32, 4, 2, -0.4);
    ctx.fillStyle = '#d5af76';
    ctx.fill();
  } else if (b.stamp === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        r = i % 2 ? 19 : 39;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    finish();
    path(ctx, [
      [0, -30],
      [-8, -6],
      [-28, -4],
    ]);
    ctx.strokeStyle = '#fffce3bd';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e5be75';
    sparkle(ctx, 34, -32, 7);
    ctx.fill();
    sparkle(ctx, -35, 24, 5);
    ctx.fill();
    ellipse(ctx, -5, 6, 1.7, 2.5);
    ctx.fillStyle = '#677e80';
    ctx.fill();
    ellipse(ctx, 7, 6, 1.7, 2.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1, 10, 4, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = '#677e80';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (b.stamp === 'plane') {
    ctx.fillStyle = '#fff5dc';
    path(
      ctx,
      [
        [-42, -10],
        [42, -31],
        [13, 37],
        [0, 7],
      ],
      true,
    );
    finish();
    path(
      ctx,
      [
        [0, 7],
        [42, -31],
        [-14, 27],
        [-14, 8],
      ],
      true,
    );
    ctx.fillStyle = tint(b.color, '#fff2d3', 0.32);
    ctx.fill();
    ctx.stroke();
    path(ctx, [
      [-38, -10],
      [0, 2],
      [35, -27],
    ]);
    ctx.strokeStyle = tint(b.color, '#fff7dc', 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = b.color + '85';
    ctx.beginPath();
    ctx.moveTo(-20, 27);
    ctx.bezierCurveTo(-44, 22, -42, 41, -22, 40);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (b.stamp === 'kite') {
    path(
      ctx,
      [
        [0, -42],
        [30, -4],
        [0, 27],
        [-30, -4],
      ],
      true,
    );
    finish();
    path(
      ctx,
      [
        [0, -42],
        [0, 27],
        [-30, -4],
      ],
      true,
    );
    ctx.fillStyle = '#fff8d7aa';
    ctx.fill();
    path(ctx, [
      [-30, -4],
      [30, -4],
      [0, -42],
      [0, 27],
    ]);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 27);
    ctx.bezierCurveTo(-16, 35, 15, 38, -1, 48);
    ctx.stroke();
    for (const [x, y] of [
      [-3, 33],
      [1, 42],
    ]) {
      path(
        ctx,
        [
          [x! - 5, y! - 3],
          [x!, y!],
          [x! + 5, y! - 3],
          [x! + 4, y! + 4],
          [x!, y!],
          [x! - 5, y! + 3],
        ],
        true,
      );
      ctx.fillStyle = '#e8ad93';
      ctx.fill();
    }
    shine(ctx, -7, -23, 3, 8, 0.1);
  } else if (b.stamp === 'shell') {
    ctx.beginPath();
    ctx.moveTo(-34, 21);
    ctx.bezierCurveTo(-45, 2, -37, -26, -24, -24);
    ctx.bezierCurveTo(-20, -41, -7, -42, 0, -32);
    ctx.bezierCurveTo(10, -45, 25, -36, 26, -25);
    ctx.bezierCurveTo(42, -23, 46, 2, 34, 21);
    ctx.quadraticCurveTo(1, 44, -34, 21);
    finish();
    ctx.strokeStyle = '#fffbeaab';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13, -26 + Math.abs(i) * 5);
      ctx.quadraticCurveTo(i * 10, 4, i * 4, 26);
      ctx.stroke();
    }
    ellipse(ctx, 0, 29, 12, 6);
    ctx.fillStyle = '#fff8df';
    ctx.fill();
    ctx.strokeStyle = b.color + 'a0';
    ctx.lineWidth = 1;
    ctx.stroke();
    shine(ctx, -18, -14, 4, 8, 0.4);
  } else if (b.stamp === 'balloon') {
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.bezierCurveTo(-45, -6, -26, -44, 0, -42);
    ctx.bezierCurveTo(33, -44, 39, -5, 0, 20);
    finish();
    path(
      ctx,
      [
        [0, 18],
        [-5, 25],
        [5, 25],
      ],
      true,
    );
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 25);
    ctx.bezierCurveTo(18, 30, -18, 41, 2, 48);
    ctx.strokeStyle = '#8fa29a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    shine(ctx, -12, -25, 5, 10, 0.3);
    ctx.fillStyle = '#ead38d';
    sparkle(ctx, 33, -30, 5);
    ctx.fill();
  } else if (b.stamp === 'pinwheel') {
    path(ctx, [
      [0, 2],
      [3, 45],
    ]);
    ctx.strokeStyle = '#bcac83';
    ctx.lineWidth = 4;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-29, -31);
      ctx.quadraticCurveTo(20, -46, 32, -15);
      ctx.quadraticCurveTo(10, -22, 0, 0);
      ctx.fillStyle = i % 2 ? gradient(ctx, '#e9bc7e') : gradient(ctx, b.color);
      finish();
      path(
        ctx,
        [
          [0, 0],
          [32, -15],
          [5, -15],
        ],
        true,
      );
      ctx.fillStyle = '#fffbea68';
      ctx.fill();
      ctx.restore();
    }
    ellipse(ctx, 0, 0, 5);
    ctx.fillStyle = '#fff2bb';
    ctx.fill();
    ctx.strokeStyle = '#c9a563';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ellipse(ctx, -1, -1, 1.5);
    ctx.fillStyle = '#fffef4';
    ctx.fill();
  } else if (b.stamp === 'mushroom') {
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.quadraticCurveTo(-6, 22, -12, 36);
    ctx.quadraticCurveTo(0, 45, 13, 36);
    ctx.quadraticCurveTo(7, 15, 9, -1);
    ctx.closePath();
    ctx.fillStyle = '#fff0cf';
    finish();
    ctx.beginPath();
    ctx.moveTo(-39, 3);
    ctx.bezierCurveTo(-35, -47, 31, -49, 39, 3);
    ctx.quadraticCurveTo(2, 20, -39, 3);
    ctx.closePath();
    ctx.fillStyle = gradient(ctx, b.color);
    finish();
    for (const [x, y, r] of [
      [-19, -12, 6],
      [8, -26, 7],
      [25, -7, 5],
      [-2, -3, 4],
    ]) {
      ellipse(ctx, x!, y!, r!, r! * 0.75);
      ctx.fillStyle = '#fff7e5d9';
      ctx.fill();
    }
    ellipse(ctx, -3, 28, 1.3, 2);
    ctx.fillStyle = '#9b8069';
    ctx.fill();
    ellipse(ctx, 4, 28, 1.3, 2);
    ctx.fill();
    path(ctx, [
      [-23, 40],
      [-27, 31],
      [-31, 40],
    ]);
    ctx.strokeStyle = '#8cae86';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (b.stamp === 'house') {
    ctx.beginPath();
    ctx.roundRect(-29, -9, 58, 48, 4);
    ctx.fillStyle = '#fff0cb';
    finish();
    ctx.fillStyle = b.color + 'a3';
    ctx.fillRect(17, -35, 9, 17);
    path(
      ctx,
      [
        [-40, -8],
        [0, -42],
        [40, -8],
        [34, -3],
        [0, -31],
        [-33, -3],
      ],
      true,
    );
    ctx.fillStyle = gradient(ctx, b.color);
    finish();
    ctx.beginPath();
    ctx.roundRect(-6, 11, 17, 28, [7, 7, 0, 0]);
    ctx.fillStyle = b.color + 'a9';
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, 6, 26, 1.4);
    ctx.fillStyle = '#fff4ce';
    ctx.fill();
    ctx.fillStyle = '#a7d7dc';
    ctx.fillRect(-22, 5, 13, 13);
    ctx.strokeStyle = '#fff9e4';
    ctx.lineWidth = 2;
    ctx.strokeRect(-22, 5, 13, 13);
    path(ctx, [
      [-15.5, 6],
      [-15.5, 17],
    ]);
    ctx.stroke();
    path(ctx, [
      [-32, 40],
      [32, 40],
    ]);
    ctx.strokeStyle = '#8eae87';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (b.stamp === 'tree') {
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(-8, 41);
    ctx.quadraticCurveTo(0, 44, 9, 41);
    ctx.lineTo(6, 2);
    ctx.fillStyle = '#cda480';
    finish();
    ctx.beginPath();
    ctx.moveTo(-32, 10);
    ctx.bezierCurveTo(-47, -7, -30, -24, -20, -23);
    ctx.bezierCurveTo(-24, -46, 20, -48, 22, -25);
    ctx.bezierCurveTo(45, -24, 49, 3, 31, 12);
    ctx.bezierCurveTo(15, 25, -21, 24, -32, 10);
    ctx.fillStyle = gradient(ctx, b.color);
    finish();
    ctx.strokeStyle = '#fff3d286';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -19);
    ctx.moveTo(0, -2);
    ctx.lineTo(-15, -12);
    ctx.moveTo(0, 7);
    ctx.lineTo(16, -6);
    ctx.stroke();
    for (const [x, y] of [
      [-21, 2],
      [18, -13],
      [7, 10],
    ]) {
      ellipse(ctx, x!, y!, 3);
      ctx.fillStyle = '#f4bb90';
      ctx.fill();
    }
    shine(ctx, -13, -29, 10, 3, -0.2);
  } else if (b.stamp === 'butterfly') {
    for (const direction of [-1, 1]) {
      ctx.save();
      ctx.scale(direction, 1);
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.bezierCurveTo(20, -53, 51, -33, 33, -7);
      ctx.bezierCurveTo(55, 15, 23, 42, 2, 12);
      ctx.closePath();
      ctx.fillStyle = gradient(ctx, b.color);
      finish();
      ctx.strokeStyle = '#fff4da9c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(3, 2);
      ctx.quadraticCurveTo(16, -22, 29, -23);
      ctx.moveTo(3, 7);
      ctx.quadraticCurveTo(22, 10, 27, 21);
      ctx.stroke();
      ellipse(ctx, 25, -20, 5, 7, -0.5);
      ctx.fillStyle = '#fff4d995';
      ctx.fill();
      ellipse(ctx, 27, 13, 3);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#617b81';
    ctx.lineWidth = 3;
    path(ctx, [
      [0, -12],
      [0, 20],
    ]);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(-4, -25, -9, -22);
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(4, -25, 9, -22);
    ctx.stroke();
    ellipse(ctx, -9, -22, 1.5);
    ctx.fillStyle = '#617b81';
    ctx.fill();
    ellipse(ctx, 9, -22, 1.5);
    ctx.fill();
  }
  if (!detailed) return;
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = tint(b.color, '#445e68', 0.36);
  if (b.stamp === 'planet') {
    ctx.save();
    ctx.rotate(-0.35);
    ellipse(ctx, 0, 0, 27);
    ctx.clip();
    ctx.setLineDash([2, 3]);
    for (let y = -17; y <= 19; y += 8) {
      ctx.beginPath();
      ctx.moveTo(-28, y);
      ctx.quadraticCurveTo(0, y + 8, 28, y + 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.stamp === 'sprout') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8, s < 0 ? -5 : 8);
      ctx.quadraticCurveTo(s * 18, -4, s * 28, -17);
      ctx.moveTo(s * 17, -7);
      ctx.lineTo(s * 23, -5);
      ctx.moveTo(s * 21, -11);
      ctx.lineTo(s * 20, -17);
      ctx.stroke();
    }
  } else if (b.stamp === 'star') {
    ctx.strokeStyle = tint(b.color, '#fff3d6', 0.55);
    ctx.setLineDash([2, 3]);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 - Math.PI / 2;
      path(ctx, [
        [Math.cos(a) * 14, Math.sin(a) * 14],
        [Math.cos(a) * 32, Math.sin(a) * 32],
      ]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const x of [-10, 12]) {
      ellipse(ctx, x, 12, 3, 1.3);
      ctx.fillStyle = '#e89d8e80';
      ctx.fill();
    }
  } else if (b.stamp === 'kite') {
    ctx.save();
    ctx.setLineDash([1.5, 3]);
    ctx.strokeStyle = '#658d898c';
    path(
      ctx,
      [
        [0, -35],
        [-25, -4],
        [0, 22],
        [25, -4],
        [0, -35],
      ],
      true,
    );
    ctx.stroke();
    ctx.restore();
    ellipse(ctx, 0, -4, 2);
    ctx.fillStyle = '#fff1bf';
    ctx.fill();
  } else if (b.stamp === 'shell') {
    ctx.strokeStyle = tint(b.color, '#826f7b', 0.2);
    ctx.lineWidth = 0.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 9, -22 + Math.abs(i) * 2);
      ctx.quadraticCurveTo(i * 8, 7, i * 3, 25);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-25, 19);
    ctx.quadraticCurveTo(0, 31, 25, 19);
    ctx.stroke();
  } else if (b.stamp === 'balloon') {
    ctx.strokeStyle = '#fff1d19c';
    ctx.setLineDash([1.2, 3]);
    ctx.beginPath();
    ctx.moveTo(4, -35);
    ctx.bezierCurveTo(23, -24, 22, 0, 4, 13);
    ctx.stroke();
    ctx.setLineDash([]);
    path(ctx, [
      [-3, 22],
      [4, 23],
    ]);
    ctx.strokeStyle = '#997e7680';
    ctx.stroke();
  } else if (b.stamp === 'pinwheel') {
    path(ctx, [
      [4, 13],
      [6, 43],
    ]);
    ctx.strokeStyle = '#9f856455';
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.strokeStyle = '#fff3cead';
      ctx.setLineDash([1, 3]);
      path(ctx, [
        [-24, -28],
        [0, -3],
        [24, -14],
      ]);
      ctx.stroke();
      ctx.restore();
    }
    ellipse(ctx, -0.5, -0.5, 1.1);
    ctx.fillStyle = '#9b8258';
    ctx.fill();
  } else if (b.stamp === 'mushroom') {
    ctx.strokeStyle = '#b397706e';
    for (let x = -5; x < 7; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.quadraticCurveTo(x + 3, 24, x, 34);
      ctx.stroke();
    }
    ctx.strokeStyle = tint(b.color, '#634c4c', 0.2);
    ctx.lineWidth = 0.7;
    for (let x = -28; x < 31; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 8 - Math.abs(x) * 0.12);
      ctx.lineTo(x * 0.7, 12);
      ctx.stroke();
    }
  } else if (b.stamp === 'house') {
    ctx.strokeStyle = tint(b.color, '#95694f', 0.36);
    ctx.lineWidth = 0.7;
    for (let y = -26; y <= -9; y += 6) {
      const half = (y + 42) * 1.1;
      path(ctx, [
        [-half, y],
        [half, y],
      ]);
      ctx.stroke();
    }
    path(ctx, [
      [-4, 18],
      [7, 18],
      [-4, 23],
      [7, 23],
      [-4, 29],
      [7, 29],
    ]);
    ctx.strokeStyle = '#557f774f';
    ctx.stroke();
    for (const x of [-19, -12]) {
      ellipse(ctx, x, 33, 2);
      ctx.fillStyle = '#deb869';
      ctx.fill();
    }
    ctx.strokeStyle = '#bdc7bd94';
    ctx.setLineDash([1, 3]);
    ctx.beginPath();
    ctx.moveTo(22, -38);
    ctx.bezierCurveTo(28, -42, 16, -45, 23, -48);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (b.stamp === 'tree') {
    ctx.strokeStyle = '#946a4f70';
    path(ctx, [
      [1, 28],
      [0, 39],
      [-4, 29],
      [-3, 34],
    ]);
    ctx.stroke();
    for (const [x, y, a] of [
      [-20, -17, -0.4],
      [18, 1, 0.7],
      [-14, 10, 0.2],
      [10, -25, -0.8],
    ]) {
      ellipse(ctx, x!, y!, 6, 2.5, a!);
      ctx.fillStyle = tint(b.color, '#fff3c5', 0.4);
      ctx.fill();
    }
  } else if (b.stamp === 'butterfly') {
    ctx.strokeStyle = tint(b.color, '#635c7e', 0.2);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8, -7);
      ctx.quadraticCurveTo(s * 23, -2, s * 34, -10);
      ctx.moveTo(s * 8, 10);
      ctx.quadraticCurveTo(s * 19, 18, s * 16, 26);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, s * (30 - i * 5), 22 + i, 1.1);
        ctx.fillStyle = '#fff0b5';
        ctx.fill();
      }
    }
  }
}
