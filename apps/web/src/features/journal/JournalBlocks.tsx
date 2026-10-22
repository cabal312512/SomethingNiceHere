import {
  useEffect,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
  type PointerEvent,
} from 'react';
import { Physics, type Body, type World } from '../game/core/physics.js';
import { elementPoint, elementSize } from '../../lib/element-space';
import type { JournalData } from '@snh/contracts/journal';
export type JournalBlocks = NonNullable<JournalData['blocks']>;
function BlockExpression({ mood }: { mood: JournalData['mood'] }) {
  const faces = {
    bright: 'm36 44 4-3 4 3m12 0 4-3 4 3M40 55q10 13 20 0Z',
    calm: 'M35 44q5 5 10 0m10 0q5 5 10 0M42 57q8 5 16 0',
    okay: 'M40 43v3m20-3v3M43 58h14',
    tired: 'm35 44 10 2m10 0 10-2M44 58q6-2 12 0',
    low: 'm35 40 10 4m10 0 10-4M41 60q9-8 18 0',
    tense: 'm35 40 10 5m10 0 10-5M40 59l5-3 5 3 5-3 5 3',
  };
  return (
    <g data-block-mood={mood}>
      <path
        d={faces[mood]}
        fill={mood === 'bright' ? '#69939e33' : 'none'}
        stroke="#50737e"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="32" cy="53" rx="4" ry="1.8" fill="#f3c1b3" opacity=".5" />
      <ellipse cx="68" cy="53" rx="4" ry="1.8" fill="#f3c1b3" opacity=".5" />
    </g>
  );
}
export function BlockArt({
  kind,
  color,
  mood = 'okay',
}: {
  kind: JournalBlocks[number]['kind'];
  color: string;
  mood?: JournalData['mood'];
}) {
  const special: Record<string, string> = {
    hex: 'M25 6h50l23 44-23 44H25L2 50 25 6Z',
    diamond: 'm50 3 47 47-47 47L3 50 50 3Z',
    pill: 'M28 4h44c33 0 33 92 0 92H28C-5 96-5 4 28 4Z',
    trapezoid: 'M23 5h54l20 90H3L23 5Z',
    dome: 'M4 94A46 88 0 0 1 96 94H4Z',
  };
  if (special[kind])
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path
          d={special[kind]}
          fill={color}
          stroke="#fff6df"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d={special[kind]}
          fill="none"
          stroke="#fff"
          strokeWidth="1.7"
          opacity=".3"
          transform="translate(8 8) scale(.84)"
        />
        <BlockExpression mood={mood} />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g strokeLinejoin="round">
        {kind === 'roof' ? (
          <>
            <path
              d="m50 5 46 89H4L50 5Z"
              fill={color}
              stroke="#fff6dc"
              strokeWidth="4"
            />
            <path
              d="M13 86 50 14l37 72H13Z"
              fill="none"
              stroke="#fff"
              opacity=".35"
              strokeWidth="2"
            />
            <path d="M47 63h6m-3-3v6" stroke="#547a82" strokeWidth="2" />
          </>
        ) : kind === 'ball' ? (
          <>
            <circle
              cx="50"
              cy="50"
              r="46"
              fill={color}
              stroke="#fff6e2"
              strokeWidth="4"
            />
            <circle
              cx="50"
              cy="50"
              r="34"
              fill="none"
              stroke="#fff"
              opacity=".3"
              strokeWidth="2"
            />
            <path
              d="M20 39c4-12 10-17 20-19"
              fill="none"
              stroke="#fff9"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <BlockExpression mood={mood} />
          </>
        ) : (
          <>
            <rect
              x="3"
              y="3"
              width="94"
              height="94"
              rx={kind === 'plank' ? 12 : 15}
              fill={color}
              stroke="#fff7e4"
              strokeWidth="4"
            />
            <rect
              x="10"
              y="10"
              width="80"
              height="80"
              rx="10"
              fill="none"
              stroke="#fff"
              opacity=".3"
              strokeWidth="1.5"
            />
            {kind === 'cube' ? (
              <>
                <circle cx="50" cy="50" r="20" fill="#fff" opacity=".16" />
                <path
                  d="m50 32 6 12 14 2-10 9 2 13-12-7-12 7 2-13-10-9 14-2 6-12Z"
                  fill="#fff3cc"
                  opacity=".8"
                />
              </>
            ) : (
              <>
                <path
                  d="M17 42h66m-66 15h66"
                  stroke="#fff"
                  opacity=".3"
                  strokeWidth="2"
                />
                <circle cx="25" cy="50" r="4" fill="#fff5dc" />
                <circle cx="75" cy="50" r="4" fill="#fff5dc" />
              </>
            )}
          </>
        )}
      </g>
    </svg>
  );
}
export function JournalBlockLayer({
  blocks,
  mood,
  active,
  disabled,
  onChange,
  onGrab,
  snapshotRef,
}: {
  blocks: JournalBlocks;
  mood: JournalData['mood'];
  active: boolean;
  disabled: boolean;
  onChange: (blocks: JournalBlocks) => void;
  onGrab: () => void;
  snapshotRef: MutableRefObject<(() => JournalBlocks) | null>;
}) {
  const layer = useRef<HTMLDivElement>(null),
    world = useRef<World | null>(null),
    bodies = useRef(new Map<string, Body>()),
    frame = useRef(0),
    lastTime = useRef(0),
    activeRef = useRef(false),
    notify = useRef(onChange),
    grab = useRef(onGrab),
    spec = useRef(blocks),
    lastReported = useRef(JSON.stringify(blocks)),
    drag = useRef<{
      id: string;
      dx: number;
      dy: number;
      vx: number;
      vy: number;
      mass: number;
      inertia: number;
      time: number;
    } | null>(null),
    quiet = useRef(0);
  notify.current = onChange;
  grab.current = onGrab;
  spec.current = blocks;
  activeRef.current = active && !disabled;
  function capture() {
    const r = layer.current ? elementSize(layer.current) : undefined;
    if (!r?.width || !r.height) return spec.current;
    return spec.current.map((s) => {
      const b = bodies.current.get(s.id);
      return b
        ? {
            ...s,
            x: Math.round(Math.max(0, Math.min(1000, (b.x / r.width) * 1000))),
            y: Math.round(Math.max(0, Math.min(1000, (b.y / r.height) * 1000))),
            angle: Math.round(
              (((((b.angle * 180) / Math.PI + 180) % 360) + 360) % 360) - 180,
            ),
          }
        : s;
    });
  }
  snapshotRef.current = capture;
  function paint() {
    for (const [id, b] of bodies.current) {
      const node = layer.current?.querySelector<HTMLElement>(
        `[data-block="${id}"]`,
      );
      if (node) {
        node.style.left = `${b.x}px`;
        node.style.top = `${b.y}px`;
        node.style.rotate = `${b.angle}rad`;
      }
    }
  }
  function report() {
    const pose = capture(),
      json = JSON.stringify(pose);
    if (json !== lastReported.current) {
      lastReported.current = json;
      notify.current(pose);
    }
  }
  function tick(now: number) {
    frame.current = 0;
    if (!activeRef.current || document.hidden || !world.current) return;
    const dt = Math.min(
      0.025,
      (now - (lastTime.current || now - 16.67)) / 1000,
    );
    lastTime.current = now;
    world.current.step(dt / 2);
    world.current.step(dt / 2);
    paint();
    const moving = [...bodies.current.values()].some(
      (b) =>
        !b.sleeping &&
        (Math.hypot(b.vx, b.vy) > 1.8 || Math.abs(b.omega) > 0.07),
    );
    quiet.current = moving || drag.current ? 0 : quiet.current + 1;
    if (quiet.current < 45) frame.current = requestAnimationFrame(tick);
    else report();
  }
  function start() {
    quiet.current = 0;
    lastTime.current = 0;
    if (!frame.current && activeRef.current)
      frame.current = requestAnimationFrame(tick);
  }
  function rebuild() {
    const r = layer.current ? elementSize(layer.current) : undefined;
    if (!r?.width || !r.height) return;
    const w = new Physics.World(r.width, r.height);
    w.gravity = 420;
    world.current = w;
    bodies.current.clear();
    const unit = Math.min(r.width, r.height),
      size = Math.max(23, unit * 0.14);
    for (const s of spec.current) {
      const width =
          s.kind === 'plank'
            ? size * 1.8
            : s.kind === 'pill'
              ? size * 1.5
              : size,
        height =
          s.kind === 'plank'
            ? size * 0.48
            : s.kind === 'pill'
              ? size * 0.7
              : size;
      const options = {
        friction: 0.7,
        bounce: s.kind === 'ball' ? 0.34 : 0.12,
      };
      let polygon: { x: number; y: number }[] | null = null;
      if (s.kind === 'roof')
        polygon = [
          { x: 0, y: -height / 2 },
          { x: width / 2, y: height / 2 },
          { x: -width / 2, y: height / 2 },
        ];
      if (s.kind === 'hex')
        polygon = Array.from({ length: 6 }, (_, i) => ({
          x: (Math.cos((i * Math.PI) / 3) * width) / 2,
          y: (Math.sin((i * Math.PI) / 3) * height) / 2,
        }));
      if (s.kind === 'diamond')
        polygon = [
          { x: 0, y: -height / 2 },
          { x: width / 2, y: 0 },
          { x: 0, y: height / 2 },
          { x: -width / 2, y: 0 },
        ];
      if (s.kind === 'trapezoid')
        polygon = [
          { x: -width * 0.28, y: -height / 2 },
          { x: width * 0.28, y: -height / 2 },
          { x: width / 2, y: height / 2 },
          { x: -width / 2, y: height / 2 },
        ];
      if (s.kind === 'dome')
        polygon = Array.from({ length: 13 }, (_, i) => ({
          x: (Math.cos(Math.PI + (i * Math.PI) / 12) * width) / 2,
          y: height / 2 + Math.sin(Math.PI + (i * Math.PI) / 12) * height,
        }));
      if (s.kind === 'pill')
        polygon = Array.from({ length: 16 }, (_, i) => {
          const angle = (i * Math.PI) / 8;
          return {
            x:
              (Math.cos(angle) * height) / 2 +
              ((Math.cos(angle) >= 0 ? 1 : -1) * (width - height)) / 2,
            y: (Math.sin(angle) * height) / 2,
          };
        });
      const b =
        s.kind === 'ball'
          ? new Physics.Body(
              (s.x / 1000) * r.width,
              (s.y / 1000) * r.height,
              [],
              { ...options, radius: size / 2 },
            )
          : polygon
            ? new Physics.Body(
                (s.x / 1000) * r.width,
                (s.y / 1000) * r.height,
                polygon,
                options,
              )
            : Physics.Body.rectangle(
                (s.x / 1000) * r.width,
                (s.y / 1000) * r.height,
                width,
                height,
                options,
              );
      b.angle = (s.angle * Math.PI) / 180;
      b.sync();
      w.add(b);
      bodies.current.set(s.id, b);
      const el = layer.current!.querySelector<HTMLElement>(
        `[data-block="${s.id}"]`,
      );
      if (el) {
        el.style.width = width + 'px';
        el.style.height = height + 'px';
      }
    }
    paint();
    start();
  }
  useLayoutEffect(() => {
    if (!world.current || JSON.stringify(blocks) !== lastReported.current)
      rebuild();
  }, [blocks]);
  useEffect(() => {
    const resize = new ResizeObserver(() => rebuild());
    if (layer.current) resize.observe(layer.current);
    const visibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      snapshotRef.current = null;
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => {
    if (active && !disabled) start();
    else {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      release();
      report();
    }
  }, [active, disabled]);
  function down(e: PointerEvent<HTMLButtonElement>, id: string) {
    if (!activeRef.current || drag.current || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const b = bodies.current.get(id);
    if (!b) return;
    grab.current();
    const { x, y } = elementPoint(layer.current!, e);
    drag.current = {
      id,
      dx: x - b.x,
      dy: y - b.y,
      vx: 0,
      vy: 0,
      mass: b.invMass,
      inertia: b.invInertia,
      time: performance.now(),
    };
    b.static = true;
    b.invMass = 0;
    b.invInertia = 0;
    b.vx = b.vy = b.omega = 0;
    b.wake();
    e.currentTarget.setPointerCapture(e.pointerId);
    start();
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    const b = bodies.current.get(d.id)!,
      r = elementSize(layer.current!),
      point = elementPoint(layer.current!, e),
      x = Math.max(25, Math.min(r.width - 25, point.x - d.dx)),
      y = Math.max(45, Math.min(r.height - 25, point.y - d.dy)),
      now = performance.now(),
      dt = Math.max(0.008, (now - d.time) / 1000);
    d.vx = Math.max(-450, Math.min(450, (x - b.x) / dt));
    d.vy = Math.max(-450, Math.min(450, (y - b.y) / dt));
    d.time = now;
    b.x = x;
    b.y = y;
    b.sync();
    for (const body of bodies.current.values()) body.wake();
    paint();
    start();
  }
  function release() {
    const d = drag.current;
    if (!d) return;
    const b = bodies.current.get(d.id);
    if (b) {
      b.static = false;
      b.invMass = d.mass;
      b.invInertia = d.inertia;
      b.vx = d.vx * 0.65;
      b.vy = d.vy * 0.65;
      b.wake();
    }
    drag.current = null;
    report();
    start();
  }
  return (
    <div
      ref={layer}
      className={`j-block-layer ${active ? 'is-active' : ''}`}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {blocks.map((s) => (
        <button
          key={s.id}
          data-block={s.id}
          className="j-block"
          disabled={!active || disabled}
          aria-label={`${s.kind} · ${s.id.slice(0, 4)}`}
          onPointerDown={(e) => down(e, s.id)}
          onKeyDown={(e) => {
            const b = bodies.current.get(s.id);
            if (!b || !activeRef.current) return;
            const move: Record<string, [number, number]> = {
              ArrowLeft: [-50, 0],
              ArrowRight: [50, 0],
              ArrowUp: [0, -110],
              ArrowDown: [0, 50],
              ' ': [0, -190],
            };
            const impulse = move[e.key];
            if (impulse) {
              e.preventDefault();
              grab.current();
              b.impulse(...impulse);
              start();
            }
          }}
        >
          <BlockArt kind={s.kind} color={s.color} mood={mood} />
        </button>
      ))}
    </div>
  );
}
