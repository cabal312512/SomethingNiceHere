import type { Body } from '../game/core/physics.js';
import { calculatorReaction } from './calculator-reaction';
import { calculatorWeaponRadius } from './calculator-weapon';
export function calculatorMount(
  sample: { x: number; y: number; size: number },
  angle: number,
) {
  return {
    x: sample.x + Math.cos(angle) * sample.size * calculatorWeaponRadius,
    y: sample.y + Math.sin(angle) * sample.size * calculatorWeaponRadius,
  };
}

/** Passive propulsion only; combat and scripted flight remain opt-in adapters. */
export function hoverCalculator(
  body: Body,
  dt: number,
  gravity: number,
  now?: number,
) {
  if (body.static || !body.invMass) return;
  if (now !== undefined && calculatorReaction(body).active(now)) return;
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
