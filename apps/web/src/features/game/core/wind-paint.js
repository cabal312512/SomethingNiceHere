const TAU = Math.PI * 2;
/** A translucent rising funnel: separated depth ribbons, wind-sheared filaments and airborne leaves. */
export function paintWorkshopWind(c, winds) {
  if (!winds.length) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // A lightly braided wake records the gesture without covering the scene in solid coils.
  for (let n = 0; n < winds.length - 1; n += 2) {
    const p = winds[n],
      q = winds[n + 1];
    c.globalAlpha = (p.life / p.max) ** 2 * 0.2;
    c.strokeStyle = '#d2fff0';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(p.x - p.radius * 0.2, p.y);
    c.quadraticCurveTo(
      (p.x + q.x) / 2,
      (p.y + q.y) / 2 - p.radius * 0.17,
      q.x,
      q.y,
    );
    c.stroke();
  }
  const w = winds.at(-1),
    age = 1 - w.life / w.max,
    fade = (1 - age) ** 1.5,
    r = w.radius,
    phase = w.phase + age * 2.8;
  c.translate(w.x, w.y);
  const mist = c.createLinearGradient(0, -r * 1.2, 0, r * 0.5);
  mist.addColorStop(0, '#c1fff000');
  mist.addColorStop(0.25, '#bdece81a');
  mist.addColorStop(0.75, '#e9fff028');
  mist.addColorStop(1, '#ddfff000');
  c.globalAlpha = fade;
  c.fillStyle = mist;
  c.beginPath();
  c.moveTo(-r * 0.7, -r * 1.07);
  c.bezierCurveTo(-r * 0.3, -r * 0.4, -r * 0.1, r * 0.18, -r * 0.07, r * 0.4);
  c.quadraticCurveTo(r * 0.06, r * 0.51, r * 0.17, r * 0.3);
  c.bezierCurveTo(r * 0.22, -r * 0.25, r * 0.62, -r * 0.7, r * 0.84, -r * 1.1);
  c.quadraticCurveTo(0, -r * 1.25, -r * 0.7, -r * 1.07);
  c.fill();
  for (let depth = 0; depth < 2; depth++)
    for (let n = 0; n < 9; n++) {
      const p = (n + 0.5) / 9,
        yy = r * (0.39 - p * 1.48),
        rx = r * (0.09 + p ** 1.5 * 0.71),
        ry = rx * (0.14 + p * 0.07),
        xx = Math.sin(phase * 1.5 - p * 4) * r * 0.055 + p * p * r * 0.12;
      const turn = phase * 2.1 - n * 0.52,
        start = depth ? turn : turn + Math.PI,
        span = Math.PI * (depth ? 0.84 : 0.9);
      const tint = depth ? '#ebfff5' : '#8ddcdb';
      c.beginPath();
      c.ellipse(xx, yy, rx, ry, -0.08, start, start + span);
      c.globalAlpha = fade * (depth ? 0.12 : 0.065);
      c.strokeStyle = tint;
      c.lineWidth = 5 + p * 3;
      c.stroke();
      c.globalAlpha = fade * (depth ? 0.76 : 0.3);
      c.lineWidth = depth ? 1 + p * 0.7 : 0.8;
      c.stroke();
      // A thinner offset thread gives each band a drawn edge without a thick neon rim.
      if (depth) {
        c.beginPath();
        c.ellipse(
          xx,
          yy - r * 0.025,
          rx * 0.96,
          ry,
          -0.08,
          start + 0.25,
          start + span * 0.8,
        );
        c.globalAlpha = fade * 0.28;
        c.lineWidth = 0.55;
        c.strokeStyle = '#c8fff2';
        c.stroke();
      }
    }
  // Long filaments curl upward through the open interior, avoiding stacked identical rings.
  for (let n = 0; n < 4; n++) {
    c.beginPath();
    for (let k = 0; k <= 22; k++) {
      const p = k / 22,
        a = phase * 1.8 + (n * TAU) / 4 + p * 4.5,
        x = Math.sin(a) * r * (0.06 + p * 0.67) + p * p * r * 0.12,
        y = r * (0.4 - p * 1.6) + Math.cos(a) * r * 0.035;
      if (k) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.globalAlpha = fade * 0.18;
    c.strokeStyle = '#c2f7ed';
    c.lineWidth = 0.75;
    c.stroke();
  }
  for (let n = 0; n < 30; n++) {
    const p = (phase * 0.23 + n * 0.618) % 1,
      a = phase * 2.1 + n * 2.399 + p * TAU,
      width = r * (0.12 + p ** 1.5 * 0.82),
      x = Math.cos(a) * width + p * p * r * 0.12,
      y = r * (0.5 - p * 1.85) + Math.sin(a) * width * 0.16;
    c.save();
    c.translate(x, y);
    c.rotate(a + p * 3);
    c.globalAlpha = fade * Math.sin(p * Math.PI) * (n % 3 ? 0.65 : 0.85);
    if (n % 3) {
      c.strokeStyle = n % 2 ? '#e4fff3' : '#c0efe7';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-r * 0.035, 0);
      c.quadraticCurveTo(0, -1, r * 0.07, 0);
      c.stroke();
    } else {
      c.fillStyle = n % 2 ? '#bad5a4' : '#ecd4a0';
      c.beginPath();
      c.moveTo(-2.8, 0);
      c.quadraticCurveTo(0, -3.4, 4, 0);
      c.quadraticCurveTo(0, 2.2, -2.8, 0);
      c.fill();
      c.strokeStyle = '#f8ffe3';
      c.lineWidth = 0.45;
      c.beginPath();
      c.moveTo(-1, 0);
      c.lineTo(2, 0);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
