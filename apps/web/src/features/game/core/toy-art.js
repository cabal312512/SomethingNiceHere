import { math } from './config.js';
import { fragmentHidesCracks } from './detail-visibility.js';
const { clamp } = math;
const TAU = Math.PI * 2;

export function cracks(renderer, c, e, w, h) {
  if (fragmentHidesCracks(e, w, h, c, renderer.game.dpr)) return;
  const damage = clamp(1 - e.hp / e.maxHp, 0, 1);
  if (damage < 0.06 || ['rubber', 'superball'].includes(e.material)) return;
  const brittle = e.material === 'glass' || e.material === 'ice';
  const sites = e.crackSites?.length
    ? e.crackSites
    : [{ x: w * 0.34, y: -h * 0.24, seed: e.seed * 800 + 17 }];
  for (let k = 0; k < Math.min(sites.length, 5); k++) {
    const hit = sites[k];
    let state = Math.floor(hit.seed * 1009) + 1;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      return (state >>> 0) / 4294967296;
    };
    const x = clamp(hit.x, -w * 0.43, w * 0.43),
      y = clamp(hit.y, -h * 0.43, h * 0.43),
      count = brittle ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const angle = random() * TAU,
        extent =
          Math.min(w, h) * (0.2 + damage * 0.48) * (0.65 + random() * 0.6),
        points = [{ x, y }];
      for (let n = 1; n <= 7; n++) {
        const along = n / 7,
          bend = (random() - 0.5) * extent * 0.17,
          px = x + Math.cos(angle) * extent * along - Math.sin(angle) * bend,
          py = y + Math.sin(angle) * extent * along + Math.cos(angle) * bend;
        points.push({ x: px, y: py });
      }
      const visible = Math.max(
        2,
        Math.ceil(points.length * clamp(damage * 1.6, 0.2, 1)),
      );
      const forkAngle = angle + (j % 2 ? 1 : -1) * (0.65 + random() * 0.3);
      const strokes = [
        {
          dx: 0.7,
          dy: 0.8,
          color: '#ffffffad',
          width: brittle ? 1.5 : 1.8,
        },
        {
          dx: 0,
          dy: 0,
          color: brittle
            ? '#468aa67c'
            : e.material === 'wood'
              ? '#85655b66'
              : '#86738862',
          width: brittle ? 0.72 : 1.05,
        },
      ];
      for (const pass of strokes) {
        c.strokeStyle = pass.color;
        c.lineWidth = pass.width;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(points[0].x + pass.dx, points[0].y + pass.dy);
        for (let n = 1; n < visible; n++)
          c.lineTo(points[n].x + pass.dx, points[n].y + pass.dy);
        if (visible > 4) {
          const at = points[3],
            branch = forkAngle;
          c.moveTo(at.x + pass.dx, at.y + pass.dy);
          c.lineTo(
            at.x + Math.cos(branch) * extent * 0.18 + pass.dx,
            at.y + Math.sin(branch) * extent * 0.18 + pass.dy,
          );
          c.lineTo(
            at.x + Math.cos(branch + 0.2) * extent * 0.31 + pass.dx,
            at.y + Math.sin(branch + 0.2) * extent * 0.31 + pass.dy,
          );
        }
        c.stroke();
      }
    }
  }
}

