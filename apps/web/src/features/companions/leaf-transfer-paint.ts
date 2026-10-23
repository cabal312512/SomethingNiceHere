import type { CompanionParticle } from './companion-particle';

/** One finite, curved light filament; motes are sampled analytically, with no retained trail history. */
export function paintLeafTransfer(
  ctx: CanvasRenderingContext2D,
  p: Readonly<CompanionParticle>,
) {
  const trail = p.leafTrail!;
  const age = 1 - p.life / p.max,
    distance = Math.hypot(trail.dx, trail.dy);
  const nx = -trail.dy / distance,
    ny = trail.dx / distance;
  const point = (t: number, offset = 0) => {
    const bend = Math.sin(t * Math.PI) * trail.bend + offset;
    return { x: trail.dx * t + nx * bend, y: trail.dy * t + ny * bend };
  };
  ctx.lineCap = 'round';
  for (let n = 0; n < 30; n++) {
    const t = n / 30,
      next = (n + 1) / 30;
    const fade = Math.max(0, 1 - age / (0.62 + t * 0.38)) ** 1.6;
    if (!fade) continue;
    for (let strand = 0; strand < 2; strand++) {
      const offset = strand ? Math.sin(t * Math.PI * 3) * p.size * 0.06 : 0;
      const a = point(t, offset),
        b = point(next, offset);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.globalAlpha = fade * (strand ? 0.07 : 0.1);
      ctx.strokeStyle = '#44e4ae';
      ctx.lineWidth = strand ? 4 : 9;
      ctx.stroke();
      ctx.globalAlpha = fade * (strand ? 0.45 : 0.8);
      ctx.strokeStyle = strand ? '#73f4bf' : '#dcfff1';
      ctx.lineWidth = strand ? 0.7 : 1.4;
      ctx.stroke();
    }
  }
  for (let n = 0; n < 24; n++) {
    const t = (n + 0.5) / 24;
    const fade = Math.max(0, 1 - age / (0.65 + t * 0.35));
    const q = point(
      t,
      Math.sin(n * 2.399 + age * 2) * p.size * (0.1 + age * 0.35),
    );
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(n + age * 2);
    ctx.globalAlpha =
      fade * fade * (0.4 + Math.sin(n * 3.1 + age * 5) ** 2 * 0.5);
    ctx.fillStyle = n % 3 ? '#a6ffce' : '#f2ffdc';
    ctx.beginPath();
    if (n % 4 === 0) {
      ctx.moveTo(0, -3);
      ctx.quadraticCurveTo(4, 0, 0, 3);
      ctx.quadraticCurveTo(-2, 0, 0, -3);
    } else ctx.arc(0, 0, n % 2 ? 1 : 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
