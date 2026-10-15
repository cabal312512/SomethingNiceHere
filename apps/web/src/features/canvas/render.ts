import {
  canvasWidth,
  canvasHeight,
  canvasBodyBounds,
  type CanvasBody,
  type PublicCanvasObject,
  type CanvasObject,
} from '@snh/contracts/canvas';
import { drawNote, drawStamp } from './paper-art';
import { drawCreativeBrush } from './creative-brushes';
type Drawable = Pick<CanvasObject, 'id' | 'x' | 'y' | 'body'>;
type Context = CanvasRenderingContext2D;
export type CanvasView = { x: number; y: number; zoom: number };
export function objectBounds(o: Drawable) {
  const bounds = canvasBodyBounds(o.body);
  return { ...bounds, x: o.x + bounds.x, y: o.y + bounds.y };
}
function line(ctx: Context, points: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(...points[0]!);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]!);
}
export function drawObject(ctx: Context, o: Drawable, zoom = 1) {
  const b = o.body,
    detailed = zoom > 0.2;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = b.color;
  ctx.fillStyle = b.color;
  if (b.kind === 'note') {
    drawNote(ctx, b, detailed);
  } else if (b.kind === 'stamp') {
    drawStamp(ctx, b, detailed);
  } else {
    const points = b.points,
      first = points[0]!,
      last = points.at(-1)!,
      s = b.size;
    ctx.lineWidth = s;
    if (
      [
        'ink',
        'pencil',
        'marker',
        'line',
        'arrow',
        'rectangle',
        'ellipse',
      ].includes(b.brush)
    ) {
      if (b.brush === 'marker') {
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = s * 1.4;
      }
      if (b.brush === 'pencil') {
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = Math.max(1.3, s * 0.35);
      }
      if (b.brush === 'line' || b.brush === 'arrow') {
        line(ctx, [first, last]);
        ctx.stroke();
        if (b.brush === 'arrow') {
          const a = Math.atan2(last[1] - first[1], last[0] - first[0]);
          ctx.beginPath();
          ctx.moveTo(
            last[0] - Math.cos(a - 0.5) * (s + 17),
            last[1] - Math.sin(a - 0.5) * (s + 17),
          );
          ctx.lineTo(...last);
          ctx.lineTo(
            last[0] - Math.cos(a + 0.5) * (s + 17),
            last[1] - Math.sin(a + 0.5) * (s + 17),
          );
          ctx.stroke();
        }
      } else if (b.brush === 'rectangle' || b.brush === 'ellipse') {
        const x = Math.min(first[0], last[0]),
          y = Math.min(first[1], last[1]),
          w = Math.abs(last[0] - first[0]),
          h = Math.abs(last[1] - first[1]);
        ctx.beginPath();
        if (b.brush === 'rectangle')
          ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), 5);
        else
          ctx.ellipse(
            x + w / 2,
            y + h / 2,
            Math.max(1, w / 2),
            Math.max(1, h / 2),
            0,
            0,
            Math.PI * 2,
          );
        ctx.stroke();
      } else {
        line(ctx, points);
        ctx.stroke();
        if (b.brush === 'pencil' && detailed) {
          ctx.globalAlpha = 0.22;
          ctx.translate(1, -1);
          line(ctx, points);
          ctx.stroke();
        }
      }
    } else {
      drawCreativeBrush(ctx, b, o.id, zoom);
    }
  }
  ctx.restore();
}
export function drawCanvas(
  ctx: Context,
  objects: Drawable[],
  view: CanvasView,
  width: number,
  height: number,
  selected?: string,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#bbdadd55';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(
    width / 2 - view.x * view.zoom,
    height / 2 - view.y * view.zoom,
  );
  ctx.scale(view.zoom, view.zoom);
  ctx.fillStyle = '#fafbf1';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.strokeStyle = '#cadac6';
  ctx.lineWidth = 2 / view.zoom;
  ctx.strokeRect(0, 0, canvasWidth, canvasHeight);
  const left = view.x - width / 2 / view.zoom,
    top = view.y - height / 2 / view.zoom,
    right = view.x + width / 2 / view.zoom,
    bottom = view.y + height / 2 / view.zoom;
  const step = view.zoom < 0.2 ? 256 : view.zoom < 0.4 ? 128 : 64;
  ctx.fillStyle = '#a8bcb345';
  for (
    let x = Math.max(0, Math.ceil(left / step) * step);
    x < Math.min(canvasWidth, right);
    x += step
  )
    for (
      let y = Math.max(0, Math.ceil(top / step) * step);
      y < Math.min(canvasHeight, bottom);
      y += step
    ) {
      ctx.beginPath();
      ctx.arc(x, y, 0.8 / view.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  for (const o of objects) {
    const b = objectBounds(o);
    if (
      b.x + b.width < left ||
      b.x > right ||
      b.y + b.height < top ||
      b.y > bottom
    )
      continue;
    drawObject(ctx, o, view.zoom);
  }
  const picked = objects.find((o) => o.id === selected);
  if (picked) {
    const b = objectBounds(picked);
    ctx.strokeStyle = '#5baaa0';
    ctx.lineWidth = 1.5 / view.zoom;
    ctx.setLineDash([5 / view.zoom, 4 / view.zoom]);
    ctx.strokeRect(b.x, b.y, b.width, b.height);
  }
  ctx.restore();
}
export function strokeObject(
  points: [number, number][],
  brush: Extract<CanvasBody, { kind: 'stroke' }>['brush'],
  color: Extract<CanvasBody, { kind: 'stroke' }>['color'],
  size: number,
  id: string = crypto.randomUUID(),
): PublicCanvasObject {
  const x = Math.min(...points.map((p) => p[0])),
    y = Math.min(...points.map((p) => p[1]));
  return {
    id,
    x: Math.round(x),
    y: Math.round(y),
    body: {
      kind: 'stroke',
      brush,
      color,
      size,
      points: points.map((p) => [
        Math.round((p[0] - x) * 10) / 10,
        Math.round((p[1] - y) * 10) / 10,
      ]),
    },
    version: 0,
    revision: 0,
    deleted: false,
    mine: true,
    createdAt: 0,
    updatedAt: 0,
  };
}
