/** Cloud sleep is a behaviour state, separate from the physics engine's resting bodies. */
export type CloudMotion = {
  mode: 'sleep' | 'float' | 'land';
  until: number;
  x: number;
  y: number;
};

export function cloudMotion(x: number, y: number, asleep = false): CloudMotion {
  return { mode: asleep ? 'sleep' : 'float', until: 0, x, y };
}

export function wakeCloud(state: CloudMotion, time: number) {
  state.mode = 'float';
  state.until = time + 3500;
}

export const cloudFlightSpeed = 42;
/** Turn a free-roaming cloud away from a projected wall before it settles against it. */
export function redirectCloudFlight(
  body: { x: number; y: number; vx: number; vy: number },
  state: CloudMotion,
  time: number,
  project: (point: { x: number; y: number }) => { x: number; y: number },
  random: () => number = Math.random,
) {
  const currentSpeed = Math.hypot(body.vx, body.vy);
  if (state.mode !== 'float' || currentSpeed < 5) return false;
  // Keep a minimum sight distance as steering slows near a projected target;
  // otherwise the cloud can approach a card forever without reaching its edge.
  const lookAhead = Math.max(48, currentSpeed * 0.8) / currentSpeed;
  const ahead = {
    x: body.x + body.vx * lookAhead,
    y: body.y + body.vy * lookAhead,
  };
  const safe = project(ahead),
    dx = safe.x - ahead.x,
    dy = safe.y - ahead.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.5) return false;
  const nx = dx / distance,
    ny = dy / distance;
  const into = body.vx * nx + body.vy * ny;
  if (into >= 0) return false;
  const vx = body.vx - 2 * into * nx,
    vy = body.vy - 2 * into * ny;
  const speed = Math.hypot(vx, vy) || 1;
  const reach = 140 + random() * 100;
  Object.assign(
    state,
    project({
      x: body.x + (vx / speed) * reach,
      y: body.y + (vy / speed) * reach,
    }),
  );
  state.until = time + 2200 + random() * 1800;
  body.vx -= 1.25 * into * nx;
  body.vy -= 1.25 * into * ny;
  return true;
}
/** A shared gentle speed limit; sleep itself is released only by interaction. */
export function steerCloud(
  body: { x: number; y: number; vx: number; vy: number },
  target: { x: number; y: number },
  time: number,
  dt: number,
  scale = 1,
) {
  let vx = (target.x - body.x) * 0.8,
    vy = (target.y + Math.sin(time * 0.0008) * 5 * scale - body.y) * 1.1;
  const speed = Math.hypot(vx, vy),
    cap = cloudFlightSpeed * scale;
  if (speed > cap) {
    vx *= cap / speed;
    vy *= cap / speed;
  }
  const blend = 1 - Math.exp(-dt * 2);
  body.vx += (vx - body.vx) * blend;
  body.vy += (vy - body.vy) * blend;
}

export function chooseCloudMotion(
  state: CloudMotion,
  time: number,
  width: number,
  height: number,
  random: () => number = Math.random,
) {
  if (state.mode === 'sleep' || time < state.until) return;
  const choice = random();
  state.mode = choice < 0.07 ? 'sleep' : choice < 0.2 ? 'land' : 'float';
  if (state.mode === 'float') {
    state.x = width * (0.18 + random() * 0.62);
    state.y = height * (0.18 + random() * 0.3);
  }
  state.until = time + 6000 + random() * 6000;
}
