import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { elementPoint, elementDisplayScale } from '../../lib/element-space';
import {
  canvasWidth,
  canvasHeight,
  canvasBodyBounds,
  type CanvasBody,
  type PublicCanvasObject,
} from '@snh/contracts/canvas';
import {
  drawCanvas,
  drawObject,
  objectBounds,
  strokeObject,
  type CanvasView,
} from './render';
type Stroke = Extract<CanvasBody, { kind: 'stroke' }>;
export type CanvasStageProps = {
  objects: PublicCanvasObject[];
  drafts?: PublicCanvasObject[];
  tool: string;
  brush: Stroke['brush'];
  color: Stroke['color'];
  size: number;
  placement?: CanvasBody;
  writable: boolean;
  admin?: boolean;
  onAdd: (o: PublicCanvasObject) => void;
  onRemove: (o: PublicCanvasObject) => void;
  onEdit: (o: PublicCanvasObject) => void | Promise<void>;
  onSelect: (o: PublicCanvasObject | null) => void;
  onPreview?: (o: PublicCanvasObject) => void;
  onNotice?: (message: string) => void;
};
export function CanvasStage({
  objects,
  drafts = [],
  tool,
  brush,
  color,
  size,
  placement,
  writable,
  admin = false,
  onAdd,
  onRemove,
  onEdit,
  onSelect,
  onPreview,
  onNotice,
}: CanvasStageProps) {
  const host = useRef<HTMLDivElement>(null),
    base = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    mini = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 }),
    [view, setView] = useState<CanvasView>({ x: 6000, y: 4000, zoom: 0.65 }),
    [draft, setDraft] = useState<PublicCanvasObject>(),
    [moving, setMoving] = useState<PublicCanvasObject>(),
    [selected, setSelected] = useState<string>();
  const viewRef = useRef(view),
    gesture = useRef<{
      type: 'paint' | 'pan' | 'move';
      start: [number, number];
      origin: CanvasView;
      points: [number, number][];
      id: string;
      object?: PublicCanvasObject;
      preview?: PublicCanvasObject;
      lastPreview: number;
    } | null>(null),
    fingers = useRef(new Map<number, [number, number]>()),
    pinch = useRef<
      | { distance: number; center: [number, number]; view: CanvasView }
      | undefined
    >(undefined),
    space = useRef(false),
    committingMove = useRef(false);
  viewRef.current = view;
  useEffect(() => {
    setDraft(undefined);
    gesture.current = null;
    if (!committingMove.current) setMoving(undefined);
    if (!writable) {
      for (const id of fingers.current.keys()) {
        if (host.current?.hasPointerCapture(id))
          host.current.releasePointerCapture(id);
      }
      fingers.current.clear();
      pinch.current = undefined;
      space.current = false;
    }
  }, [tool, writable]);
  useEffect(() => {
    const node = host.current!,
      observe = new ResizeObserver(() =>
        setDimensions({ width: node.clientWidth, height: node.clientHeight }),
      );
    observe.observe(node);
    setDimensions({ width: node.clientWidth, height: node.clientHeight });
    return () => observe.disconnect();
  }, []);
  const clampView = (v: CanvasView) => ({
    x: Math.max(0, Math.min(canvasWidth, v.x)),
    y: Math.max(0, Math.min(canvasHeight, v.y)),
    zoom: Math.max(0.075, Math.min(3, v.zoom)),
  });
  const worldPoint = (
    p: [number, number],
    v = viewRef.current,
  ): [number, number] => [
    v.x + (p[0] - dimensions.width / 2) / v.zoom,
    v.y + (p[1] - dimensions.height / 2) / v.zoom,
  ];
  const bounded = (p: [number, number]): [number, number] => [
    Math.max(40, Math.min(canvasWidth - 40, p[0])),
    Math.max(40, Math.min(canvasHeight - 40, p[1])),
  ];
  const boundObject = (
    p: [number, number],
    body: CanvasBody,
  ): [number, number] => {
    const b = canvasBodyBounds(body);
    return [
      Math.max(Math.max(24, -b.x), Math.min(canvasWidth - b.x - b.width, p[0])),
      Math.max(
        Math.max(24, -b.y),
        Math.min(canvasHeight - b.y - b.height, p[1]),
      ),
    ];
  };
  const point = (e: PointerEvent): [number, number] => {
    const p = elementPoint(host.current!, e);
    return [p.x, p.y];
  };
  const hit = (p: [number, number]) =>
    [...objects].reverse().find((o) => {
      const b = objectBounds(o);
      return (
        p[0] >= b.x &&
        p[0] <= b.x + b.width &&
        p[1] >= b.y &&
        p[1] <= b.y + b.height
      );
    });
  useEffect(() => {
    const ratio =
        Math.min(devicePixelRatio || 1, 2) * elementDisplayScale(host.current!),
      canvas = base.current!,
      ctx = canvas.getContext('2d')!;
    canvas.width = dimensions.width * ratio;
    canvas.height = dimensions.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawCanvas(
      ctx,
      moving ? objects.filter((o) => o.id !== moving.id) : objects,
      view,
      dimensions.width,
      dimensions.height,
      selected,
    );
    const map = mini.current!,
      m = map.getContext('2d')!;
    map.width = 120;
    map.height = 80;
    m.clearRect(0, 0, 120, 80);
    m.fillStyle = '#eef5e2';
    m.fillRect(0, 0, 120, 80);
    for (const o of objects) {
      m.fillStyle = o.body.color + 'b0';
      m.fillRect(
        o.x / 100,
        o.y / 100,
        Math.max(1.5, objectBounds(o).width / 100),
        Math.max(1.5, objectBounds(o).height / 100),
      );
    }
    m.strokeStyle = '#3e9e9b';
    m.lineWidth = 1;
    m.strokeRect(
      (view.x - dimensions.width / 2 / view.zoom) / 100,
      (view.y - dimensions.height / 2 / view.zoom) / 100,
      dimensions.width / view.zoom / 100,
      dimensions.height / view.zoom / 100,
    );
  }, [objects, view, dimensions, selected, moving?.id]);
  useEffect(() => {
    const ratio =
        Math.min(devicePixelRatio || 1, 2) * elementDisplayScale(host.current!),
      canvas = overlay.current!,
      ctx = canvas.getContext('2d')!;
    canvas.width = dimensions.width * ratio;
    canvas.height = dimensions.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.translate(
      dimensions.width / 2 - view.x * view.zoom,
      dimensions.height / 2 - view.y * view.zoom,
    );
    ctx.scale(view.zoom, view.zoom);
    ctx.globalAlpha = 0.65;
    for (const o of [...drafts, ...(draft ? [draft] : [])])
      drawObject(ctx, o, view.zoom);
    if (moving) {
      ctx.globalAlpha = 1;
      drawObject(ctx, moving, view.zoom);
      const b = objectBounds(moving);
      ctx.strokeStyle = '#397fc5aa';
      ctx.lineWidth = 1 / view.zoom;
      ctx.setLineDash([5 / view.zoom, 4 / view.zoom]);
      ctx.strokeRect(b.x, b.y, b.width, b.height);
    }
  }, [draft, drafts, moving, dimensions, view]);
  function zoom(
    factor: number,
    at: [number, number] = [dimensions.width / 2, dimensions.height / 2],
  ) {
    const old = viewRef.current,
      next = Math.max(0.075, Math.min(3, old.zoom * factor)),
      p = worldPoint(at, old);
    setView(
      clampView({
        zoom: next,
        x: p[0] - (at[0] - dimensions.width / 2) / next,
        y: p[1] - (at[1] - dimensions.height / 2) / next,
      }),
    );
  }
  useEffect(() => {
    const node = host.current!,
      wheel = (e: WheelEvent) => {
        e.preventDefault();
        const p = elementPoint(node, e);
        zoom(Math.exp(-Math.max(-80, Math.min(80, e.deltaY)) * 0.008), [
          p.x,
          p.y,
        ]);
      };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [dimensions]);
  function start(e: PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    if (committingMove.current) return;
    const p = point(e);
    fingers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()] as [
        [number, number],
        [number, number],
      ];
      pinch.current = {
        distance: Math.hypot(b[0] - a[0], b[1] - a[1]),
        center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        view: viewRef.current,
      };
      gesture.current = null;
      setDraft(undefined);
      setMoving(undefined);
      return;
    }
    const w = worldPoint(p),
      found = hit(w);
    if (
      tool === 'hand' ||
      space.current ||
      e.button === 1 ||
      (!writable && tool !== 'select')
    ) {
      gesture.current = {
        type: 'pan',
        start: p,
        origin: viewRef.current,
        points: [],
        id: '',
        lastPreview: 0,
      };
      return;
    }
    if (tool === 'erase') {
      if (found) {
        if (found.mine || admin) onRemove(found);
        else onNotice?.('CANVAS_NOT_YOURS');
      }
      return;
    }
    if (tool === 'select') {
      setSelected(found?.id);
      onSelect(found ?? null);
      if (
        writable &&
        found &&
        (found.mine || admin) &&
        (found.body.kind === 'note' || found.body.kind === 'stamp' || admin)
      ) {
        setMoving(found);
        gesture.current = {
          type: 'move',
          start: w,
          origin: viewRef.current,
          points: [],
          id: found.id,
          object: found,
          lastPreview: 0,
        };
      }
      return;
    }
    if (tool === 'place' && placement) {
      setDraft(undefined);
      const position = boundObject(w, placement),
        o: PublicCanvasObject = {
          id: crypto.randomUUID(),
          x: Math.round(position[0]),
          y: Math.round(position[1]),
          body: placement,
          mine: true,
          version: 0,
          revision: 0,
          deleted: false,
          createdAt: 0,
          updatedAt: 0,
        };
      onAdd(o);
      return;
    }
    const first = bounded(w),
      id = crypto.randomUUID();
    gesture.current = {
      type: 'paint',
      start: first,
      points: [first, first],
      origin: viewRef.current,
      id,
      lastPreview: 0,
    };
    setDraft(strokeObject([first, first], brush, color, size, id));
  }
  function move(e: PointerEvent) {
    const p = point(e);
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
    if (pinch.current && fingers.current.size >= 2) {
      const [a, b] = [...fingers.current.values()] as [
          [number, number],
          [number, number],
        ],
        old = pinch.current,
        center: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        z = Math.max(
          0.075,
          Math.min(
            3,
            (old.view.zoom * Math.hypot(b[0] - a[0], b[1] - a[1])) /
              Math.max(10, old.distance),
          ),
        ),
        anchor = worldPoint(old.center, old.view);
      setView(
        clampView({
          x: anchor[0] - (center[0] - dimensions.width / 2) / z,
          y: anchor[1] - (center[1] - dimensions.height / 2) / z,
          zoom: z,
        }),
      );
      return;
    }
    const g = gesture.current;
    if (!g) {
      if (tool === 'place' && placement && writable) {
        const at = boundObject(worldPoint(p), placement);
        setDraft({
          id: 'placement-preview',
          x: Math.round(at[0]),
          y: Math.round(at[1]),
          body: placement,
          mine: true,
          version: 0,
          revision: 0,
          deleted: false,
          createdAt: 0,
          updatedAt: 0,
        });
      }
      return;
    }
    if (g.type === 'pan') {
      setView(
        clampView({
          ...g.origin,
          x: g.origin.x - (p[0] - g.start[0]) / g.origin.zoom,
          y: g.origin.y - (p[1] - g.start[1]) / g.origin.zoom,
        }),
      );
      return;
    }
    if (g.type === 'move' && g.object) {
      const w = worldPoint(p),
        at = boundObject(
          [g.object.x + w[0] - g.start[0], g.object.y + w[1] - g.start[1]],
          g.object.body,
        );
      g.preview = { ...g.object, x: Math.round(at[0]), y: Math.round(at[1]) };
      setMoving(g.preview);
      return;
    }
    const w = bounded(worldPoint(p)),
      shapes = ['line', 'arrow', 'rectangle', 'ellipse'].includes(brush);
    if (shapes)
      g.points = [
        g.start,
        [
          g.start[0] + Math.max(-600, Math.min(600, w[0] - g.start[0])),
          g.start[1] + Math.max(-600, Math.min(600, w[1] - g.start[1])),
        ],
      ];
    else if (
      Math.hypot(w[0] - g.points.at(-1)![0], w[1] - g.points.at(-1)![1]) > 3
    ) {
      const next = [...g.points, w],
        xs = next.map((v) => v[0]),
        ys = next.map((v) => v[1]),
        length = next
          .slice(1)
          .reduce(
            (n, q, i) => n + Math.hypot(q[0] - next[i]![0], q[1] - next[i]![1]),
            0,
          );
      if (
        next.length > 150 ||
        Math.max(...xs) - Math.min(...xs) > 600 ||
        Math.max(...ys) - Math.min(...ys) > 600 ||
        length > 1450
      ) {
        onAdd(strokeObject(g.points, brush, color, size, g.id));
        g.points = [g.points.at(-1)!, w];
        g.id = crypto.randomUUID();
      } else g.points = next;
    }
    const next = strokeObject(g.points, brush, color, size, g.id);
    setDraft(next);
    if (performance.now() - g.lastPreview > 150) {
      onPreview?.(next);
      g.lastPreview = performance.now();
    }
  }
  async function end(e: PointerEvent, cancel = false) {
    fingers.current.delete(e.pointerId);
    if (pinch.current) {
      if (fingers.current.size < 2) pinch.current = undefined;
      gesture.current = null;
      setDraft(undefined);
      setMoving(undefined);
      return;
    }
    const g = gesture.current;
    gesture.current = null;
    if (!cancel && g?.type === 'paint' && writable)
      onAdd(strokeObject(g.points, brush, color, size, g.id));
    if (
      !cancel &&
      g?.type === 'move' &&
      g.preview &&
      writable &&
      (g.preview.x !== g.object?.x || g.preview.y !== g.object?.y)
    ) {
      committingMove.current = true;
      try {
        await onEdit(g.preview);
      } catch (error) {
        onNotice?.(error instanceof Error ? error.message : String(error));
      } finally {
        committingMove.current = false;
        setMoving(undefined);
      }
    } else if (!committingMove.current) setMoving(undefined);
    setDraft(undefined);
  }
  return (
    <div
      className={`shared-canvas-viewport tool-${tool}${moving ? ' is-moving' : ''}`}
      ref={host}
      tabIndex={0}
      role="application"
      aria-label="公共画布"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onPointerLeave={() => {
        if (!gesture.current) setDraft(undefined);
      }}
      onKeyDown={(e) => {
        if (e.code === 'Space') {
          space.current = true;
          e.preventDefault();
        }
        if (e.key === '+' || e.key === '=') zoom(1.2);
        if (e.key === '-') zoom(1 / 1.2);
        if (e.key === '0') setView({ x: 6000, y: 4000, zoom: 0.65 });
      }}
      onKeyUp={(e) => {
        if (e.code === 'Space') space.current = false;
      }}
      onBlur={() => {
        space.current = false;
      }}
    >
      <canvas ref={base} className="shared-canvas-base" />
      <canvas
        ref={overlay}
        className="shared-canvas-overlay"
        aria-hidden="true"
      />
      <div
        className="shared-canvas-view-controls"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button aria-label="缩小" title="缩小" onClick={() => zoom(1 / 1.25)}>
          −
        </button>
        <button
          aria-label="回到画布中心"
          title="回到画布中心"
          onClick={() => setView({ x: 6000, y: 4000, zoom: 0.65 })}
        >
          {Math.round(view.zoom * 100)}%
        </button>
        <button aria-label="放大" title="放大" onClick={() => zoom(1.25)}>
          +
        </button>
      </div>
      <button
        className="shared-canvas-minimap"
        aria-label="在缩略图上移动视角"
        onPointerDown={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          setView((v) =>
            clampView({
              ...v,
              x: ((e.clientX - r.left) / r.width) * canvasWidth,
              y: ((e.clientY - r.top) / r.height) * canvasHeight,
            }),
          );
        }}
      >
        <canvas ref={mini} />
      </button>
    </div>
  );
}