export function drawPress(renderer, c, p) {
  for (let i = 0; i < 2; i++) {
    const x = i ? p.right : p.left,
      y = renderer.game.world.ceiling,
      h = renderer.game.H - 15 - y,
      w = p.width,
      active = p.active[i],
      outer = i ? x + w / 2 : x - w / 2,
      inner = i ? x - w / 2 : x + w / 2;
    c.save();
    const gradient = c.createLinearGradient(outer, 0, inner, 0);
    gradient.addColorStop(0, '#8AB6CA');
    gradient.addColorStop(0.25, '#C5E6F1');
    gradient.addColorStop(0.65, '#F1FCFF');
    gradient.addColorStop(1, active ? '#85D8DE' : '#AED8E7');
    c.fillStyle = gradient;
    c.strokeStyle = '#8BB8CC';
    c.lineWidth = 0.9;
    c.beginPath();
    c.roundRect(x - w / 2, y, w, h, 2);
    c.fill();
    c.stroke();
    c.fillStyle = active ? '#58BDC9' : '#8BC5D5';
    c.fillRect(inner - (i ? 0 : 1.2), y + 1, 1.2, h - 2);
    c.strokeStyle = '#FFFFFFC9';
    c.beginPath();
    c.moveTo(outer + (i ? -2.5 : 2.5), y + 10);
    c.lineTo(outer + (i ? -2.5 : 2.5), y + h - 10);
    c.stroke();
    for (const yy of [y + 9, y + h - 9]) {
      c.fillStyle = '#82ABBF';
      c.beginPath();
      c.arc(x, yy, 1.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#E6F7FF';
      c.beginPath();
      c.moveTo(x - 1, yy);
      c.lineTo(x + 1, yy);
      c.stroke();
    }
    c.fillStyle = active ? '#8CDADD' : '#C2E3EF';
    c.strokeStyle = '#86B4C7';
    c.beginPath();
    c.roundRect(x - w * 0.38, p.y - 29, w * 0.76, 58, 4);
    c.fill();
    c.stroke();
    c.strokeStyle = active ? '#479BAD' : '#7BAABD';
    c.lineWidth = 1.2;
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      c.moveTo(x - w * 0.18, p.y + k * 6);
      c.lineTo(x + w * 0.18, p.y + k * 6);
      c.stroke();
    }
    c.restore();
  }
}

