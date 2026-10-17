const TAU = Math.PI * 2;

export function paintSceneBackdrop(renderer, c, time) {
  const g = renderer.game;
  if (g.preset !== 'space') return;
  c.save();
  c.lineWidth = 1.3;
  for (const { a, b, rest } of g.sceneLinks || []) {
    const p = a.body,
      q = b.body,
      mid = {
        x: (p.x + q.x) / 2,
        y: (p.y + q.y) / 2 + Math.min(10, rest * 0.08),
      };
    c.strokeStyle = '#F0FFFFA0';
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.quadraticCurveTo(mid.x, mid.y, q.x, q.y);
    c.stroke();
    const t = (time * 0.16 + a.seed) % 1;
    c.fillStyle = '#D5FFECCC';
    c.beginPath();
    c.arc(
      (1 - t) ** 2 * p.x + 2 * (1 - t) * t * mid.x + t * t * q.x,
      (1 - t) ** 2 * p.y + 2 * (1 - t) * t * mid.y + t * t * q.y,
      2,
      0,
      TAU,
    );
    c.fill();
  }
  for (const e of g.entities.values())
    for (const [i, p] of (e.trail || []).entries()) {
      c.globalAlpha = i / 32;
      c.fillStyle = e.color;
      c.beginPath();
      c.arc(p.x, p.y, 1 + i * 0.35, 0, TAU);
      c.fill();
    }
  c.restore();
}

export function paintRoller(renderer, c, e) {
  const b = e.body,
    { w, h } = b.visualMetrics();
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  c.fillStyle = '#CDAA80';
  c.strokeStyle = '#FFFFFF9C';
  c.lineWidth = 1.3;
  c.beginPath();
  c.roundRect(-w / 2, -h * 0.2, w, h * 0.4, h * 0.2);
  c.fill();
  c.stroke();
  const barrel = c.createLinearGradient(0, -h / 2, 0, h / 2);
  barrel.addColorStop(0, '#FFF1D9');
  barrel.addColorStop(0.4, '#F1D2AA');
  barrel.addColorStop(1, '#D6AE82');
  c.fillStyle = barrel;
  c.beginPath();
  c.roundRect(-w * 0.32, -h * 0.49, w * 0.64, h * 0.98, 5);
  c.fill();
  c.stroke();
  c.strokeStyle = '#BA997741';
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(i * w * 0.11, -h * 0.3);
    c.lineTo(i * w * 0.11, h * 0.3);
    c.stroke();
  }
  c.restore();
}
