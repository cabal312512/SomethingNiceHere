export function isRollingCompanion(kind) {
  return kind === 'pebble' || kind === 'tide';
}
/** Roll the whole body. A shared drive keeps rotation proportional to travel. */
export function driveCompanionRoll(body, dt, targetVelocity) {
  if (targetVelocity !== undefined) {
    body.wake();
    body.vx += (targetVelocity - body.vx) * (1 - Math.exp(-dt * 5));
  }
  const radius = Math.max(5, body.circle || body.visualMetrics().r);
  body.omega += (body.vx / radius - body.omega) * (1 - Math.exp(-dt * 12));
}
