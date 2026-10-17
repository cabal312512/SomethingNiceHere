export type ActorBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
};
export type DialogueLayout = {
  x: number;
  y: number;
  side: 'above' | 'below' | 'left' | 'right';
  overlap: number;
  tailX: number;
  tailY: number;
  anchor: number;
  speakerX: number;
  speakerY: number;
};
export type BubbleBinding = {
  node: HTMLElement;
  w: number;
  h: number;
  layout?: DialogueLayout;
  visible?: boolean;
  blockedAt?: number;
  clearAt?: number;
};
// React can detach and rebind a callback ref without replacing the bubble node.
const bindings = new WeakMap<HTMLElement, BubbleBinding>();
export function bindSpeechBubble(
  node: HTMLElement,
  scale: number,
  width: number,
): BubbleBinding {
  node.style.setProperty(
    '--chat-font',
    `${Math.max(11, Math.min(12, 17 * scale)) / scale}px`,
  );
  node.style.setProperty('--chat-line', `${1 / scale}px`);
  node.style.setProperty('--chat-pad-y', `${4 / scale}px`);
  node.style.setProperty('--chat-pad-x', `${8 / scale}px`);
  node.style.maxWidth = `${Math.min(160, width * scale * 0.65) / scale}px`;
  const w = node.offsetWidth,
    h = node.offsetHeight,
    saved = bindings.get(node);
  if (saved && saved.w === w && saved.h === h) return saved;
  const binding = { node, w, h };
  bindings.set(node, binding);
  return binding;
}
export function paintSpeechBubble(
  binding: BubbleBinding,
  speaker: ActorBox,
  actors: ActorBox[],
  width: number,
  height: number,
  now = performance.now(),
) {
  const { node, w, h } = binding,
    layout = placeDialogue(
      speaker,
      actors,
      w,
      h,
      width,
      height,
      binding.layout,
    );
  binding.layout = layout;
  node.style.transform = `translate3d(${layout.x.toFixed(2)}px,${layout.y.toFixed(2)}px,0) translate(-50%,-50%)`;
  node.style.setProperty('--tail-x', `${layout.tailX}px`);
  node.style.setProperty('--tail-y', `${layout.tailY}px`);
  if (layout.overlap > 1) {
    binding.clearAt = undefined;
    binding.blockedAt ??= now;
    if (now - binding.blockedAt >= 160) binding.visible = false;
  } else {
    binding.blockedAt = undefined;
    binding.clearAt ??= now;
    if (binding.visible !== false || now - binding.clearAt >= 100)
      binding.visible = true;
  }
  node.style.visibility = binding.visible === false ? 'hidden' : 'visible';
  node.dataset.side = layout.side;
}
type Bounds = { left: number; right: number; top: number; bottom: number };
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
function bounds(actor: ActorBox): Bounds {
  const c = Math.abs(Math.cos(actor.angle)),
    s = Math.abs(Math.sin(actor.angle)),
    w = (actor.w * c + actor.h * s) / 2 + 6,
    h = (actor.h * c + actor.w * s) / 2 + 6;
  return {
    left: actor.x - w,
    right: actor.x + w,
    top: actor.y - h,
    bottom: actor.y + h,
  };
}

/** Keep speech horizontal and outside every companion, including near card edges. */
export function placeDialogue(
  speaker: ActorBox,
  actors: ActorBox[],
  width: number,
  height: number,
  worldWidth: number,
  worldHeight: number,
  previous?: DialogueLayout,
): DialogueLayout {
  const box = bounds(speaker),
    obstacles = actors.map(bounds),
    gap = 12;
  const candidates = [
    [speaker.x, box.top - height / 2 - gap],
    [speaker.x - width * 0.7, box.top - height / 2 - gap],
    [speaker.x + width * 0.7, box.top - height / 2 - gap],
    [speaker.x, box.bottom + height / 2 + gap],
    [box.left - width / 2 - gap, speaker.y],
    [box.right + width / 2 + gap, speaker.y],
    [speaker.x, box.top - height * 1.5 - gap],
    [speaker.x - width, box.top - height * 1.5 - gap],
    [speaker.x + width, box.top - height * 1.5 - gap],
    [speaker.x, worldHeight * 0.45],
  ];
  const margin = Math.min(
    12,
    Math.max(0, (worldWidth - width) / 2),
    Math.max(0, (worldHeight - height) / 2),
  );
  const evaluate = (rawX: number, rawY: number, anchor: number) => {
    const x = clamp(rawX, width / 2 + margin, worldWidth - margin - width / 2),
      y = clamp(rawY, height / 2 + margin, worldHeight - height / 2 - margin),
      overlap = obstacles.reduce(
        (sum, r) =>
          sum +
          Math.max(
            0,
            Math.min(x + width / 2, r.right) - Math.max(x - width / 2, r.left),
          ) *
            Math.max(
              0,
              Math.min(y + height / 2, r.bottom) -
                Math.max(y - height / 2, r.top),
            ),
        0,
      ),
      score = overlap * 1000 + Math.hypot(x - speaker.x, y - speaker.y);
    return { x, y, score, overlap, anchor };
  };
  const layouts = candidates.map(([x, y], index) => evaluate(x!, y!, index));
  let best = layouts.reduce((a, b) => (a.score <= b.score ? a : b));
  const current = previous && layouts[previous.anchor];
  if (current && current.overlap <= 1) {
    // A shorter route is not a reason to flip a line that is already readable.
    best = current;
  } else if (previous) {
    const resting = evaluate(
      previous.x + speaker.x - previous.speakerX,
      previous.y + speaker.y - previous.speakerY,
      -1,
    );
    if (
      resting.overlap <= 1 &&
      Math.hypot(resting.x - speaker.x, resting.y - speaker.y) <
        Math.max(width * 1.8, speaker.h * 2, 80)
    )
      best = resting;
  }
  if (best.overlap > 1) {
    // Only search the wider free space when the nearby positions are all blocked.
    const xs = [width / 2 + margin, worldWidth - width / 2 - margin, speaker.x],
      ys = [height / 2 + margin, worldHeight - height / 2 - margin, speaker.y];
    for (const obstacle of obstacles) {
      xs.push(
        obstacle.left - width / 2 - gap,
        obstacle.right + width / 2 + gap,
      );
      ys.push(
        obstacle.top - height / 2 - gap,
        obstacle.bottom + height / 2 + gap,
      );
    }
    for (const x of xs)
      for (const y of ys) {
        const candidate = evaluate(x, y, -1);
        if (candidate.score < best.score) best = candidate;
      }
  }
  const { x, y, overlap } = best,
    dx = speaker.x - x,
    dy = speaker.y - y;
  const side =
    Math.abs(dx) / (width / 2) > Math.abs(dy) / (height / 2)
      ? dx > 0
        ? 'left'
        : 'right'
      : dy > 0
        ? 'above'
        : 'below';
  return {
    x,
    y,
    side,
    overlap,
    anchor: best.anchor,
    speakerX: speaker.x,
    speakerY: speaker.y,
    tailX: clamp(width / 2 + dx, 12, width - 12),
    tailY: clamp(height / 2 + dy, 10, height - 10),
  };
}
