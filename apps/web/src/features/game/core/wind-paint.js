const TAU = Math.PI * 2;
/** Upright wind ribbons and rising debris. The black-hole tool owns the flat spiral language. */
export function paintWorkshopWind(ctx, winds) {
  if (!winds.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let n = 0; n < winds.length - 1; n++) {
    const wind = winds[n],
      next = winds[n + 1],
      fade = (wind.life / wind.max) ** 2,
      heading = Math.atan2(next.y - wind.y, next.x - wind.x);
    ctx.save();
    ctx.translate(wind.x, wind.y);
    ctx.rotate(heading);
    ctx.globalAlpha = fade * 0.3;
    ctx.strokeStyle = '#d8fff1';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-wind.radius * 0.65, wind.radius * 0.08);
    ctx.bezierCurveTo(
      -wind.radius * 0.3,
      -wind.radius * 0.12,
      wind.radius * 0.15,
      wind.radius * 0.1,
      wind.radius * 0.35,
      -wind.radius * 0.15,
    );
    ctx.stroke();
    ctx.restore();
  }
  const wind = winds[winds.length - 1],
    age = 1 - wind.life / wind.max,
    fade = (1 - age) ** 1.5,
    r = wind.radius,
    phase = wind.phase + age * 2.8;
  ctx.translate(wind.x, wind.y);
  const mist = ctx.createLinearGradient(0, -r * 1.2, 0, r * 0.5);
  mist.addColorStop(0, '#d4fff410');
  mist.addColorStop(0.3, '#b8fce937');
  mist.addColorStop(0.75, '#dcfff341');
  mist.addColorStop(1, '#dcfff000');
  ctx.fillStyle = mist;
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r * 1.05);
  ctx.bezierCurveTo(
    -r * 0.54,
    -r * 0.25,
    -r * 0.16,
    r * 0.09,
    -r * 0.13,
    r * 0.4,
  );
  ctx.quadraticCurveTo(r * 0.05, r * 0.59, r * 0.22, r * 0.3);
  ctx.bezierCurveTo(
    r * 0.2,
    -r * 0.25,
    r * 0.62,
    -r * 0.6,
    r * 0.86,
    -r * 1.07,
  );
  ctx.quadraticCurveTo(0, -r * 1.34, -r * 0.72, -r * 1.05);
  ctx.fill();
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++)
    for (let n = 0; n < 10; n++) {
      const p = n / 9,
        y = r * (0.4 - p * 1.48),
        width = r * (0.1 + p ** 1.45 * 0.68),
        x = Math.sin(phase * 1.7 + p * 4.5) * r * 0.055 + p * p * r * 0.13,
        ellipse = width * (0.16 + p * 0.04),
        turn = Math.sin(phase * 2.3 - n * 0.6) * 0.35;
      for (let layer = 0; layer < 2; layer++) {
        ctx.globalAlpha = fade * (pass ? (layer ? 0.8 : 0.14) : 0.18);
        ctx.strokeStyle = layer ? (n % 3 ? '#d7fff4' : '#fffce5') : '#9af3df';
        ctx.lineWidth = layer ? 1.1 + p : 6 + p * 4;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          width,
          ellipse,
          -0.08,
          pass ? turn : Math.PI + turn,
          pass ? Math.PI + turn : TAU + turn,
        );
        ctx.stroke();
      }
    }
  // Raking gusts travel across the column instead of orbiting a central hole.
  for (let n = 0; n < 7; n++) {
    const p = (phase * 0.33 + n * 0.173) % 1,
      x = r * (-1.35 + p * 2.7),
      y = r * (-0.9 + (n % 4) * 0.32);
    ctx.globalAlpha = Math.sin(p * Math.PI) * fade * 0.65;
    ctx.strokeStyle = n % 2 ? '#e5fff8' : '#c1f9e9';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.35, y + r * 0.04);
    ctx.bezierCurveTo(
      x - r * 0.1,
      y - r * 0.09,
      x + r * 0.26,
      y + r * 0.08,
      x + r * 0.4,
      y - r * 0.07,
    );
    ctx.stroke();
  }
  for (let n = 0; n < 22; n++) {
    const p = (phase * 0.23 + n * 0.618) % 1,
      a = phase * 2 + n * 2.399 + p * TAU,
      width = r * (0.18 + p ** 1.5 * 0.8),
      x = Math.cos(a) * width,
      y = r * (0.51 - p * 1.8) + Math.sin(a) * width * 0.18;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + p * 3);
    ctx.globalAlpha = fade * Math.sin(p * Math.PI) * 0.85;
    ctx.fillStyle = n % 4 ? '#c9f4d6' : '#f6dfaa';
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(0, -4, 5, 0);
    ctx.quadraticCurveTo(0, 3, -3, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
