import type { Body } from '../game/core/physics.js';

/** Physical point corresponding to the blue emitter on the left edge of the SVG. */
export function calculatorEmitter(sample: {
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
}) {
  const a = sample.angle ?? 0,
    dx = (-31 / 110) * sample.w,
    dy = (-5 / 110) * sample.h;
  return {
    x: sample.x + Math.cos(a) * dx - Math.sin(a) * dy,
    y: sample.y + Math.sin(a) * dx + Math.cos(a) * dy,
  };
}

/** Passive propulsion only. Xiao Dian has no roaming, hops or random attack scheduler. */
export function calculatorFocus(
  sample: Parameters<typeof calculatorEmitter>[0],
) {
  const port = calculatorEmitter(sample),
    a = sample.angle ?? 0;
  return {
    x: port.x - Math.cos(a) * sample.w * 0.37,
    y: port.y - Math.sin(a) * sample.w * 0.37,
  };
}
export function hoverCalculator(body: Body, dt: number, gravity: number) {
  if (body.static || !body.invMass) return;
  body.wake();
  body.force(0, -gravity / body.invMass);
  const damping = Math.exp(-dt * 4);
  body.vx *= damping;
  body.vy *= damping;
  body.omega +=
    (-Math.atan2(Math.sin(body.angle), Math.cos(body.angle)) * 8 -
      body.omega * 4) *
    dt;
}