export function planetFace(renderer, c, e) {
  const r = e.body.circle,
    p = e.planet,
    s = r * 0.3,
    m = e.abduction ? 'surprise' : p.mood || 'calm',
    y = r * 0.12,
    t = renderer.game.time;
  const ink = '#475574',
    blink =
      (t + e.seed * 11) % 4.8 < 0.1 &&
      !['panic', 'surprise', 'dizzy'].includes(m),
    lookX = (p.lookX || 0) * s * 0.07,
    lookY = (p.lookY || 0) * s * 0.05;
  c.save();
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = Math.max(1.3, r * 0.033);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const sign of [-1, 1]) {
    const x = sign * s * 0.66;
    c.beginPath();
    if (m === 'dizzy') {
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * TAU * 1.45,
          d = (s * 0.22 * i) / 30,
          px = x + Math.cos(a) * d,
          py = y + Math.sin(a) * d;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
    } else if (
      ['happy', 'delight', 'hurt', 'sleepy'].includes(m) ||
      blink ||
      (m === 'wink' && sign < 0)
    ) {
      c.moveTo(x - s * 0.22, y);
      c.quadraticCurveTo(
        x,
        y + s * (m === 'hurt' ? 0.2 : m === 'sleepy' ? 0.05 : -0.25),
        x + s * 0.22,
        y,
      );
      c.stroke();
    } else {
      const worried = m === 'panic',
        wide = m === 'surprise' || worried;
      c.ellipse(
        x + lookX,
        y + lookY,
        s * (wide ? 0.18 : 0.14),
        s * (wide ? 0.25 : 0.19),
        0,
        0,
        TAU,
      );
      c.fill();
      c.fillStyle = '#FFFFFFE0';
      c.beginPath();
      c.arc(x + lookX - s * 0.035, y + lookY - s * 0.07, s * 0.048, 0, TAU);
      c.fill();
      c.fillStyle = ink;
    }
    if (['angry', 'hurt', 'panic', 'curious', 'smug'].includes(m)) {
      const lift =
          m === 'panic' ? -0.26 : m === 'curious' && sign > 0 ? -0.42 : -0.3,
        slope =
          m === 'angry'
            ? sign * 0.16
            : m === 'panic'
              ? -sign * 0.13
              : sign * 0.04;
      c.beginPath();
      c.moveTo(x - s * 0.26, y + s * (lift - slope));
      c.quadraticCurveTo(
        x,
        y + s * (lift - 0.06),
        x + s * 0.26,
        y + s * (lift + slope),
      );
      c.stroke();
    }
  }
  const my = y + s * 0.57;
  c.beginPath();
  if (['surprise', 'panic', 'dizzy'].includes(m)) {
    c.ellipse(0, my, s * 0.17, s * (m === 'panic' ? 0.2 : 0.24), 0, 0, TAU);
    c.fill();
    if (m === 'panic') {
      c.fillStyle = '#EF9DAE';
      c.beginPath();
      c.ellipse(0, my + s * 0.09, s * 0.11, s * 0.055, 0, 0, TAU);
      c.fill();
    }
  } else if (m === 'delight' || m === 'happy') {
    c.moveTo(-s * 0.3, my - s * 0.1);
    c.quadraticCurveTo(0, my + s * 0.44, s * 0.3, my - s * 0.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#F3B5C6';
    c.beginPath();
    c.ellipse(0, my + s * 0.11, s * 0.14, s * 0.06, 0, 0, TAU);
    c.fill();
  } else if (m === 'angry' || m === 'hurt') {
    c.moveTo(-s * 0.27, my + s * 0.07);
    c.quadraticCurveTo(0, my - s * 0.19, s * 0.27, my + s * 0.07);
    c.stroke();
  } else if (m === 'sleepy') {
    c.ellipse(0, my, s * 0.1, s * 0.13, 0, 0, TAU);
    c.stroke();
  } else {
    c.moveTo(-s * 0.28, my - s * 0.1);
    c.quadraticCurveTo(
      0,
      my + s * 0.17,
      s * 0.28,
      my - s * (m === 'smug' ? 0.19 : 0.1),
    );
    c.stroke();
  }
  c.fillStyle = '#ED9EAE6C';
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.ellipse(sign * s * 1.01, y + s * 0.29, s * 0.26, s * 0.12, 0, 0, TAU);
    c.fill();
  }
  if (m === 'panic' || m === 'hurt') {
    c.fillStyle = '#9BD9EC';
    c.beginPath();
    c.moveTo(s * 1.06, y - s * 0.26);
    c.bezierCurveTo(
      s * 1.24,
      y - s * 0.04,
      s * 1.29,
      y + s * 0.26,
      s * 1.06,
      y + s * 0.26,
    );
    c.bezierCurveTo(
      s * 0.89,
      y + s * 0.26,
      s * 0.9,
      y - s * 0.03,
      s * 1.06,
      y - s * 0.26,
    );
    c.fill();
    c.fillStyle = '#FFFFFFAA';
    c.beginPath();
    c.ellipse(s * 1.08, y + s * 0.1, s * 0.04, s * 0.07, -0.2, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function cryFace(renderer, c, x, y, r) {
  c.save();
  c.strokeStyle = '#556487';
  c.fillStyle = '#556487';
  c.lineWidth = Math.max(1.2, r * 0.12);
  c.lineCap = 'round';
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + sign * r * 0.65 - r * 0.2, y - r * 0.1);
    c.quadraticCurveTo(
      x + sign * r * 0.65,
      y + r * 0.07,
      x + sign * r * 0.65 + r * 0.2,
      y - r * 0.1,
    );
    c.stroke();
    c.beginPath();
    c.moveTo(x + sign * r * 0.65 - r * 0.25, y - r * 0.48);
    c.lineTo(x + sign * r * 0.65 + r * 0.22, y - r * 0.32);
    c.stroke();
    c.fillStyle = '#8ECFEED9';
    c.beginPath();
    c.ellipse(
      x + sign * r * 0.79,
      y + r * 0.4,
      r * 0.13,
      r * 0.38,
      sign * 0.12,
      0,
      TAU,
    );
    c.fill();
  }
  c.beginPath();
  c.moveTo(x - r * 0.3, y + r * 0.65);
  c.quadraticCurveTo(x, y + r * 0.3, x + r * 0.3, y + r * 0.65);
  c.stroke();
  c.restore();
}

