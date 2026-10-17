/** One pointer anchor for both the full workshop and its playable entry. */
export function pinRigidBody(grip) {
  const b = grip.body,
    c = Math.cos(b.angle),
    s = Math.sin(b.angle);
  b.x = grip.target.x - grip.local.x * c + grip.local.y * s;
  b.y = grip.target.y - grip.local.x * s - grip.local.y * c;
  b.vx = grip.velocity.x;
  b.vy = grip.velocity.y;
  b.omega *= 0.7;
  b.wake();
  b.sync();
}
