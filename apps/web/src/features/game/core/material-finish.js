const TAU = Math.PI * 2;
function tint(hex, target, t) {
  const a = parseInt(hex.slice(1), 16),
    b = parseInt(target.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t)).join(',')})`;
}
function stroke(c, path, color, width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  if (path) c.stroke(path);
  else c.stroke();
}

/** Sparse material cues follow the real contour, including stretched soft bodies and cut fragments. */
export function paintMaterialFinish(c, e, info) {
  const { path, w, h } = info,
    left = info.left ?? -w / 2,
    top = info.top ?? -h / 2;
  const x = left + w / 2,
    y = top + h / 2,
    s = Math.min(w, h),
    color = e.color;
  const glass = e.material === 'glass',
    ice = e.material === 'ice',
    jelly = e.material === 'jelly';
  const clay = e.material === 'clay',
    foam = e.material === 'foam',
    wood = e.material === 'wood';
  const rubber = e.material === 'rubber',
    marble = e.material === 'superball';
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const base =
    rubber || clay
      ? c.createRadialGradient(
          x - w * 0.25,
          y - h * 0.3,
          s * 0.02,
          x,
          y,
          Math.max(w, h) * 0.7,
        )
      : c.createLinearGradient(left, top, left + w, top + h);
  if (glass) {
    base.addColorStop(0, color + '28');
    base.addColorStop(0.45, color + '09');
    base.addColorStop(1, color + '38');
  } else if (ice) {
    base.addColorStop(0, '#effcffaa');
    base.addColorStop(0.42, color + 'b8');
    base.addColorStop(1, '#6baadf78');
  } else if (jelly) {
    base.addColorStop(0, tint(color, '#fff8dd', 0.36));
    base.addColorStop(0.52, color + 'c4');
    base.addColorStop(1, tint(color, '#4b7c9c', 0.14));
  } else if (rubber || clay) {
    base.addColorStop(0, tint(color, '#fff4df', rubber ? 0.22 : 0.14));
    base.addColorStop(0.48, color);
    base.addColorStop(1, tint(color, '#211c3b', rubber ? 0.18 : 0.08));
  } else {
    base.addColorStop(
      0,
      tint(color, '#fff5de', foam ? 0.07 : clay ? 0.06 : 0.11),
    );
    base.addColorStop(0.55, color);
    base.addColorStop(
      1,
      tint(
        color,
        wood ? '#75513b' : '#506b79',
        clay ? 0.06 : foam ? 0.04 : rubber ? 0.16 : 0.12,
      ),
    );
  }
  c.fillStyle = base;
  c.fill(path);
  c.save();
  c.clip(path);
  if (glass) {
    // A clear centre and bright double edges, with one restrained reflected window.
    const ref = c.createLinearGradient(left, top, left + w, top + h);
    ref.addColorStop(0, '#ffffff00');
    ref.addColorStop(0.2, '#ffffff00');
    ref.addColorStop(0.23, '#ffffffb0');
    ref.addColorStop(0.28, '#ffffff65');
    ref.addColorStop(0.31, '#ffffff00');
    ref.addColorStop(0.65, '#ffffff00');
    ref.addColorStop(0.68, '#ffffff50');
    ref.addColorStop(0.7, '#ffffff00');
    c.fillStyle = ref;
    c.fill(path);
    stroke(c, path, '#d2f6ff70', Math.max(3, s * 0.065));
    c.save();
    c.translate(s * 0.018, s * 0.018);
    stroke(c, path, '#59a1bc45', 0.7);
    c.restore();
  } else if (ice) {
    const points = Array.from({ length: 6 }, (_, n) => ({
      x: x + Math.cos((n * TAU) / 6) * w * 0.62,
      y: y + Math.sin((n * TAU) / 6) * h * 0.62,
    }));
    for (let n = 0; n < 6; n++) {
      c.beginPath();
      c.moveTo(x - w * 0.06, y - h * 0.09);
      c.lineTo(points[n].x, points[n].y);
      c.lineTo(points[(n + 1) % 6].x, points[(n + 1) % 6].y);
      c.closePath();
      c.fillStyle = n % 3 ? '#efffff22' : '#fffefa64';
      c.fill();
    }
    c.beginPath();
    c.moveTo(x - w * 0.26, top + h * 0.17);
    c.lineTo(x - w * 0.08, y - h * 0.08);
    c.lineTo(x + w * 0.15, y + h * 0.28);
    c.moveTo(x - w * 0.08, y - h * 0.08);
    c.lineTo(x + w * 0.2, top + h * 0.14);
    stroke(c, undefined, '#f5ffff99', Math.max(0.6, s * 0.012));
  } else if (foam) {
    // Open sponge pores: irregular apertures with dark inner walls and a small lit lower lip.
    for (let n = 0; n < 17; n++) {
      const xx = left + w * (0.09 + ((n * 0.618) % 1) * 0.82),
        yy = top + h * (0.08 + ((n * 0.382 + (n % 3) * 0.13) % 1) * 0.84),
        r = s * (0.022 + (n % 4) * 0.009);
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * TAU) / 8,
          rr = r * (0.85 + 0.16 * Math.sin(n * 3.7 + k * 2.3)),
          px = xx + Math.cos(a) * rr,
          py = yy + Math.sin(a) * rr * 0.78;
        if (k) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.closePath();
      c.fillStyle = tint(color, '#765e20', 0.32);
      c.fill();
      c.beginPath();
      c.ellipse(xx, yy + r * 0.24, r * 0.73, r * 0.46, 0, 0, Math.PI);
      stroke(c, undefined, '#fff4c8a0', 0.85);
      c.fillStyle = tint(color, '#815e20', 0.22);
      c.beginPath();
      c.arc(xx - r * 0.1, yy - r * 0.17, r * 0.46, 0, TAU);
      c.fill();
    }
  } else if (wood) {
    const horizontal = w >= h * 0.8;
    c.save();
    c.translate(x, y);
    if (!horizontal) c.rotate(Math.PI / 2);
    const len = horizontal ? w : h,
      breadth = horizontal ? h : w;
    for (let n = 0; n < 4; n++) {
      const yy = (n - 1.5) * breadth * 0.2;
      c.beginPath();
      c.moveTo(-len * 0.55, yy);
      c.bezierCurveTo(
        -len * 0.16,
        yy - breadth * 0.08,
        len * 0.05,
        yy + breadth * 0.1,
        len * 0.55,
        yy - breadth * 0.02,
      );
      stroke(c, undefined, '#79553845', Math.max(0.55, s * 0.012));
    }
    if (s > 20) {
      c.beginPath();
      c.ellipse(
        len * 0.1,
        breadth * 0.05,
        len * 0.09,
        breadth * 0.06,
        0,
        0,
        TAU,
      );
      stroke(c, undefined, '#8e65434d', 0.8);
    }
    c.restore();
  } else if (clay) {
    // A softly kneaded, opaque body: shallow thumb wells have no drawn outlines.
    for (const [dx, dy, rx, ry, angle] of [
      [-0.23, -0.25, 0.22, 0.11, -0.5],
      [0.24, 0.27, 0.13, 0.065, -0.5],
    ]) {
      c.save();
      c.translate(x + w * dx, y + h * dy);
      c.rotate(angle);
      c.scale(w * rx, h * ry);
      const well = c.createRadialGradient(0, -0.25, 0, 0, 0, 1);
      well.addColorStop(0, '#34204419');
      well.addColorStop(0.5, '#3420440d');
      well.addColorStop(1, '#34204400');
      c.fillStyle = well;
      c.fillRect(-1, -1, 2, 2);
      const lip = c.createRadialGradient(0, 0.55, 0, 0, 0.4, 0.85);
      lip.addColorStop(0, '#fff5df13');
      lip.addColorStop(1, '#fff5df00');
      c.fillStyle = lip;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
  } else if (rubber && !e.detail) {
    // Broad moulded panels, rather than the transparent internal ribbons of a marble.
    const panels = ['#22b5be', '#ffcb35', '#f26ba0', '#5969df'],
      tone = panels[parseInt(color.slice(1), 16) % panels.length],
      poleX = x + w * 0.22,
      poleY = top + h * 0.13;
    c.beginPath();
    c.moveTo(poleX, poleY);
    c.bezierCurveTo(
      x - w * 0.16,
      top - h * 0.1,
      left - w * 0.16,
      y - h * 0.05,
      left - w * 0.1,
      y + h * 0.15,
    );
    c.bezierCurveTo(
      x - w * 0.1,
      y + h * 0.13,
      x + w * 0.04,
      y - h * 0.08,
      poleX,
      poleY,
    );
    c.closePath();
    c.fillStyle = tone;
    c.fill();
    stroke(c, undefined, '#263b653d', Math.max(0.7, s * 0.012));
    c.beginPath();
    c.moveTo(poleX, poleY);
    c.bezierCurveTo(
      left + w * 1.1,
      y - h * 0.17,
      left + w * 1.1,
      top + h * 1.1,
      x - w * 0.06,
      top + h * 1.1,
    );
    c.bezierCurveTo(
      x + w * 0.23,
      y + h * 0.2,
      x + w * 0.18,
      y - h * 0.08,
      poleX,
      poleY,
    );
    c.closePath();
    c.fillStyle = '#ffe18b';
    c.fill();
    stroke(c, undefined, '#263b653d', Math.max(0.7, s * 0.012));
    const roundness = c.createRadialGradient(
      x - w * 0.2,
      y - h * 0.24,
      0,
      x,
      y,
      s * 0.58,
    );
    roundness.addColorStop(0, '#fff3db33');
    roundness.addColorStop(0.52, '#fff3db00');
    roundness.addColorStop(1, '#24304c36');
    c.fillStyle = roundness;
    c.fill(path);
    for (let n = 0; n < 8; n++) {
      const a = 0.1 + n * 0.18;
      c.fillStyle = '#261d4924';
      c.beginPath();
      c.arc(
        x + Math.cos(a) * w * 0.37,
        y + Math.sin(a) * h * 0.36,
        Math.max(0.4, s * 0.005),
        0,
        TAU,
      );
      c.fill();
    }
  } else if (marble) {
    const g = c.createRadialGradient(
      x - w * 0.2,
      y - h * 0.22,
      1,
      x,
      y,
      s * 0.6,
    );
    g.addColorStop(0, '#ffffff94');
    g.addColorStop(0.35, color + '24');
    g.addColorStop(1, '#274a8155');
    c.fillStyle = g;
    c.fill(path);
    for (let n = 0; n < 2; n++) {
      c.beginPath();
      c.moveTo(left - w * 0.1, y + h * 0.32 + n * h * 0.12);
      c.bezierCurveTo(
        x + w * 0.5,
        top - h * 0.08,
        x - w * 0.34,
        y + h * 0.35,
        left + w * 1.1,
        top + h * 0.19 + n * h * 0.16,
      );
      stroke(
        c,
        undefined,
        n ? '#f8f0cebf' : '#e6e4ffba',
        s * (n ? 0.045 : 0.105),
      );
    }
  } else if (e.material === 'candy') {
    // Moulded building block: quiet satin surface and one inset face.
    c.save();
    c.translate(x, y);
    c.scale(0.79, 0.79);
    c.translate(-x, -y);
    stroke(c, path, '#fff8e87d', Math.max(1, s * 0.03));
    c.restore();
  }
  if (jelly || marble) {
    c.fillStyle = '#ffffffa0';
    c.beginPath();
    c.ellipse(x - w * 0.22, top + h * 0.22, w * 0.14, h * 0.045, -0.4, 0, TAU);
    c.fill();
    if (jelly)
      for (let n = 0; n < 3; n++) {
        const xx = x + w * (0.22 - n * 0.22),
          yy = y + h * (0.17 + n * 0.075);
        c.beginPath();
        c.arc(xx, yy, s * (0.015 + n * 0.005), 0, TAU);
        stroke(c, undefined, '#fff8ed77', 0.7);
      }
  }
  const edge = c.createLinearGradient(0, top, 0, top + h);
  edge.addColorStop(0, glass ? '#ffffffd9' : '#fff5df77');
  edge.addColorStop(0.5, '#ffffff14');
  edge.addColorStop(1, glass ? '#b5f0f7b0' : '#4965743b');
  stroke(
    c,
    path,
    edge,
    glass ? Math.max(2, s * 0.042) : Math.max(1, s * 0.028),
  );
  c.restore();
  stroke(
    c,
    path,
    glass ? '#edffffd4' : ice ? '#e6fbffdf' : tint(color, '#587b89', 0.2),
    e.gen ? 0.55 : 0.85,
  );
  c.restore();
}
