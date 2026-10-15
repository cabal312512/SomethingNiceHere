import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type MutableRefObject,
  type CSSProperties,
} from 'react';
import { inkColors, stampKeys, type JournalData } from '@snh/contracts/journal';
import type { Locale } from '@snh/contracts';
import { JournalGlyph } from './JournalArt';
import { StickerArt } from './StickerArt';
import { JournalDrawing } from './JournalDrawing';
import {
  BlockArt,
  JournalBlockLayer,
  type JournalBlocks,
} from './JournalBlocks';
import { journalText } from './copy';
type Tool =
  | 'pen'
  | 'pencil'
  | 'marker'
  | 'eraser'
  | 'rubber'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'move'
  | 'blocks';
const tools: Tool[] = [
  'pen',
  'pencil',
  'marker',
  'line',
  'rect',
  'ellipse',
  'eraser',
  'rubber',
  'move',
  'blocks',
];
const blockColors = [
  '#ecae66',
  '#85c5b0',
  '#9bb9e4',
  '#c0a3d5',
  '#e8a2a1',
] as const;
const shaped = (mode: Tool) => ['line', 'rect', 'ellipse'].includes(mode);
function hit(stroke: JournalData['strokes'][number], x: number, y: number) {
  if (stroke.tool === 'rubber') return false;
  let points = stroke.points;
  const a = points[0]!,
    b = points.at(-1)!;
  if (stroke.tool === 'rect') points = [a, [b[0], a[1]], b, [a[0], b[1]], a];
  if (stroke.tool === 'ellipse')
    points = Array.from({ length: 25 }, (_, i) => {
      const angle = (i * Math.PI) / 12;
      return [
        (a[0] + b[0]) / 2 + (Math.abs(a[0] - b[0]) / 2) * Math.cos(angle),
        (a[1] + b[1]) / 2 + (Math.abs(a[1] - b[1]) / 2) * Math.sin(angle),
      ];
    });
  if (points.length === 1) return Math.hypot(a[0] - x, a[1] - y) < 35;
  return points.some((p, i) => {
    const q = points[i + 1];
    if (!q) return false;
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      t = Math.max(
        0,
        Math.min(
          1,
          ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1),
        ),
      );
    return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t) < 30;
  });
}
export function JournalBoard({
  data,
  onChange,
  locale,
  disabled = false,
  snapshotRef,
}: {
  data: JournalData;
  onChange: (data: JournalData) => void;
  locale: Locale;
  disabled?: boolean;
  snapshotRef?: MutableRefObject<(() => JournalData) | null>;
}) {
  const t = journalText(locale),
    [mode, setMode] = useState<Tool>('pen'),
    [ink, setInk] = useState<(typeof inkColors)[number]>(inkColors[0]),
    [size, setSize] = useState(7),
    [history, setHistory] = useState<JournalData[]>([]),
    [limit, setLimit] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [paused, setPaused] = useState(false);
  const paper = useRef<HTMLDivElement>(null),
    current = useRef(data),
    blockSnapshot = useRef<(() => JournalBlocks) | null>(null),
    gesture = useRef<{
      stroke?: number;
      stamp?: string;
      erase?: boolean;
      dx?: number;
      dy?: number;
      x?: number;
      y?: number;
      node?: HTMLElement;
    } | null>(null);
  current.current = data;
  useEffect(() => {
    if (disabled) setPaused(true);
  }, [disabled]);
  const capture = () => ({
    ...current.current,
    ...(gesture.current?.stamp
      ? {
          stamps: current.current.stamps.map((s) =>
            s.id === gesture.current!.stamp
              ? { ...s, x: gesture.current!.x!, y: gesture.current!.y! }
              : s,
          ),
        }
      : {}),
    ...(current.current.blocks?.length
      ? { blocks: blockSnapshot.current?.() ?? current.current.blocks }
      : {}),
  });
  if (snapshotRef) snapshotRef.current = capture;
  const apply = (next: JournalData) => {
    current.current = next;
    onChange(next);
  };
  const remember = () =>
    setHistory((v) => [...v.slice(-19), structuredClone(capture())]);
  function point(e: PointerEvent) {
    const r = paper.current!.getBoundingClientRect();
    return [
      Math.round(
        Math.max(0, Math.min(1000, ((e.clientX - r.left) / r.width) * 1000)),
      ),
      Math.round(
        Math.max(0, Math.min(1000, ((e.clientY - r.top) / r.height) * 1000)),
      ),
    ] as [number, number];
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled || e.button !== 0 || gesture.current) return;
    const [x, y] = point(e),
      stamp = (e.target as Element).closest<HTMLElement>('[data-stamp]')
        ?.dataset.stamp;
    if (stamp) {
      const item = current.current.stamps.find((s) => s.id === stamp)!,
        node = paper.current!.querySelector<HTMLElement>(
          `[data-stamp="${stamp}"]`,
        )!;
      remember();
      setSelected(stamp);
      gesture.current = {
        stamp,
        dx: x - item.x,
        dy: y - item.y,
        x: item.x,
        y: item.y,
        node,
      };
      node.classList.add('is-dragging');
      node.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    } else if (mode === 'eraser') {
      remember();
      gesture.current = { erase: true };
      apply({
        ...current.current,
        strokes: current.current.strokes.filter((s) => !hit(s, x, y)),
      });
    } else if (mode !== 'move' && mode !== 'blocks') {
      if (
        data.strokes.length >= 24 ||
        data.strokes.reduce((s, v) => s + v.points.length, 0) >= 1800
      ) {
        setLimit(true);
        return;
      }
      remember();
      setSelected(null);
      gesture.current = { stroke: current.current.strokes.length };
      apply({
        ...current.current,
        strokes: [
          ...current.current.strokes,
          {
            color: ink,
            tool: mode,
            width: Math.min(
              36,
              Math.max(
                2,
                Math.round(
                  mode === 'marker'
                    ? size * 2.6
                    : mode === 'pencil'
                      ? size * 0.55
                      : size,
                ),
              ),
            ),
            points: shaped(mode)
              ? [
                  [x, y],
                  [x, y],
                ]
              : [[x, y]],
          },
        ],
      });
    } else {
      setSelected(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || disabled) return;
    const [x, y] = point(e),
      d = current.current;
    if (g.stamp) {
      g.x = Math.max(50, Math.min(950, x - g.dx!));
      g.y = Math.max(50, Math.min(950, y - g.dy!));
      g.node!.style.left = `${g.x / 10}%`;
      g.node!.style.top = `${g.y / 10}%`;
      return;
    }
    if (g.erase) {
      const next = d.strokes.filter((s) => !hit(s, x, y));
      if (next.length !== d.strokes.length) apply({ ...d, strokes: next });
      return;
    }
    const stroke = d.strokes[g.stroke!]!,
      last = stroke.points.at(-1)!;
    if (Math.hypot(x - last[0], y - last[1]) < 4) return;
    if (
      !shaped(mode) &&
      (stroke.points.length >= 180 ||
        d.strokes.reduce((s, v) => s + v.points.length, 0) >= 1800)
    ) {
      setLimit(true);
      return;
    }
    apply({
      ...d,
      strokes: d.strokes.map((s, i) =>
        i === g.stroke
          ? {
              ...s,
              points: shaped(mode)
                ? [s.points[0]!, [x, y]]
                : [...s.points, [x, y] as [number, number]],
            }
          : s,
      ),
    });
  }
  function end() {
    const g = gesture.current;
    if (g?.stamp) {
      g.node?.classList.remove('is-dragging');
      apply({
        ...current.current,
        stamps: current.current.stamps.map((s) =>
          s.id === g.stamp ? { ...s, x: g.x!, y: g.y! } : s,
        ),
      });
    }
    gesture.current = null;
  }
  function stamp(kind: JournalData['stamps'][number]['kind']) {
    if (disabled) return;
    if (data.stamps.length >= 16) {
      setLimit(true);
      return;
    }
    remember();
    const n = data.stamps.length,
      id = crypto.randomUUID();
    apply({
      ...data,
      stamps: [
        ...data.stamps,
        {
          id,
          kind,
          x: 300 + (n % 4) * 135,
          y: 300 + (Math.floor(n / 4) % 4) * 130,
          angle: ((n % 5) - 2) * 7,
        },
      ],
    });
    setMode('move');
    setSelected(id);
  }
  function block(kind: JournalBlocks[number]['kind']) {
    const blocks = capture().blocks ?? [];
    if (blocks.length >= 50) {
      setLimit(true);
      return;
    }
    remember();
    const n = blocks.length;
    apply({
      ...capture(),
      blocks: [
        ...blocks,
        {
          id: crypto.randomUUID(),
          kind,
          color: blockColors[n % 5]!,
          x: 250 + (n % 4) * 150,
          y: 180,
          angle: 0,
        },
      ],
    });
    setPaused(false);
  }
  const selectedStamp = data.stamps.find((s) => s.id === selected);
  return (
    <>
      <div className="j-creative-toolbar" role="group" aria-label={t.board}>
        {tools.map((m) => (
          <button
            key={m}
            className={mode === m ? 'is-selected' : ''}
            aria-label={t[m]}
            title={t[m]}
            aria-pressed={mode === m}
            disabled={disabled}
            onClick={() => {
              setMode(m);
              setSelected(null);
            }}
          >
            <JournalGlyph name={m} size={19} />
          </button>
        ))}
      </div>
      <div className="j-tool-options">
        {mode === 'blocks' ? (
          <div className="j-block-tools" role="group" aria-label={t.blocks}>
            {(
              [
                'cube',
                'ball',
                'roof',
                'plank',
                'hex',
                'diamond',
                'pill',
                'trapezoid',
                'dome',
              ] as const
            ).map((b, i) => (
              <button
                key={b}
                aria-label={`${t.blocks} · ${t[b]}`}
                title={t[b]}
                disabled={disabled}
                onClick={() => block(b)}
              >
                <BlockArt
                  kind={b}
                  color={blockColors[i % 5]!}
                  mood={data.mood}
                />
              </button>
            ))}
            <button
              aria-label={paused ? t.resume : t.pause}
              title={paused ? t.resume : t.pause}
              disabled={disabled}
              onClick={() => setPaused((v) => !v)}
            >
              <JournalGlyph name={paused ? 'sun' : 'rest'} size={19} />
            </button>
            <small>{data.blocks?.length ?? 0}/50</small>
          </div>
        ) : (
          <>
            {mode !== 'rubber' && (
              <span className="j-ink-set" role="group" aria-label={t.ink}>
                {inkColors.map((c, i) => (
                  <button
                    key={c}
                    className={ink === c ? 'is-selected' : ''}
                    style={{ '--ink': c } as CSSProperties}
                    aria-label={`${t.ink} ${i + 1}`}
                    aria-pressed={ink === c}
                    disabled={disabled}
                    onClick={() => setInk(c)}
                  />
                ))}
              </span>
            )}
            <span
              className="j-stroke-sizes"
              role="group"
              aria-label={mode === 'rubber' ? t.eraserSize : t.size}
            >
              {[4, 7, 13].map((n) => (
                <button
                  key={n}
                  title={`${mode === 'rubber' ? t.eraserSize : t.size} ${n}`}
                  aria-label={`${mode === 'rubber' ? t.eraserSize : t.size} ${n}`}
                  aria-pressed={n === size}
                  disabled={disabled}
                  onClick={() => setSize(n)}
                >
                  <i style={{ width: n * 0.6 + 2, height: n * 0.6 + 2 }} />
                </button>
              ))}
            </span>
          </>
        )}
        <span className="j-history-tools">
          <button
            aria-label={t.undo}
            title={t.undo}
            disabled={disabled || !history.length}
            onClick={() => {
              const last = history.at(-1)!;
              setHistory((v) => v.slice(0, -1));
              apply({
                ...current.current,
                strokes: last.strokes,
                stamps: last.stamps,
                blocks: last.blocks ?? [],
              });
              setSelected(null);
              setLimit(false);
            }}
          >
            <JournalGlyph name="undo" size={17} />
          </button>
          <button
            aria-label={t.clear}
            title={t.clear}
            disabled={
              disabled ||
              (!data.stamps.length &&
                !data.strokes.length &&
                !data.blocks?.length)
            }
            onClick={() => {
              if (window.confirm(t.clearHint)) {
                remember();
                apply({ ...data, strokes: [], stamps: [], blocks: [] });
                setSelected(null);
                setLimit(false);
              }
            }}
          >
            <JournalGlyph name="trash" size={17} />
          </button>
        </span>
      </div>
      <div
        ref={paper}
        className={`j-paper paper-${data.paper} mode-${mode}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        aria-label={t.board}
      >
        <i className="j-paper-tape" aria-hidden="true" />
        {!data.strokes.length &&
          !data.stamps.length &&
          !data.blocks?.length && (
            <div className="j-paper-guide" aria-hidden="true">
              <JournalGlyph name="pen" size={42} />
              <span />
              <StickerArt kind="star" />
            </div>
          )}
        <svg
          className="j-drawing"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <JournalDrawing strokes={data.strokes} />
        </svg>
        {data.stamps.map((s) => (
          <button
            key={s.id}
            data-stamp={s.id}
            className={`j-stamp stamp-${s.kind} ${selected === s.id ? 'is-selected' : ''}`}
            disabled={disabled || mode === 'blocks'}
            title={`${t[s.kind]} · ${t.move}`}
            aria-label={t[s.kind]}
            style={{
              left: `${s.x / 10}%`,
              top: `${s.y / 10}%`,
              rotate: `${s.angle}deg`,
            }}
            onFocus={() => setSelected(s.id)}
            onKeyDown={(e) => {
              const delta: Record<string, [number, number]> = {
                ArrowLeft: [-20, 0],
                ArrowRight: [20, 0],
                ArrowUp: [0, -20],
                ArrowDown: [0, 20],
              };
              const d = delta[e.key];
              if (d && !disabled) {
                e.preventDefault();
                remember();
                apply({
                  ...data,
                  stamps: data.stamps.map((v) =>
                    v.id === s.id
                      ? {
                          ...v,
                          x: Math.max(50, Math.min(950, v.x + d[0])),
                          y: Math.max(50, Math.min(950, v.y + d[1])),
                        }
                      : v,
                  ),
                });
              }
              if ((e.key === 'Delete' || e.key === 'Backspace') && !disabled) {
                e.preventDefault();
                remember();
                apply({
                  ...data,
                  stamps: data.stamps.filter((v) => v.id !== s.id),
                });
                setSelected(null);
              }
            }}
          >
            <StickerArt kind={s.kind} />
          </button>
        ))}
        <JournalBlockLayer
          blocks={data.blocks ?? []}
          mood={data.mood}
          active={mode === 'blocks' && !paused}
          disabled={disabled}
          onGrab={remember}
          snapshotRef={blockSnapshot}
          onChange={(blocks) => apply({ ...current.current, blocks })}
        />
        {selectedStamp && mode !== 'blocks' && (
          <div
            className="j-sticker-options"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span>{t[selectedStamp.kind]}</span>
            <button
              aria-label={t.rotate}
              title={t.rotate}
              disabled={disabled}
              onClick={() => {
                remember();
                apply({
                  ...data,
                  stamps: data.stamps.map((s) =>
                    s.id === selected
                      ? { ...s, angle: s.angle >= 28 ? -35 : s.angle + 7 }
                      : s,
                  ),
                });
              }}
            >
              <JournalGlyph name="rotate" size={16} />
            </button>
            <button
              aria-label={t.deleteSticker}
              title={t.deleteSticker}
              disabled={disabled}
              onClick={() => {
                remember();
                apply({
                  ...data,
                  stamps: data.stamps.filter((s) => s.id !== selected),
                });
                setSelected(null);
              }}
            >
              <JournalGlyph name="trash" size={15} />
            </button>
          </div>
        )}
      </div>
      <div className="j-stamp-tray" role="group" aria-label={t.stickers}>
        {stampKeys.map((s) => (
          <button
            key={s}
            aria-label={`${t.stickers} · ${t[s]}`}
            title={t[s]}
            disabled={disabled}
            onClick={() => stamp(s)}
          >
            <StickerArt kind={s} />
          </button>
        ))}
      </div>
      <div className="j-paper-foot">
        <span role="status">
          {limit
            ? t.limit
            : mode === 'blocks'
              ? t.physicsHint
              : mode === 'eraser'
                ? t.eraseHint
                : mode === 'move'
                  ? ''
                  : t.drawHint}
        </span>
        <div className="j-paper-palettes" role="group" aria-label={t.palettes}>
          {(['mint', 'sky', 'peach', 'lilac'] as const).map((p) => (
            <button
              key={p}
              className={`paper-${p} ${data.paper === p ? 'is-selected' : ''}`}
              title={t[p]}
              aria-label={t[p]}
              aria-pressed={data.paper === p}
              disabled={disabled}
              onClick={() => apply({ ...data, paper: p })}
            />
          ))}
        </div>
      </div>
    </>
  );
}
