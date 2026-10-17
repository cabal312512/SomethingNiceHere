import type { CompanionExpression } from './CompanionArt';
export type SproutSpace = {
  width: number;
  height: number;
  floor: number;
  gravity: number;
};
export type SproutExcursion = {
  kind: 'circle' | 'linger' | 'leap' | 'dash';
  start: number;
  end: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  phase: number;
  direction: number;
  vx: number;
  vy: number;
  launched?: boolean;
  originX?: number;
  originY?: number;
};
type Flyer = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  wake: () => void;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Shared acceleration curve, used by authored actions and all random sprout behaviour. */
export function startSproutDash(
  body: { x: number; y: number },
  target: { x: number; y: number },
  time: number,
  duration = 1000,
): SproutExcursion {
  return {
    kind: 'dash',
    start: time,
    end: time + Math.max(650, duration),
    x: target.x,
    y: target.y,
    originX: body.x,
    originY: body.y,
    rx: 0,
    ry: 0,
    phase: 0,
    direction: Math.sign(target.x - body.x) || 1,
    vx: 0,
    vy: 0,
  };
}
export function chooseSproutExcursion(
  body: { x: number; y: number; w: number },
  time: number,
  space: SproutSpace,
  random: () => number = Math.random,
): SproutExcursion | undefined {
  const choice = random();
  if (choice >= 0.41) return;
  if (choice >= 0.33)
    return startSproutDash(
      body,
      {
        x: body.x < space.width * 0.5 ? space.width * 0.83 : space.width * 0.17,
        y: clamp(
          body.y - space.height * (0.06 + random() * 0.13),
          body.w,
          space.floor - body.w * 1.1,
        ),
      },
      time,
      900 + random() * 300,
    );
  const kind = choice < 0.11 ? 'circle' : choice < 0.22 ? 'linger' : 'leap',
    radius =
      Math.min(space.width * 0.14, space.height * 0.19) *
      (0.75 + random() * 0.3),
    x = clamp(
      space.width * (0.18 + random() * 0.64),
      radius + body.w,
      space.width - radius - body.w,
    ),
    y = space.height * (0.22 + random() * 0.25),
    duration =
      kind === 'linger' ? 9000 + random() * 6500 : 6500 + random() * 4000;
  const state: SproutExcursion = {
    kind,
    start: time,
    end: time + duration,
    x,
    y,
    rx: radius,
    ry: radius * 0.72,
    phase: Math.atan2(body.y - y, body.x - x),
    direction: random() < 0.5 ? -1 : 1,
    vx: 0,
    vy: 0,
  };
  if (kind === 'leap') {
    let target = space.width * (0.12 + random() * 0.76);
    if (Math.abs(target - body.x) < space.width * 0.3)
      target =
        body.x < space.width * 0.5 ? space.width * 0.88 : space.width * 0.12;
    state.vy = -Math.sqrt(
      2 * space.gravity * Math.min(space.height * 0.22, space.width * 0.24),
    );
    const airtime = (2 * -state.vy) / space.gravity;
    state.vx = (target - body.x) / airtime;
    state.x = target;
    state.end = time + airtime * 1000 + 350;
  }
  return state;
}
export function advanceSproutExcursion(
  state: SproutExcursion,
  body: Flyer,
  time: number,
  dt: number,
  space: SproutSpace,
):
  | { levitating: boolean; hovering: boolean; expression: CompanionExpression }
  | undefined {
  if (time >= state.end) return;
  body.wake();
  if (state.kind === 'dash') {
    const progress = clamp(
        (time - state.start) / (state.end - state.start),
        0,
        1,
      ),
      t = clamp((progress - 0.32) / 0.68, 0, 1),
      fromX = state.originX ?? body.x,
      fromY = state.originY ?? body.y,
      seconds = ((state.end - state.start) / 1000) * 0.68,
      x = fromX + (state.x - fromX) * t * t,
      y = fromY + (state.y - fromY) * t * t,
      vx = progress < 0.32 ? 0 : ((state.x - fromX) * 2 * t) / seconds,
      vy = progress < 0.32 ? 0 : ((state.y - fromY) * 2 * t) / seconds,
      follow = 1 - Math.exp(-22 * dt);
    body.vx += (vx + (x - body.x) * 12 - body.vx) * follow;
    body.vy += (vy + (y - body.y) * 12 - body.vy) * follow;
    body.omega += (-body.angle * 10 - body.omega * 4) * dt;
    return {
      levitating: true,
      hovering: progress < 0.32,
      expression: progress < 0.32 ? 'determined' : 'flying',
    };
  }
  if (state.kind === 'leap') {
    if (!state.launched) {
      body.vx = state.vx;
      body.vy = state.vy;
      state.launched = true;
    }
    body.omega += (-body.angle * 5 - body.omega * 2) * dt;
    return { levitating: false, hovering: false, expression: 'flying' };
  }
  const elapsed = (time - state.start) / 1000,
    angular = (state.direction * Math.PI * 2) / 4.8,
    angle = state.phase + elapsed * angular,
    x =
      state.kind === 'circle'
        ? state.x + Math.cos(angle) * state.rx
        : state.x + Math.sin(elapsed * 0.9) * 4,
    y =
      state.kind === 'circle'
        ? state.y + Math.sin(angle) * state.ry
        : state.y + Math.sin(elapsed * 1.6) * 5,
    vx = state.kind === 'circle' ? -Math.sin(angle) * state.rx * angular : 0,
    vy = state.kind === 'circle' ? Math.cos(angle) * state.ry * angular : 0,
    limit = Math.max(120, space.width * 0.55);
  body.vx += clamp((x - body.x) * 5 + (vx - body.vx) * 2.8, -limit, limit) * dt;
  body.vy += clamp((y - body.y) * 5 + (vy - body.vy) * 2.8, -limit, limit) * dt;
  body.omega += (-body.angle * 6 - body.omega * 2.5) * dt;
  return {
    levitating: true,
    hovering: state.kind === 'linger',
    expression: state.kind === 'linger' ? 'looking' : 'flying',
  };
}
