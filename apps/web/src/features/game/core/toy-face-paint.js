/** A small shared face vocabulary: individual resting faces, motion surprise, squeeze and pain. */
export function paintToyFace(c, x, y, r, state) {
  const { seed, speed, time, strain, hurt, blink } = state;
  const variant = Math.floor(seed * 997) % 4;
  const reaction = Math.floor(time * 1.6 + seed * 19) % 6;
  const laughing = hurt && (reaction === 2 || reaction === 5);
  const pain = hurt && reaction === 0;
  const puzzled = hurt && reaction === 4;
  const startled =
      (speed > 300 && !strain && !hurt) || (hurt && reaction === 1),
    squeezed = strain > 0.42 && (!hurt || reaction === 3);
  const squint = blink || squeezed || pain;
  const gaze = Math.sin(time * 0.7 + seed * 13) * r * 0.06;
  const eye = r * (variant === 1 ? 0.19 : 0.22),
    spacing = r * (variant === 2 ? 0.72 : 0.64);
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#315e6b';
  c.fillStyle = '#315e6b';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1, r * 0.11);
  for (const sign of [-1, 1]) {
    const xx = sign * spacing + gaze,
      yy = sign * (variant === 3 ? r * 0.06 : 0);
    c.beginPath();
    if (laughing) {
      c.ellipse(xx, yy + eye * 0.25, eye, eye * 0.9, 0, Math.PI, Math.PI * 2);
      c.stroke();
    } else if (squint) {
      c.moveTo(xx + sign * eye, yy - eye * 0.4);
      c.lineTo(xx - sign * eye * 0.45, yy);
      c.lineTo(xx + sign * eye, yy + eye * 0.55);
      c.stroke();
    } else if (variant === 2 && !startled) {
      c.ellipse(xx, yy + eye * 0.2, eye, eye * 0.8, 0, Math.PI, Math.PI * 2);
      c.stroke();
    } else {
      c.ellipse(
        xx,
        yy,
        eye,
        startled
          ? eye * 1.55
          : puzzled
            ? eye * (sign < 0 ? 0.8 : 1.5)
            : eye * (variant === 1 ? 1.35 : 1.05),
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
      c.fillStyle = '#f5ffff';
      c.beginPath();
      c.arc(
        xx - eye * 0.28,
        yy - eye * 0.36,
        Math.max(0.6, eye * 0.28),
        0,
        Math.PI * 2,
      );
      c.fill();
      c.fillStyle = '#315e6b';
    }
    if (pain || startled || puzzled) {
      c.beginPath();
      c.moveTo(xx - eye, yy - eye * 2);
      c.lineTo(xx + eye, yy - eye * (sign > 0 ? 2.4 : 1.8));
      c.stroke();
    }
  }
  c.beginPath();
  if (startled) {
    c.ellipse(0, r * 0.57, r * 0.2, r * 0.28, 0, 0, Math.PI * 2);
    c.stroke();
  } else if (laughing) {
    c.moveTo(-r * 0.3, r * 0.42);
    c.quadraticCurveTo(0, r * 1.03, r * 0.3, r * 0.42);
    c.fillStyle = '#567180';
    c.fill();
  } else if (pain) {
    c.moveTo(-r * 0.26, r * 0.65);
    c.quadraticCurveTo(0, r * 0.38, r * 0.26, r * 0.65);
    c.stroke();
  } else if (puzzled) {
    c.moveTo(-r * 0.18, r * 0.59);
    c.quadraticCurveTo(0, r * 0.46, r * 0.22, r * 0.55);
    c.stroke();
  } else if (squeezed) {
    c.moveTo(-r * 0.18, r * 0.56);
    c.lineTo(r * 0.18, r * 0.56);
    c.stroke();
  } else if (variant === 0) {
    c.moveTo(-r * 0.25, r * 0.42);
    c.quadraticCurveTo(0, r * 0.82, r * 0.25, r * 0.42);
    c.stroke();
  } else if (variant === 1) {
    c.moveTo(-r * 0.15, r * 0.52);
    c.quadraticCurveTo(r * 0.08, r * 0.66, r * 0.28, r * 0.45);
    c.stroke();
  } else if (variant === 2) {
    c.moveTo(-r * 0.27, r * 0.42);
    c.quadraticCurveTo(0, r * 0.89, r * 0.27, r * 0.42);
    c.fillStyle = '#5a7680';
    c.fill();
  } else {
    c.moveTo(-r * 0.25, r * 0.45);
    c.quadraticCurveTo(-r * 0.08, r * 0.67, 0, r * 0.5);
    c.quadraticCurveTo(r * 0.1, r * 0.69, r * 0.27, r * 0.43);
    c.stroke();
  }
  c.fillStyle = hurt ? '#ee9c8c55' : '#eaaaaf40';
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.ellipse(
      sign * r * 0.98,
      r * 0.37,
      r * 0.23,
      r * 0.12,
      -sign * 0.15,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.restore();
}