export function ringPlanet(renderer, c, e, time) {
  const b = e.body,
    p = e.planet,
    r = b.circle;
  c.save();
  c.translate(b.x, b.y);
  const ring = (front) => {
    if (!p.ring) return;
    c.save();
    c.rotate(p.ringAngle + b.angle * 0.08);
    c.strokeStyle = p.ringColor;
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.ellipse(
      0,
      0,
      r * 1.58,
      r * 0.42,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : TAU,
    );
    c.stroke();
    c.strokeStyle = '#FFFFFFAF';
    c.lineWidth = r * 0.035;
    c.beginPath();
    c.ellipse(
      0,
      -r * 0.015,
      r * 1.62,
      r * 0.42,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : TAU,
    );
    c.stroke();
    c.strokeStyle = '#A6A0B942';
    c.lineWidth = r * 0.025;
    c.beginPath();
    c.ellipse(
      0,
      r * 0.016,
      r * 1.51,
      r * 0.42,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : TAU,
    );
    c.stroke();
    c.restore();
  };
  ring(false);
  c.save();
  c.rotate(b.angle);
  c.shadowColor = e.color + '55';
  c.shadowBlur = 10;
  c.drawImage(p.texture, -r, -r, r * 2, r * 2);
  c.shadowBlur = 0;
  c.strokeStyle = '#F3FBFFC0';
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.stroke();
  c.beginPath();
  c.arc(0, 0, r - 1, 0, TAU);
  c.clip();
  renderer.cracks(c, e, r * 2, r * 2);
  if (e.flash > 0) {
    c.fillStyle = '#FFFFFF';
    c.globalAlpha = e.flash * 0.5;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }
  c.restore();
  renderer.planetFace(c, e);
  ring(true);
  if (e.hp < e.maxHp * 0.35) {
    c.strokeStyle = '#FFD9AE';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, r + 3, -1.2 + time * 2, -0.5 + time * 2);
    c.stroke();
  }
  c.restore();
}

