/** Coordinated garden and fairground finishes, cached with the real piece geometry. */
export function paintPlayroomSurface(c, e, info) {
  const { path, w, h, left, top } = info,
    color = e.color,
    glass = e.material === 'glass',
    wood = e.material === 'wood';
  c.save();
  const fill = c.createLinearGradient(left, top, left + w * 0.6, top + h);
  const role = e.buildDetail?.role,
    window =
      e.villagePart === 'round-window' ||
      role === 'ticket-window' ||
      role === 'train-window';
  fill.addColorStop(0, window ? '#e0f8f3' : glass ? '#f3ffff45' : color);
  fill.addColorStop(0.48, window ? '#a6dce4' : glass ? color + '20' : color);
  fill.addColorStop(1, window ? '#7cbbcf' : glass ? color + '70' : color);
  c.fillStyle = fill;
  c.fill(path);
  c.clip(path);
  const light = c.createLinearGradient(left, top, left + w, top + h);
  light.addColorStop(0, '#fffdf250');
  light.addColorStop(0.46, '#fffffa08');
  light.addColorStop(1, wood ? '#aa87451c' : '#426e7b10');
  c.fillStyle = light;
  c.fill(path);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (glass) {
    c.beginPath();
    c.moveTo(left + w * 0.13, top + h * 0.53);
    c.lineTo(left + w * 0.56, top + h * 0.1);
    c.strokeStyle = '#ffffff91';
    c.lineWidth = Math.max(0.7, Math.min(w, h) * 0.035);
    c.stroke();
    c.strokeStyle = '#eaffff99';
    c.lineWidth = Math.max(1.3, Math.min(w, h) * 0.045);
    c.stroke(path);
  } else if (wood && w > h * 1.5 && h > 5) {
    for (let n = 0; n < 2; n++) {
      const y = top + h * (0.32 + n * 0.37);
      c.beginPath();
      c.moveTo(left + w * 0.1, y);
      c.bezierCurveTo(
        left + w * 0.37,
        y - h * 0.07,
        left + w * 0.66,
        y + h * 0.07,
        left + w * 0.9,
        y,
      );
      c.strokeStyle = '#9a814427';
      c.lineWidth = 0.65;
      c.stroke();
    }
  }
  if (e.villagePart === 'roof') {
    for (let n = 1; n <= 2; n++) {
      const y = top + h * (0.37 + n * 0.21);
      c.beginPath();
      c.moveTo(left, y);
      c.lineTo(left + w, y);
      c.strokeStyle = '#fff8e951';
      c.lineWidth = Math.max(0.65, h * 0.015);
      c.stroke();
    }
  }
  if (e.buildDetail?.role === 'carousel-canopy') {
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(left + w * 0.5, top);
      c.bezierCurveTo(
        left + w * (0.5 + side * 0.1),
        top + h * 0.3,
        left + w * (0.5 + side * 0.23),
        top + h * 0.75,
        left + w * (0.5 + side * 0.26),
        top + h,
      );
      c.lineTo(left + w * (0.5 + side * 0.43), top + h);
      c.bezierCurveTo(
        left + w * (0.5 + side * 0.36),
        top + h * 0.6,
        left + w * (0.5 + side * 0.17),
        top + h * 0.18,
        left + w * 0.5,
        top,
      );
      c.fillStyle = '#80d9cda6';
      c.fill();
    }
  }
  if (e.buildDetail?.role === 'swing-seat') {
    c.fillStyle = '#e1fff4b0';
    c.beginPath();
    c.roundRect(
      left + w * 0.14,
      top + h * 0.13,
      w * 0.72,
      h * 0.4,
      Math.min(w, h) * 0.1,
    );
    c.fill();
    c.beginPath();
    c.moveTo(left + w * 0.11, top + h * 0.55);
    c.lineTo(left + w * 0.14, top + h * 0.77);
    c.quadraticCurveTo(
      left + w * 0.5,
      top + h * 0.88,
      left + w * 0.86,
      top + h * 0.77,
    );
    c.lineTo(left + w * 0.89, top + h * 0.55);
    c.strokeStyle = '#fff7decf';
    c.lineWidth = Math.max(0.85, h * 0.08);
    c.stroke();
  }
  if (role === 'carousel-valance') {
    c.beginPath();
    c.moveTo(left, top + h * 0.32);
    for (let n = 0; n < 10; n++)
      c.quadraticCurveTo(
        left + (w * (n + 0.5)) / 10,
        top + h * 0.85,
        left + (w * (n + 1)) / 10,
        top + h * 0.32,
      );
    c.strokeStyle = '#fffae6d0';
    c.lineWidth = Math.max(0.7, h * 0.085);
    c.stroke();
  }
  if (role === 'rim') {
    const radius = Math.min(2.2, Math.max(0.8, Math.min(w, h) * 0.11));
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fillStyle = '#ffedb0';
    c.fill();
  }
  if (role === 'train-wheel') {
    c.beginPath();
    c.arc(0, 0, Math.min(w, h) * 0.19, 0, Math.PI * 2);
    c.fillStyle = '#fff1c8';
    c.fill();
    c.beginPath();
    c.arc(0, 0, Math.min(w, h) * 0.36, 0, Math.PI * 2);
    c.strokeStyle = '#e4fbef87';
    c.lineWidth = Math.max(0.6, w * 0.025);
    c.stroke();
  }
  if (role === 'ticket-window' || role === 'train-window') {
    c.beginPath();
    c.roundRect(
      left + w * 0.07,
      top + h * 0.08,
      w * 0.86,
      h * 0.84,
      Math.min(w, h) * 0.08,
    );
    c.strokeStyle = '#ffffe5';
    c.lineWidth = Math.max(0.9, w * 0.04);
    c.stroke();
    c.beginPath();
    c.moveTo(0, top + h * 0.1);
    c.lineTo(0, top + h * 0.9);
    c.strokeStyle = '#f5fff1ac';
    c.lineWidth = Math.max(0.6, w * 0.025);
    c.stroke();
  }
  if (role === 'booth') {
    c.beginPath();
    c.roundRect(
      -w * 0.13,
      top + h * 0.79,
      w * 0.26,
      h * 0.13,
      Math.min(w, h) * 0.025,
    );
    c.fillStyle = '#fffaf1';
    c.fill();
    c.strokeStyle = '#d6b77c';
    c.lineWidth = 0.65;
    c.stroke();
    c.beginPath();
    c.moveTo(0, top + h * 0.81);
    c.lineTo(0, top + h * 0.9);
    c.strokeStyle = '#d6b77c';
    c.setLineDash([1, 1]);
    c.stroke();
    c.setLineDash([]);
  }
  if (e.villagePart === 'leaf') {
    c.beginPath();
    c.moveTo(left + w * 0.15, 0);
    c.lineTo(left + w * 0.85, 0);
    c.strokeStyle = '#f5ffe270';
    c.lineWidth = 0.6;
    c.stroke();
  }
  c.restore();
  c.save();
  c.strokeStyle = glass ? '#f0ffffd6' : '#fff7e8b0';
  c.lineWidth = glass ? 1.15 : 0.85;
  c.stroke(path);
  c.restore();
}
