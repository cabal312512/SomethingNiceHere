const TAU = Math.PI * 2;
function star(c, x, y, r, color) {
  c.beginPath();
  for (let n = 0; n < 10; n++) {
    const a = (n * Math.PI) / 5 - Math.PI / 2,
      d = n % 2 ? r * 0.44 : r;
    const xx = x + Math.cos(a) * d,
      yy = y + Math.sin(a) * d;
    if (n) c.lineTo(xx, yy);
    else c.moveTo(xx, yy);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function ellipse(c, x, y, rx, ry, fill, stroke = null) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke();
  }
}

/** All motion is analytical and clipped to the toy; no persistent particle lists. */
export function paintCurio(c, e, time) {
  const toy = e.curio,
    r = toy.radius,
    phase = toy.phase,
    kind = toy.kind,
    variant = toy.variant ?? 0;
  c.save();
  c.translate(e.body.x, e.body.y);
  c.rotate(e.body.angle);
  c.scale(r, r);
  c.lineWidth = 0.025;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (kind === 'snowglobe') {
    if (variant === 1) c.scale(0.93, 1.04);
    if (variant === 2) c.scale(1.04, 0.95);
    const globe = c.createRadialGradient(-0.35, -0.4, 0, 0, -0.08, 1.1);
    globe.addColorStop(0, '#efffff50');
    globe.addColorStop(0.65, '#74cfe82b');
    globe.addColorStop(1, '#418bbd8c');
    ellipse(c, 0, -0.1, 0.94, 0.94, globe, '#ecffffd9');
    c.save();
    c.beginPath();
    c.arc(0, -0.1, 0.9, 0, TAU);
    c.clip();
    ellipse(c, 0, 0.63, 0.88, 0.19, '#e0fcf4');
    ellipse(c, 0, 0.6, 0.51, 0.13, '#8fcddb');
    c.save();
    c.rotate(Math.sin(phase * 0.45) * 0.06);
    if (variant === 0) {
      c.fillStyle = '#7bc6d5';
      c.beginPath();
      c.moveTo(-0.27, 0.51);
      c.lineTo(0, -0.46);
      c.lineTo(0.27, 0.51);
      c.closePath();
      c.fill();
      for (let n = 0; n < 3; n++) {
        c.beginPath();
        c.moveTo(-0.12 - n * 0.05, -0.12 + n * 0.21);
        c.quadraticCurveTo(
          0,
          -0.03 + n * 0.21,
          0.12 + n * 0.05,
          -0.12 + n * 0.21,
        );
        c.strokeStyle = '#efffff';
        c.lineWidth = 0.045;
        c.stroke();
      }
      star(c, 0, -0.48, 0.15, '#ffe880');
    } else if (variant === 1) {
      c.fillStyle = '#f8d9b0';
      c.beginPath();
      c.roundRect(-0.32, -0.02, 0.64, 0.56, 0.035);
      c.fill();
      c.fillStyle = '#da8daf';
      c.beginPath();
      c.moveTo(-0.42, 0.02);
      c.lineTo(0, -0.42);
      c.lineTo(0.42, 0.02);
      c.closePath();
      c.fill();
      c.strokeStyle = '#f8ffff';
      c.lineWidth = 0.055;
      c.beginPath();
      c.moveTo(-0.42, 0.02);
      c.lineTo(0, -0.42);
      c.lineTo(0.42, 0.02);
      c.stroke();
      c.fillStyle = '#9bcbd5';
      c.fillRect(-0.09, 0.2, 0.18, 0.34);
      c.fillStyle = '#fff4bd';
      c.fillRect(-0.25, 0.12, 0.12, 0.13);
      c.fillRect(0.13, 0.12, 0.12, 0.13);
      star(c, 0.43, -0.48, 0.1, '#fff0a8');
    } else {
      for (const [xx, height, color] of [
        [-0.23, 0.83, '#81bfd2'],
        [0.22, 0.63, '#9cd9d8'],
      ]) {
        c.beginPath();
        c.moveTo(xx - 0.35, 0.53);
        c.lineTo(xx, 0.53 - height);
        c.lineTo(xx + 0.35, 0.53);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.beginPath();
        c.moveTo(xx - 0.13, 0.53 - height * 0.65);
        c.lineTo(xx, 0.53 - height);
        c.lineTo(xx + 0.13, 0.53 - height * 0.65);
        c.quadraticCurveTo(
          xx,
          0.45 - height * 0.56,
          xx - 0.13,
          0.53 - height * 0.65,
        );
        c.fillStyle = '#efffff';
        c.fill();
      }
      star(c, 0.29, -0.52, 0.13, '#ffeba1');
    }
    c.restore();
    for (let n = 0; n < 25; n++) {
      const x =
          Math.sin(n * 2.399 + phase * (0.18 + toy.energy * 0.3)) *
          (0.2 + (n % 5) * 0.14),
        y = ((n * 0.618 + time * (0.035 + toy.energy * 0.08)) % 1) * 1.65 - 0.9;
      if (n % 8 === 0) star(c, x, y, 0.046, '#fff6b6');
      else
        ellipse(
          c,
          x,
          y,
          0.017 + (n % 3) * 0.006,
          0.017 + (n % 3) * 0.006,
          '#f0ffffb3',
        );
    }
    c.restore();
    ellipse(c, -0.39, -0.48, 0.13, 0.3, '#ffffff66');
    const base = c.createLinearGradient(0, 0.65, 0, 1.02);
    base.addColorStop(0, ['#b8e9d4', '#f0c5df', '#bddfed'][variant]);
    base.addColorStop(1, ['#51a99f', '#b57da8', '#699cc4'][variant]);
    c.beginPath();
    c.roundRect(-0.72, 0.65, 1.44, 0.35, 0.09);
    c.fillStyle = base;
    c.fill();
    c.strokeStyle = '#e5fff0';
    c.stroke();
    c.beginPath();
    c.moveTo(-0.6, 0.77);
    c.lineTo(0.6, 0.77);
    c.strokeStyle = '#fff1b4';
    c.stroke();
    star(c, 0, 0.86, 0.1, '#fff4c2');
  } else {
    c.scale(
      variant === 1 ? 1.12 : variant === 2 ? 0.86 : 1,
      variant === 2 ? 1.12 : 1,
    );
    const flare = toy.flare ?? 0;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const halo = c.createRadialGradient(
      0,
      -0.1,
      0.1,
      0,
      -0.1,
      2.3 + flare * 1.7,
    );
    halo.addColorStop(0, flare > 0 ? '#f0fffbe8' : '#c9fff5a0');
    halo.addColorStop(0.2, flare > 0 ? '#adfff2b0' : '#a6fff05c');
    halo.addColorStop(0.5, '#c3c8ff28');
    halo.addColorStop(1, '#b6dfff00');
    ellipse(c, 0, -0.1, 2.3 + flare * 1.7, 2.3 + flare * 1.7, halo);
    if (flare > 0.05) {
      c.globalAlpha *= flare;
      c.strokeStyle = '#e5fff7c0';
      c.lineWidth = 0.035;
      for (let n = 0; n < 8; n++) {
        const a = (n * TAU) / 8 + phase * 0.08,
          from = 0.95 + (n % 2) * 0.2,
          to = from + flare * (n % 2 ? 0.45 : 1.05);
        c.beginPath();
        c.moveTo(Math.cos(a) * from, Math.sin(a) * from - 0.1);
        c.lineTo(Math.cos(a) * to, Math.sin(a) * to - 0.1);
        c.stroke();
      }
    }
    c.restore();
    // Silky, tapered tentacles stay visually continuous with the translucent bell.
    const strands = [7, 9, 5][variant],
      bell = ['#a58aef', '#f6aac9', '#79d9cb'][variant];
    for (let n = 0; n < strands; n++) {
      const x = (n - (strands - 1) / 2) * (1.08 / (strands - 1)),
        sway = Math.sin(phase * 1.2 + n * 0.9) * 0.14;
      c.beginPath();
      c.moveTo(x, 0.11);
      c.bezierCurveTo(
        x + sway,
        0.43,
        x - sway * 1.3,
        0.72,
        x + sway * 0.8,
        1.08 + (n % 3) * 0.09,
      );
      c.strokeStyle = n % 2 ? '#a5f4e5bb' : bell + 'c9';
      c.lineWidth = n % 2 ? 0.043 : 0.06;
      c.stroke();
      ellipse(
        c,
        x + sway * 0.8,
        1.08 + (n % 3) * 0.09,
        0.025,
        0.035,
        '#efffffb0',
      );
    }
    const light = c.createRadialGradient(0, -0.13, 0, 0, -0.1, 1.12);
    light.addColorStop(0, '#bbf6eb70');
    light.addColorStop(0.45, '#b6c4ff28');
    light.addColorStop(1, '#a5baff00');
    ellipse(c, 0, -0.1, 1.12, 1.12, light);
    const dome = c.createLinearGradient(0, -0.85, 0, 0.25);
    dome.addColorStop(0, ['#e4d2ffc4', '#ffe1ebd4', '#d5fff3d4'][variant]);
    dome.addColorStop(0.5, bell + 'b0');
    dome.addColorStop(1, '#71d8d9c2');
    c.beginPath();
    c.moveTo(-0.84, 0.08);
    c.bezierCurveTo(-0.8, -1.13, 0.8, -1.13, 0.84, 0.08);
    c.quadraticCurveTo(0.67, 0.28, 0.49, 0.13);
    c.quadraticCurveTo(0.25, 0.35, 0, 0.16);
    c.quadraticCurveTo(-0.25, 0.35, -0.49, 0.13);
    c.quadraticCurveTo(-0.67, 0.28, -0.84, 0.08);
    c.closePath();
    c.fillStyle = dome;
    c.shadowColor = ['#c6adff', '#ffc5df', '#a3ffe5'][variant];
    c.shadowBlur = (6 + flare * 11) / r;
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#e7fff5d9';
    c.stroke();
    for (const direction of [-1, 1]) {
      c.beginPath();
      c.moveTo(direction * 0.14, -0.64);
      c.quadraticCurveTo(direction * 0.5, -0.35, direction * 0.49, 0.08);
      c.strokeStyle = '#f1e6ff52';
      c.lineWidth = 0.018;
      c.stroke();
      ellipse(c, direction * 0.19, -0.15, 0.04, 0.06, '#47608a');
      ellipse(c, direction * 0.33, -0.04, 0.075, 0.035, '#f3b7d85e');
    }
    c.beginPath();
    c.moveTo(-0.06, -0.02);
    c.quadraticCurveTo(0, 0.055, 0.06, -0.02);
    c.strokeStyle = '#47608a';
    c.lineWidth = 0.022;
    c.stroke();
    ellipse(c, -0.28, -0.5, 0.16, 0.07, '#fff8ff6b');
  }
  c.restore();
}