export function flyingSaucer(renderer, c, e, time) {
  const b = e.body,
    u = e.ufo,
    r = u.radius,
    hit = renderer.game.time < u.hitUntil,
    heated = u.heat || 0;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  const dome = c.createLinearGradient(0, -r * 0.64, 0, 0);
  dome.addColorStop(0, '#F2FFFF');
  dome.addColorStop(0.5, '#B8E8E8');
  dome.addColorStop(1, '#85C6D9');
  c.fillStyle = dome;
  c.strokeStyle = '#8EB8CB';
  c.lineWidth = 1.2;
  c.beginPath();
  c.ellipse(0, -r * 0.13, r * 0.52, r * 0.52, 0, Math.PI, TAU);
  c.lineTo(r * 0.52, 0);
  c.lineTo(-r * 0.52, 0);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = '#FFFFFFBB';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(
    -r * 0.12,
    -r * 0.23,
    r * 0.29,
    r * 0.3,
    0,
    Math.PI,
    Math.PI * 1.55,
  );
  c.stroke();
  const metal = c.createLinearGradient(0, -r * 0.16, 0, r * 0.42);
  metal.addColorStop(0, '#F4EEFF');
  metal.addColorStop(0.4, heated > 0.7 ? '#E9B3CE' : u.pal[0]);
  metal.addColorStop(1, heated > 1.3 ? '#B782A8' : '#8D86B8');
  c.fillStyle = metal;
  c.strokeStyle = '#9F94C5';
  c.lineWidth = 1;
  c.beginPath();
  c.ellipse(0, r * 0.08, r, r * 0.3, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = '#EFEAFE';
  c.beginPath();
  c.ellipse(0, -r * 0.02, r, r * 0.15, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#CDC1E4';
  c.stroke();
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * r * 0.35,
      y = r * (0.15 + Math.cos((i - 2) * 0.5) * 0.1),
      on = Math.sin(time * 7 + i * 1.5) > 0;
    c.fillStyle = on ? '#A1F2DD' : '#C5DAD8';
    c.beginPath();
    c.ellipse(x, y, r * 0.07, r * 0.043, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#91BFC1';
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.strokeStyle = '#8E9CBF';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(0, -r * 0.65);
  c.lineTo(0, -r * 0.77);
  c.stroke();
  c.fillStyle = hit ? '#F1B0BE' : '#B2EAD9';
  c.beginPath();
  c.arc(0, -r * 0.8, r * 0.055, 0, TAU);
  c.fill();
  if (heated > 0.3) {
    c.strokeStyle = '#F291BACC';
    c.lineWidth = 1 + heated;
    c.beginPath();
    c.ellipse(0, r * 0.1, r * 0.82, r * 0.18, 0, 0, TAU);
    c.stroke();
    c.fillStyle = '#FFFFFFB0';
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2;
      c.beginPath();
      c.arc(
        Math.cos(a) * r * 0.77,
        r * 0.15 + Math.sin(a) * r * 0.1,
        1 + heated * 0.7,
        0,
        TAU,
      );
      c.fill();
    }
  }
  if (hit) {
    c.strokeStyle = '#D989A8';
    c.beginPath();
    c.moveTo(-r * 0.21, -r * 0.3);
    c.lineTo(-r * 0.09, -r * 0.25);
    c.moveTo(r * 0.09, -r * 0.25);
    c.lineTo(r * 0.21, -r * 0.3);
    c.stroke();
  }
  renderer.face(
    c,
    0,
    -r * 0.22,
    r * 0.17,
    hit ? 0.8 : 0,
    Math.sin(time + u.blink) > 0.998,
  );
  if (e.flash > 0) {
    c.globalAlpha = e.flash * 0.5;
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.ellipse(0, r * 0.08, r, r * 0.3, 0, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function eggBackdrop(renderer, c, time) {
  const g = renderer.game;
  for (const e of g.entities.values()) {
    if (e.sceneMotor && e.body.group === e.sceneMotor.group) {
      const b = e.body,
        m = e.sceneMotor;
      c.save();
      c.translate(b.x, b.y);
      c.strokeStyle = '#B9CDD9';
      c.lineWidth = 5 * m.unit;
      c.beginPath();
      c.arc(0, 0, m.radius, 0, TAU);
      c.stroke();
      c.strokeStyle = '#F8FCFF';
      c.lineWidth = 1.7 * m.unit;
      c.beginPath();
      c.arc(0, 0, m.radius - 2 * m.unit, 0, TAU);
      c.stroke();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU + b.angle;
        c.fillStyle = i % 3 ? '#EFD8AA' : '#F3BCD1';
        c.beginPath();
        c.arc(
          Math.cos(a) * m.radius,
          Math.sin(a) * m.radius,
          2.5 * m.unit,
          0,
          TAU,
        );
        c.fill();
      }
      c.restore();
    }
    if (e.rain && !e.abduction) {
      const p = g.position(e);
      if (g.averageVelocity(e).y > 300) {
        c.strokeStyle = e.color + '5A';
        c.lineWidth = 1.4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(p.x, p.y - 9);
        c.lineTo(p.x, p.y - 29);
        c.stroke();
      }
    }
    if (!e.ufo) continue;
    const b = e.body,
      u = e.ufo,
      r = u.radius,
      len =
        u.beamLength ?? Math.max(0, Math.min(310, g.H - 17 - (b.y + r * 0.28))),
      start = b.y + r * 0.28,
      width = r * 0.34 + len * 0.18;
    c.save();
    const beam = c.createLinearGradient(0, start, 0, start + len);
    beam.addColorStop(0, '#88DCC97A');
    beam.addColorStop(0.35, '#ADF0DD40');
    beam.addColorStop(1, '#BBEBEA00');
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(b.x - r * 0.32, start);
    c.lineTo(b.x - width, start + len);
    c.quadraticCurveTo(b.x, start + len + 10, b.x + width, start + len);
    c.lineTo(b.x + r * 0.32, start);
    c.closePath();
    c.fill();
    c.strokeStyle = '#96D7CE50';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(b.x - r * 0.32, start);
    c.lineTo(b.x - width, start + len);
    c.moveTo(b.x + r * 0.32, start);
    c.lineTo(b.x + width, start + len);
    c.stroke();
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.65 + i * 0.2) % 1,
        y = start + (1 - t) * len,
        w = r * 0.34 + (1 - t) * len * 0.18;
      c.globalAlpha = Math.sin(t * Math.PI) * 0.36;
      c.strokeStyle = '#86CFC6';
      c.beginPath();
      c.ellipse(b.x, y, w, 3 + w * 0.055, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }
}

export function eggForeground(renderer, c, time) {
  const g = renderer.game;
  for (const blast of g.planetBlasts || []) {
    const t = g.time - blast.born,
      k = clamp(t / 1.2, 0, 1),
      r = blast.r + Math.sqrt(k) * 330;
    c.save();
    c.globalAlpha = (1 - k) * 0.7;
    const glow = c.createRadialGradient(
      blast.x,
      blast.y,
      0,
      blast.x,
      blast.y,
      r,
    );
    glow.addColorStop(0, '#FFFFFA00');
    glow.addColorStop(0.65, '#FFF2D520');
    glow.addColorStop(0.88, blast.color + '55');
    glow.addColorStop(1, '#FFFFFF00');
    c.fillStyle = glow;
    c.fillRect(blast.x - r, blast.y - r, r * 2, r * 2);
    if (t < 0.14 && !g.fx.reduced) {
      c.globalAlpha = (1 - t / 0.14) * 0.7;
      c.fillStyle = '#FBFFFF';
      c.fillRect(0, 0, g.W, g.H);
    }
    c.globalAlpha = (1 - k) * 0.8;
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(blast.x, blast.y, r * 0.88, 0, TAU);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + time * 0.15,
        d = r * 0.8;
      c.strokeStyle = i % 2 ? '#F9E6BA' : blast.color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(
        blast.x + Math.cos(a) * d * 0.82,
        blast.y + Math.sin(a) * d * 0.82,
      );
      c.lineTo(blast.x + Math.cos(a) * d, blast.y + Math.sin(a) * d);
      c.stroke();
    }
    c.restore();
  }
}

export function paintToyDetail(renderer, c, e) {
  if (e.planet || e.ufo) return;
  if (e.buildDetail) {
    renderer.buildingDetail(c, e);
    return;
  }

  if (!e.eggPart) return;
  const b = e.body,
    p = e.eggPart;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  c.beginPath();
  const pts = b.local;
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.closePath();
  c.clip();
  const metrics = b.visualMetrics(),
    w = metrics.w,
    h = metrics.h;
  if (p.part === 'cap') {
    c.fillStyle = '#FFF9F0C0';
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        cx = Math.cos(a) * w * 0.28,
        cy = -h * 0.04 + Math.sin(a) * h * 0.25;
      c.beginPath();
      c.ellipse(cx, cy, w * (0.035 + (i % 2) * 0.012), h * 0.1, -0.2, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#FFFFFF7A';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(-w * 0.13, -h * 0.2, w * 0.2, h * 0.14, -0.3, Math.PI, TAU);
    c.stroke();
  }
  if (p.part === 'gills') {
    c.strokeStyle = '#BC9CAC66';
    c.lineWidth = 0.8;
    for (let i = -4; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * w * 0.09, -h * 0.25);
      c.lineTo(i * w * 0.085, h * 0.28);
      c.stroke();
    }
  }
  if (p.part === 'leaf') {
    c.strokeStyle = '#70A68D80';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-w * 0.32, 0);
    c.lineTo(w * 0.32, 0);
    for (let i = -1; i <= 1; i++) {
      c.moveTo(i * w * 0.14, 0);
      c.lineTo(i * w * 0.14 + w * 0.07, -h * 0.29);
    }
    c.stroke();
  }
  if (p.part === 'pollen') {
    c.fillStyle = '#BA97433A';
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        d = w * 0.36 * Math.sqrt(i / 14);
      c.beginPath();
      c.arc(Math.cos(a) * d, Math.sin(a) * d, w * 0.018, 0, TAU);
      c.fill();
    }
    renderer.face(c, 0, 0, w * 0.2, 0, false);
  }
  if (p.part === 'petal') {
    c.strokeStyle = '#FFFFFF66';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(-w * 0.12, -h * 0.12, w * 0.17, h * 0.18, -0.3, Math.PI, TAU);
    c.stroke();
  }
  if (p.part === 'port') {
    c.strokeStyle = '#E7FFFF';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(0, 0, w * 0.4, h * 0.4, 0, 0, TAU);
    c.stroke();
    c.fillStyle = '#FFFFFF66';
    c.beginPath();
    c.ellipse(-w * 0.1, -h * 0.15, w * 0.15, h * 0.07, -0.4, 0, TAU);
    c.fill();
  }
  if (p.part === 'hull') {
    c.strokeStyle = '#A3CDDD66';
    c.lineWidth = 0.7;
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.moveTo(sign * w * 0.35, -h * 0.2);
      c.lineTo(sign * w * 0.35, h * 0.28);
      c.stroke();
    }
  }
  c.restore();
}

export function planetTexture(color, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const x = c.getContext('2d'),
    r = 87;
  x.save();
  x.translate(90, 90);
  x.beginPath();
  x.arc(0, 0, r, 0, TAU);
  x.clip();
  const sphere = x.createRadialGradient(-31, -40, 5, 10, 12, 118);
  sphere.addColorStop(0, '#F7FCFF');
  sphere.addColorStop(0.27, color);
  sphere.addColorStop(0.72, color);
  sphere.addColorStop(1, '#57689F');
  x.fillStyle = sphere;
  x.fillRect(-90, -90, 180, 180);
  x.rotate(-0.17);
  for (let i = 0; i < 12; i++) {
    const y = -91 + i * 16,
      w = 7 + (i % 3) * 3;
    x.fillStyle = i % 2 ? '#FFFFFF25' : '#65678C18';
    x.beginPath();
    x.moveTo(-110, y);
    x.bezierCurveTo(
      -34,
      y + 13 + Math.sin(i + seed) * 6,
      22,
      y - 12,
      110,
      y + 2,
    );
    x.lineTo(110, y + w);
    x.bezierCurveTo(20, y + w - 10, -30, y + w + 14, -110, y + w);
    x.closePath();
    x.fill();
  }
  let state = (seed * 2147483647) | 0;
  const noise = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const a = noise() * TAU,
      d = Math.sqrt(noise()) * 76,
      cx = Math.cos(a) * d,
      cy = Math.sin(a) * d;
    x.fillStyle = i % 3 ? '#FFFFFF23' : '#56628D18';
    x.beginPath();
    x.ellipse(cx, cy, 2 + noise() * 6, 1 + noise() * 2, -0.1, 0, TAU);
    x.fill();
  }
  x.strokeStyle = '#FFFFFF45';
  x.lineWidth = 1.3;
  for (let i = 0; i < 3; i++) {
    x.beginPath();
    x.ellipse(29 - i * 12, 22 + i * 7, 16 - i * 3, 5 + i * 2, -0.2, 0, TAU);
    x.stroke();
  }
  const gloss = x.createRadialGradient(-34, -40, 0, -34, -40, 44);
  gloss.addColorStop(0, '#FFFFFF69');
  gloss.addColorStop(1, '#FFFFFF00');
  x.fillStyle = gloss;
  x.fillRect(-90, -90, 180, 180);
  x.restore();
  return c;
}
