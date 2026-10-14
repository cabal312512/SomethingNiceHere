// Playful physics and toy scenes adapted from the owner-provided reference.
import { Physics } from './physics.js';
import { config, math } from './config.js';

export function installGameExtras(Game, Renderer) {
  (() => {
    const { Body, SoftBody, centroid, split } = Physics,
      { clamp, dist } = math;
    const G = Game.prototype,
      R = Renderer.prototype,
      TAU = Math.PI * 2;
    // Effects communicate through motion and light, never score or floating copy.
    G.slice = function (a, b, laser = false) {
      const length = dist(a, b);
      if (length < 12) return 0;
      let count = 0;
      const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
      let specialHits = 0;
      for (const e of this.entities.values()) {
        if (
          !(e.planet || e.ufo) ||
          e.abduction ||
          this.time - e.born < 0.16 ||
          !this.rayHitsSpecial(e, a, b)
        )
          continue;
        const pos = e.body;
        if (laser && e.ufo) {
          const u = e.ufo;
          u.heat = Math.min(2, (u.heat || 0) + 0.15);
          u.laserUntil = this.time + 0.22;
          this.damage(e, 1.45 + u.heat * 0.7, pos, 'laser');
          this.fx.burst(pos.x, pos.y, e.color, 'spark', 5, 0.8);
        } else this.damage(e, laser ? 1.15 : 1.6, pos, laser ? 'laser' : 'cut');
        specialHits++;
      }
      for (const e of [...this.entities.values()]) {
        if (
          count >= (laser ? 3 : 10) ||
          e.bomb ||
          !this.entities.has(e.id) ||
          e.abduction ||
          this.time - e.born < 0.16
        )
          continue;
        if (e.planet || e.ufo) continue;
        const poly = this.polygon(e),
          parts = split(poly, a, b, e.kind === 'soft' ? 95 : 45);
        if (!parts) continue;
        const soft = e.kind === 'soft',
          m = config.materials[e.material];
        const prepared = parts.map((part, i) => {
          const sign = i ? -1 : 1,
            poly = part.map((p) => ({
              x: p.x + normal.x * 1.3 * sign,
              y: p.y + normal.y * 1.3 * sign,
            }));
          return {
            poly,
            sign,
            body: soft
              ? new SoftBody(poly, { plastic: m.plastic })
              : Body.fromPolygon(poly, { density: m.density }),
          };
        });
        const nodes = prepared.reduce(
          (n, p) => n + (soft ? p.body.bodies.length : 1),
          0,
        );
        if (
          this.entities.size + 1 > config.maxEntities ||
          this.ownedBodyCount() - this.bodies(e).length + nodes >
            config.maxPhysicsBodies ||
          (soft &&
            [...this.entities.values()].filter((e) => e.kind === 'soft')
              .length +
              1 >
              config.maxSoftBodies)
        ) {
          e.flash = 0.3;
          continue;
        }
        // Reserve the complete replacement first. Generation count never destroys a cut piece.
        const vel = this.averageVelocity(e),
          omega = soft ? 0 : e.body.omega,
          pos = centroid(poly);
        this.remove(e);
        for (const p of prepared) {
          const opts = {
            color: e.color,
            material: e.material,
            gen: e.gen + 1,
            hp: Math.max(m.toughness * 0.7, e.hp),
            ttl: Infinity,
            seed: e.seed,
          };
          const child = soft
            ? this.addSoft(p.poly, { ...opts, preparedSoft: p.body })
            : this.addRigid(p.body, e.material, { ...opts, detail: 'shard' });
          if (!child) throw new Error('Cut capacity reservation failed');
          for (const body of this.bodies(child)) {
            body.vx = vel.x + normal.x * 42 * p.sign;
            body.vy = vel.y + normal.y * 42 * p.sign;
            body.omega = omega;
          }
        }
        this.fx.line(a, b, '#62BFA9', laser ? 2 : 4, 0.18);
        this.fx.burst(
          pos.x,
          pos.y,
          e.color,
          soft ? 'jelly' : 'spark',
          laser ? 4 : 10,
          0.48,
        );
        this.fx.ring(pos.x, pos.y, '#A4CEBB', 24);
        this.audio.play(e.material, 0.55);
        count++;
      }
      if (count && !laser) {
        this.audio.play('knife');
        this.fx.kick(0.8);
      }
      if (!laser)
        this.fx.line(a, b, count ? '#83CDBA' : '#C7DDD2', count ? 4 : 2, 0.18);
      return count + specialHits;
    };
    const clear = G.clear;
    G.clear = function () {
      this.press = null;
      this.world.bounds = this.world.bounds.filter((b) => !b.press);
      return clear.call(this);
    };
    const impact = G.onImpact;
    G.onImpact = function (a, b, s, p) {
      impact.call(this, a, b, s, p);
      if (s > 280 && this.time - (this.sparkTime || 0) > 0.06) {
        this.sparkTime = this.time;
        this.fx.burst(
          p.x,
          p.y,
          a.entity?.color || b.entity?.color || '#A5DDE4',
          'spark',
          Math.min(9, Math.floor(s / 75)),
          0.35,
        );
      }
    };
    const resize = G.resize;
    G.resize = function () {
      const oldW = this.W,
        oldH = this.H;
      resize.call(this);
      if (
        oldW !== this.W ||
        oldH !== this.H ||
        (this.press && !this.world.bounds.includes(this.press.walls[0]))
      ) {
        this.press = null;
        this.world.bounds = this.world.bounds.filter((b) => !b.press);
      }
    };
    R.cracks = function (c, e, w, h) {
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
              px =
                x + Math.cos(angle) * extent * along - Math.sin(angle) * bend,
              py =
                y + Math.sin(angle) * extent * along + Math.cos(angle) * bend;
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
    };

    function trace(c, pts, soft = false) {
      c.beginPath();
      if (!pts.length) return;
      if (soft) {
        let p = pts.at(-1),
          q = pts[0];
        c.moveTo((p.x + q.x) / 2, (p.y + q.y) / 2);
        for (let i = 0; i < pts.length; i++) {
          p = pts[i];
          q = pts[(i + 1) % pts.length];
          c.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
        }
      } else {
        c.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach((p) => c.lineTo(p.x, p.y));
      }
      c.closePath();
    }
    R.texture = function (c, e, _time) {
      if (
        e.bomb ||
        (e.kind === 'rigid' &&
          !['ice', 'wood', 'superball', 'candy'].includes(e.material))
      )
        return;
      const pts = e.kind === 'soft' ? e.soft.polygon() : e.body.renderPolygon(),
        pos = e.kind === 'soft' ? centroid(pts) : e.body,
        r = e.kind === 'soft' ? e.soft.radius : e.body.visualMetrics().r * 0.52;
      c.save();
      trace(c, pts, e.kind === 'soft');
      c.clip();
      c.lineWidth = 1;
      if (e.kind === 'soft') {
        if (e.material === 'jelly') {
          c.fillStyle = '#FFFFFF43';
          for (let i = 0; i < 7; i++) {
            const a = i * 2.399 + e.seed * 2,
              rr = r * (0.25 + (i % 3) * 0.18);
            c.beginPath();
            c.arc(
              pos.x + Math.cos(a) * rr,
              pos.y + Math.sin(a) * rr,
              1.4 + (i % 3),
              0,
              TAU,
            );
            c.fill();
          }
        }
        if (e.material === 'foam') {
          for (let i = 0; i < 28; i++) {
            const a = i * 2.4,
              d = r * Math.sqrt((i + 0.5) / 28);
            c.strokeStyle = '#637F7530';
            c.fillStyle = '#F5F5D74A';
            c.beginPath();
            c.arc(
              pos.x + Math.cos(a) * d,
              pos.y + Math.sin(a) * d,
              1.5 + (i % 3),
              0,
              TAU,
            );
            c.fill();
            c.stroke();
          }
        }
        if (e.material === 'clay') {
          c.strokeStyle = '#70546A24';
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.ellipse(
              pos.x,
              pos.y + r * (i - 0.5) * 0.22,
              r * 0.62,
              r * 0.15,
              -0.22,
              0,
              Math.PI,
            );
            c.stroke();
          }
        }
      } else {
        c.translate(e.body.x, e.body.y);
        c.rotate(e.body.angle);
        if (e.material === 'ice') {
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6;
            c.fillStyle = i % 2 ? '#FFFFFF0E' : '#FFFFFF20';
            c.beginPath();
            c.moveTo(-r * 0.12, -r * 0.08);
            c.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
            c.lineTo(
              Math.cos(a + TAU / 6) * r * 1.3,
              Math.sin(a + TAU / 6) * r * 1.3,
            );
            c.closePath();
            c.fill();
          }
        }
        if (e.material === 'wood') {
          c.strokeStyle = '#77514425';
          for (let i = 1; i < 4; i++) {
            c.beginPath();
            c.ellipse(
              r * 0.2,
              r * 0.1,
              i * r * 0.16,
              i * r * 0.08,
              0.25,
              0,
              TAU,
            );
            c.stroke();
          }
        }
        if (e.material === 'superball') {
          c.strokeStyle = '#FFFFFF66';
          c.lineWidth = Math.max(2, r * 0.12);
          c.beginPath();
          c.ellipse(0, 0, r * 0.76, r * 0.28, 0.55, 0, TAU);
          c.stroke();
        }
        if (e.material === 'candy') {
          c.fillStyle = '#FFFFFF40';
          c.beginPath();
          c.ellipse(
            -r * 0.27,
            -r * 0.3,
            r * 0.21,
            Math.max(2, r * 0.06),
            -0.7,
            0,
            TAU,
          );
          c.fill();
        }
      }
      c.restore();
    };
  })();
  (() => {
    const G = Game.prototype,
      R = Renderer.prototype,
      { Body } = Physics,
      { clamp, pick } = math;
    G.movePress = function (dt) {
      if (this.tool !== 'press') {
        if (this.press) {
          this.world.bounds = this.world.bounds.filter((b) => !b.press);
          this.press = null;
        }
        return;
      }
      if (!this.press) {
        const width = clamp(this.W * 0.022, 12, 19),
          half = width / 2,
          left = half + 9,
          right = this.W - half - 9,
          height = this.H - 29;
        this.press = {
          left,
          right,
          half,
          width,
          height,
          y: (this.world.ceiling + this.H - 15) / 2,
          gap: right - left - width,
          active: [false, false],
          closing: false,
          walls: [
            Body.rectangle(left, this.H / 2, width, this.H + 120, {
              static: true,
              bounce: 0,
              friction: 0.3,
            }),
            Body.rectangle(right, this.H / 2, width, this.H + 120, {
              static: true,
              bounce: 0,
              friction: 0.3,
            }),
          ],
        };
        for (const b of this.press.walls) {
          b.press = true;
          this.world.bounds.push(b);
        }
      }
      const p = this.press,
        oldLeft = p.left,
        oldRight = p.right;
      p.active[0] = p.active[1] = false;
      for (const pointer of this.pointers.values())
        if (pointer.tool === 'press') {
          if (pointer.pressSide === undefined) {
            pointer.pressSide =
              Math.abs(pointer.start.x - p.left) <=
              Math.abs(pointer.start.x - p.right)
                ? 0
                : 1;
            const x = pointer.pressSide ? p.right : p.left;
            pointer.pressOffset =
              Math.abs(pointer.start.x - x) < p.half + 16
                ? pointer.start.x - x
                : 0;
          }
          const side = pointer.pressSide,
            desired = pointer.x - pointer.pressOffset;
          p.active[side] = true;
          if (side === 0)
            p.left = clamp(desired, p.half + 7, p.right - p.width);
          else p.right = clamp(desired, p.left + p.width, this.W - p.half - 7);
        }
      p.gap = p.right - p.left - p.width;
      p.x = (p.left + p.right) / 2;
      p.closing = p.left > oldLeft + 0.05 || p.right < oldRight - 0.05;
      p.walls.forEach((b, i) => {
        const next = i ? p.right : p.left;
        b.vx = clamp((next - b.x) / Math.max(dt, 0.001), -700, 700);
        b.x = next;
        b.sync();
      });
      if (p.left !== oldLeft || p.right !== oldRight)
        for (const b of this.world.bodies) b.wake();
    };
    G.enforcePress = function (dt = 1 / 120, pass = 0) {
      const p = this.press;
      if (!p || this.tool !== 'press') return;
      const left = p.left + p.half,
        right = p.right - p.half,
        gap = Math.max(0, right - left);
      let crushed = false;
      if (gap <= 0.8) {
        this.crushClosedPress(p);
        return;
      }
      for (const e of [...this.entities.values()]) {
        if (e.abduction) continue;
        if (e.structure && e.body?.group) this.releaseKit(e.structure);
        if (e.kind === 'soft') {
          let squeeze = 0;
          for (const b of e.soft.bodies) {
            const r = Math.min(b.circle, gap * 0.48),
              next = clamp(b.x, left + r, right - r),
              diff = next - b.x;
            if (Math.abs(diff) > 0.001) {
              squeeze += Math.abs(diff);
              b.x = next;
              b.vx = diff > 0 ? Math.max(0, b.vx) : Math.min(0, b.vx);
              b.sync();
              b.wake();
            }
          }
          // Hard walls bound the visible perimeter, even after internal area/grip constraints.
          if (squeeze > 0 && p.closing) e.flash = Math.max(e.flash, 0.1);
          const capacity = gap * (this.H - 29) * 0.82;
          e.pressStrain =
            e.soft.restArea > capacity
              ? (e.pressStrain || 0) + dt
              : Math.max(0, (e.pressStrain || 0) - dt);
          if (e.pressStrain > 0.36) {
            e.pressStrain = 0;
            this.shatter(e, this.position(e), 'press');
          }
        } else {
          const b = e.body;
          b.sync();
          const q = b.aabb,
            w = q.maxX - q.minX;
          if (w > gap + 0.8) {
            this.shatter(e, { x: clamp(b.x, left, right), y: b.y }, 'press');
            crushed = true;
            continue;
          }
          const dx =
            q.minX < left ? left - q.minX : q.maxX > right ? right - q.maxX : 0;
          if (dx) {
            b.x += dx;
            b.vx = dx > 0 ? Math.max(0, b.vx) : Math.min(0, b.vx);
            b.omega *= 0.8;
            b.wake();
            b.sync();
          }
        }
      }
      if (crushed && pass < 3) this.enforcePress(0, pass + 1);
    };
    const setTool = G.setTool;
    G.setTool = function (id) {
      const result = setTool.call(this, id);
      this.movePress(1 / 120);
      return result;
    };
    const bind = G.bindInput;
    G.bindInput = function () {
      bind.call(this);
      for (const type of [
        'pointerdown',
        'pointermove',
        'pointerup',
        'pointercancel',
      ])
        this.listen(this.canvas, type, () => {
          if (this.tool === 'press' && !this.paused) {
            this.movePress(1 / 120);
            this.enforcePress(0);
          }
        });
    };
    R.drawPress = function (c, p) {
      for (let i = 0; i < 2; i++) {
        const x = i ? p.right : p.left,
          y = this.game.world.ceiling,
          h = this.game.H - 15 - y,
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
    };
    G.releaseKit = function (group) {
      if (!group) return;
      for (const e of this.entities.values())
        if (e.structure === group) {
          const b = e.body;
          b.group = 0;
          if (e.sceneAnchored) {
            b.static = false;
            b.invMass = 1 / b.mass;
            b.invInertia = b._sceneInvInertia;
            delete e.sceneAnchored;
          }
          delete e.sceneMotor;
          b.wake();
        }
    };
    const kitDamage = G.damage;
    G.damage = function (e, ...args) {
      if (e?.structure && e.body?.group) this.releaseKit(e.structure);
      return kitDamage.call(this, e, ...args);
    };
    const kitRemove = G.remove;
    G.remove = function (e) {
      if (e?.structure) this.releaseKit(e.structure);
      return kitRemove.call(this, e);
    };
    const kitImpact = G.onImpact;
    G.onImpact = function (a, b, s, p) {
      if (s > 320) {
        if (a.entity?.structure && a.group) this.releaseKit(a.entity.structure);
        if (b.entity?.structure && b.group) this.releaseKit(b.entity.structure);
      }
      return kitImpact.call(this, a, b, s, p);
    };
    const kits = {
      robot: 11,
      rocket: 9,
      flower: 12,
      bridge: 11,
      train: 12,
      cake: 11,
      house: 11,
    };
    const spawn = G.spawn;
    G.spawn = function (
      material,
      x,
      y,
      size = 36,
      shape = 'square',
      options = {},
    ) {
      if (kits[material] && material !== 'house') {
        this.buildToy(material, x, y, size * 2);
        return null;
      }
      return spawn.call(this, material, x, y, size, shape, options);
    };
    G.buildToy = function (type, x, y, width = 100) {
      if (!this.reserveEgg(kits[type] || 12)) return [];
      const s = Math.min(width, this.W * 0.48, (this.H - 50) * 0.8) / 100,
        x0 = clamp(x, 58 * s + 8, this.W - 58 * s - 8),
        y0 = clamp(y, 65 * s + 18, this.H - 48 * s - 18),
        group = 'kit-' + type + '-' + this.time + '-' + Math.random();
      const list = [],
        add = (mat, dx, dy, w, h, color, detail) => {
          const e = this.addRigid(
            Body.rectangle(x0 + dx * s, y0 + dy * s, w * s, h * s),
            mat,
            { color, detail: detail || 'kit', face: false },
          );
          if (e) {
            e.structure = group;
            list.push(e);
          }
          return e;
        };
      const disk = (dx, dy, r, color) => {
        const e = this.addRigid(
          Body.circle(x0 + dx * s, y0 + dy * s, r * s),
          'rubber',
          { color, detail: 'kit', face: false },
        );
        if (e) {
          e.structure = group;
          list.push(e);
        }
      };
      const tri = (dx, dy, w, h, color) => {
        const e = this.addRigid(
          Body.fromPolygon([
            { x: x0 + (dx - w / 2) * s, y: y0 + (dy + h / 2) * s },
            { x: x0 + dx * s, y: y0 + (dy - h / 2) * s },
            { x: x0 + (dx + w / 2) * s, y: y0 + (dy + h / 2) * s },
          ]),
          'candy',
          { color, detail: 'kit', face: false },
        );
        if (e) {
          e.structure = group;
          list.push(e);
        }
      };
      if (type === 'robot') {
        add('candy', 0, -33, 42, 29, '#B8AFE8');
        add('candy', 0, 2, 48, 34, '#A0DCE3');
        add('wood', -34, 0, 18, 13, '#F3CDA0');
        add('wood', 34, 0, 18, 13, '#F3CDA0');
        add('candy', -13, 31, 17, 22, '#AFCCE8');
        add('candy', 13, 31, 17, 22, '#AFCCE8');
        disk(-9, -35, 4, '#7096B0');
        disk(9, -35, 4, '#7096B0');
        add('wood', 0, -53, 5, 10, '#A9CFC8');
        disk(0, -61, 4, '#F1B0C8');
        add('glass', 0, 2, 16, 14, '#D0F4F4');
      } else if (type === 'rocket') {
        tri(0, -41, 36, 30, '#C4B1E8');
        for (let i = 0; i < 3; i++)
          add('candy', 0, -18 + i * 16, 34, 15, '#A2DDE9');
        disk(0, -15, 8, '#94BEE5');
        tri(-26, 25, 20, 28, '#F1AEC4');
        tri(26, 25, 20, 28, '#F1AEC4');
        tri(0, 49, 20, 25, '#F5D084');
        add('wood', 0, 30, 38, 9, '#B6BFDC');
      } else if (type === 'flower') {
        add('wood', 0, 28, 8, 54, '#94CDB2');
        tri(-17, 23, 29, 18, '#B6DFC3');
        tri(17, 12, 27, 17, '#A8D6BE');
        add('candy', 0, 48, 37, 13, '#BECCE8');
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7;
          disk(Math.cos(a) * 22, -22 + Math.sin(a) * 22, 10, '#EEB7D7');
        }
        disk(0, -22, 15, '#F3D892');
      } else if (type === 'bridge') {
        for (const sign of [-1, 1])
          for (let i = 0; i < 3; i++)
            add('candy', sign * 37, 34 - i * 18, 20, 17, '#B8D9E2');
        for (let i = 0; i < 5; i++)
          add('wood', -40 + i * 20, -22, 19, 12, '#E6C39F');
      } else if (type === 'train') {
        add('candy', -20, 5, 59, 28, '#92D5DB');
        add('candy', 19, -9, 25, 54, '#B5AFE7');
        add('glass', 19, -17, 16, 18, '#C5EFF4');
        add('wood', 19, -40, 35, 7, '#D8C3E7');
        add('wood', -30, -21, 10, 25, '#E6BDA5');
        add('candy', -30, -35, 19, 6, '#D8B8CC');
        add('wood', -4, 23, 87, 7, '#A8B5CC');
        for (const xx of [-28, 5, 29]) disk(xx, 34, 11, '#A7C9E4');
        add('glass', -25, 3, 18, 10, '#CFF6F1');
        add('candy', 47, 14, 14, 18, '#F2CF98');
      } else if (type === 'cake') {
        for (let row = 0; row < 3; row++)
          for (let col = 0; col < 3; col++)
            add(
              row % 2 ? 'wood' : 'candy',
              (col - 1) * 25,
              25 - row * 17,
              24,
              16,
              row % 2 ? '#F2D6AA' : '#EAB6D1',
            );
        add('wood', 0, -27, 7, 17, '#B6D9D9');
        tri(0, -42, 12, 15, '#F5D091');
      }
      for (const e of list) e.body.group = group;
      this.linkAssembly(list, group);
      this.fx.burst(x0, y0, '#C6E8ED', 'spark', 8, 0.25);
      return list;
    };
    G.randomSpawn = function (count = Math.floor(4 + Math.random() * 10)) {
      this.waitingForInput = false;
      const kinds = Object.keys(config.materials),
        structures = Object.keys(kits);
      for (let i = 0; i < count && this.spawnQueue.length < 200; i++) {
        const material = Math.random() < 0.34 ? pick(structures) : pick(kinds),
          size = 25 + Math.random() * 50;
        this.spawnQueue.push({
          material,
          size,
          shape: pick(['circle', 'square', 'triangle', 'hexagon']),
          x: 35 + Math.random() * (this.W - 70),
          y: 65 + Math.random() * Math.max(1, this.H * 0.52 - 65),
        });
      }
    };
    // Reserve every assembled part before creating a kit.
  })();
  (() => {
    const G = Game.prototype,
      R = Renderer.prototype,
      { Body } = Physics,
      { clamp, pick, rand } = math,
      TAU = Math.PI * 2;
    const held = (g, e) => [...g.grips.values()].some((p) => p.entity === e);
    const palettes = [
      ['#B0A0E7', '#DAD2F5', '#F2C987'],
      ['#8ACBDD', '#C6ECF0', '#E9ABC7'],
      ['#EFADC5', '#F8D5DF', '#8ED6C3'],
      ['#93D4B5', '#C9EEDA', '#C6AEED'],
      ['#EAA38D', '#F6D2AC', '#9ACBDC'],
    ];
    function oval(x, y, rx, ry, options = {}) {
      return Body.fromPolygon(
        Array.from({ length: 24 }, (_, i) => ({
          x: x + Math.cos((i / 24) * TAU) * rx,
          y: y + Math.sin((i / 24) * TAU) * ry,
        })),
        options,
      );
    }
    function rotateParts(list, angle) {
      if (!list.length) return;
      const origin = list[0].body,
        c = Math.cos(angle),
        s = Math.sin(angle),
        x = origin.x,
        y = origin.y;
      for (const e of list) {
        const b = e.body,
          dx = b.x - x,
          dy = b.y - y;
        b.x = x + dx * c - dy * s;
        b.y = y + dx * s + dy * c;
        b.angle += angle;
        b.sync();
      }
    }
    function fitParts(g, list) {
      if (!list.length) return;
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const e of list) {
        e.body.sync();
        const q = e.body.aabb;
        minX = Math.min(minX, q.minX);
        maxX = Math.max(maxX, q.maxX);
        minY = Math.min(minY, q.minY);
        maxY = Math.max(maxY, q.maxY);
      }
      const dx = minX < 8 ? 8 - minX : maxX > g.W - 8 ? g.W - 8 - maxX : 0,
        dy =
          minY < g.world.ceiling + 3
            ? g.world.ceiling + 3 - minY
            : maxY > g.H - 18
              ? g.H - 18 - maxY
              : 0;
      for (const e of list) {
        e.body.x += dx;
        e.body.y += dy;
        e.body.sync();
      }
    }
    G.crushClosedPress = function (p) {
      const all = [...this.entities.values()];
      if (!all.length) return;
      for (const e of all) {
        if (!this.entities.has(e.id)) continue;
        const q = this.position(e);
        if (e.planet) this.detonatePlanet(e);
        else {
          this.fx.burst(
            (p.left + p.right) / 2,
            q.y,
            e.color,
            'spark',
            e.kind === 'soft' ? 12 : 5,
            0.9,
          );
          this.remove(e);
        }
      }
      // A closed press also consumes debris and chain-explosion fragments in this same event.
      for (const e of [...this.entities.values()]) this.remove(e);
      this.fx.kick(5);
      if (this.time - (this.lastCrushSound || -10) > 0.15) {
        this.lastCrushSound = this.time;
        this.audio.play('hammer');
      }
    };

    G.startToyRain = function () {
      this.waitingForInput = false;
      this.rainUntil = Math.max(this.rainUntil || 0, this.time) + 4.5;
      this.nextRain = this.time;
      this.rainIndex = this.rainIndex || 0;
    };
    G.emitToyRain = function () {
      const kinds = [
          'glass',
          'rubber',
          'candy',
          'wood',
          'ice',
          'superball',
          'jelly',
          'foam',
          'clay',
        ],
        shapes = ['circle', 'triangle', 'square', 'hexagon'];
      const i = this.rainIndex++,
        material = kinds[i % kinds.length],
        soft = config.materials[material].soft;
      if (!this.reserveEgg(soft ? 21 : 1, soft)) return;
      const size = rand(9, 18),
        x = rand(14 + size, this.W - size - 14),
        y = this.world.ceiling + size * 0.75 + 1;
      const e = this.spawn(
        material,
        x,
        y,
        size,
        shapes[(i + Math.floor(i / 9)) % 4],
        { color: pick(config.palette), ttl: 5 },
      );
      if (e) {
        const speed = rand(730, 1020);
        e.rain = {
          startY: y,
          until:
            this.time +
            Math.min(0.58, Math.max(0.16, (this.H - y - 24) / speed)),
          speed,
          minTravel: Math.min(this.H * 0.5, 260),
        };
        for (const b of this.bodies(e)) {
          b.vx = rand(-25, 25);
          b.vy = speed;
        }
      }
    };

    G.makeEggToy = function (
      type,
      x,
      y,
      width = 90,
      variant = Math.floor(rand(0, 4)),
      heading = 0,
      tone = null,
    ) {
      const petalCount = 5 + (variant % 4),
        count =
          type === 'flower' ? petalCount + 5 : type === 'mushroom' ? 6 : 9;
      if (!this.reserveEgg(count)) return [];
      const scale = Math.min(width, this.W * 0.44, this.H * 0.32) / 100,
        pal = tone || pick(palettes),
        list = [],
        group = 'egg-' + type + '-' + this.time + '-' + Math.random();
      const add = (body, material, color, part) => {
        const e = this.addRigid(body, material, {
          color,
          detail: 'egg',
          face: false,
          eggPart: { type, part, variant, pal },
          hp: material === 'rubber' ? 5 : 2.6,
        });
        if (e) {
          e.structure = group;
          list.push(e);
        }
        return e;
      };
      const box = (dx, dy, w, h, color, part, mat = 'candy') =>
        add(
          Body.rectangle(x + dx * scale, y + dy * scale, w * scale, h * scale),
          mat,
          color,
          part,
        );
      const disk = (dx, dy, rx, ry, color, part, mat = 'rubber') =>
        add(
          oval(x + dx * scale, y + dy * scale, rx * scale, ry * scale),
          mat,
          color,
          part,
        );
      const poly = (points, color, part, mat = 'candy') =>
        add(
          Body.fromPolygon(
            points.map(([dx, dy]) => ({
              x: x + dx * scale,
              y: y + dy * scale,
            })),
          ),
          mat,
          color,
          part,
        );
      if (type === 'rocket') {
        box(0, 0, 26 + variant * 2, 39, pal[1], 'hull');
        poly(
          [
            [-15, -19],
            [0, -45 - variant * 3],
            [15, -19],
          ],
          pal[0],
          'nose',
        );
        disk(0, -2, 8, 8, '#89B9D7', 'port');
        box(0, 23, 29, 7, pal[0], 'engine');
        poly(
          [
            [-13, 9],
            [-30 - variant * 3, 31],
            [-14, 30],
          ],
          pal[0],
          'fin',
        );
        poly(
          [
            [13, 9],
            [14, 30],
            [30 + variant * 3, 31],
          ],
          pal[0],
          'fin',
        );
        poly(
          [
            [-8, 28],
            [0, 52 + variant * 2],
            [8, 28],
          ],
          '#F6CA82',
          'flame',
        );
        poly(
          [
            [-4, 28],
            [0, 43],
            [4, 28],
          ],
          '#FFF5CF',
          'flame',
        );
        box(0, 11, 27 + variant * 2, 5, pal[2], 'stripe');
      } else if (type === 'flower') {
        box(0, 15, 6, 49 + variant * 4, '#8DC7AE', 'stem', 'wood');
        const leaf = disk(-13, 17, 16, 6, '#AFE0C0', 'leaf', 'candy');
        if (leaf) {
          leaf.body.angle = -0.5;
          leaf.body.sync();
        }
        const leaf2 = disk(14, 3, 16, 6, '#97D0B4', 'leaf', 'candy');
        if (leaf2) {
          leaf2.body.angle = 0.5;
          leaf2.body.sync();
        }
        for (let i = 0; i < petalCount; i++) {
          const a = (i / petalCount) * TAU,
            q = disk(
              Math.cos(a) * 21,
              -24 + Math.sin(a) * 21,
              variant % 2 ? 12 : 10,
              variant % 2 ? 8 : 13,
              pal[0],
              'petal',
            );
          if (q) {
            q.body.angle = a;
            q.body.sync();
          }
        }
        disk(0, -24, 13, 13, pal[2], 'pollen');
        disk(0, 43 + variant * 2, 13, 5, pal[1], 'base', 'candy');
      } else {
        box(0, 16, 17 - variant, 32 + variant * 3, '#F4E4CE', 'stem', 'wood');
        box(0, 30 + variant, 23, 8, '#EBCFB9', 'root', 'wood');
        const rx = 33 + variant * 3,
          ry = 22 - variant * 2,
          cap = [];
        for (let i = 0; i <= 16; i++) {
          const a = Math.PI + (i / 16) * Math.PI;
          cap.push([Math.cos(a) * rx, -8 + Math.sin(a) * ry]);
        }
        cap.push([rx * 0.9, -3], [-rx * 0.9, -3]);
        poly(cap, pal[0], 'cap');
        disk(0, -5, rx * 0.86, 4, pal[1], 'gills', 'candy');
        disk(-10, 18, 3, 3, pal[2], 'button');
        disk(10, 18, 3, 3, pal[2], 'button');
      }
      rotateParts(list, heading);
      fitParts(this, list);
      for (const e of list) e.body.group = group;
      if (list.length) {
        const root = list[0].body,
          c = Math.cos(-root.angle),
          s = Math.sin(-root.angle),
          links = list.slice(1).map((e) => {
            const dx = e.body.x - root.x,
              dy = e.body.y - root.y;
            return {
              e,
              dx: dx * c - dy * s,
              dy: dx * s + dy * c,
              angle: e.body.angle - root.angle,
            };
          });
        (this.eggAssemblies ??= []).push({ root: list[0], links, group });
      }
      this.fx.burst(x, y, pal[1], 'spark', 9, 0.35);
      return list;
    };
    G.spawnEggBatch = function (type) {
      const count = 1 + Math.floor(Math.random() * 3),
        result = [],
        baseVariant = Math.floor(rand(0, 4)),
        baseColor = Math.floor(rand(0, palettes.length)),
        baseEdge = Math.floor(rand(0, 3)),
        baseSize = rand(58, 75);
      this.waitingForInput = false;
      for (let i = 0; i < count; i++) {
        const size = baseSize + i * 17 + rand(0, 7),
          variant = (baseVariant + i) % 4;
        let x = rand(this.W * 0.18, this.W * 0.82),
          y = rand(Math.max(65, this.H * 0.19), Math.max(70, this.H * 0.7)),
          heading = rand(-0.17, 0.17),
          flight = null;
        if (type === 'rocket') {
          const edge = (baseEdge + i) % 3,
            dx =
              edge === 0
                ? rand(0.65, 1)
                : edge === 1
                  ? -rand(0.65, 1)
                  : rand(-0.6, 0.6),
            dy = edge === 2 ? rand(0.7, 1) : rand(-0.65, 0.5),
            length = Math.hypot(dx, dy),
            speed = rand(280, 530);
          heading = Math.atan2(dy, dx) + Math.PI / 2;
          x =
            edge === 0
              ? size * 0.5 + 8
              : edge === 1
                ? this.W - size * 0.5 - 8
                : rand(this.W * 0.2, this.W * 0.8);
          y =
            edge === 2
              ? size * 0.55 + this.world.ceiling
              : rand(this.H * 0.25, this.H * 0.65);
          flight = {
            dx: dx / length,
            dy: dy / length,
            speed,
            until: this.time + rand(0.65, 1.1),
          };
        }
        const list = this.makeEggToy(
          type,
          x,
          y,
          size,
          variant,
          heading,
          palettes[(baseColor + i) % palettes.length],
        );
        for (const e of list) {
          if (flight) {
            e.flight = flight;
            e.body.vx = flight.dx * flight.speed;
            e.body.vy = flight.dy * flight.speed;
          } else e.body.vy = rand(-50, 40);
        }
        result.push(list);
      }
      return result;
    };
    G.solveEggAssemblies = function () {
      this.eggAssemblies = (this.eggAssemblies || []).filter(
        (kit) =>
          this.entities.has(kit.root.id) && kit.root.body.group === kit.group,
      );
      for (const kit of this.eggAssemblies) {
        const root = kit.root.body,
          c = Math.cos(root.angle),
          s = Math.sin(root.angle);
        for (const link of kit.links) {
          const e = link.e;
          if (
            !this.entities.has(e.id) ||
            e.body.group !== kit.group ||
            e.abduction
          )
            continue;
          const b = e.body,
            lx = link.orbitDX ?? link.dx,
            ly = link.orbitDY ?? link.dy,
            dx = root.x + lx * c - ly * s - b.x,
            dy = root.y + lx * s + ly * c + (link.drop || 0) - b.y;
          if (held(this, e)) {
            root.x -= dx * 0.65;
            root.y -= dy * 0.65;
            root.vx = b.vx;
            root.vy = b.vy;
            root.wake();
            root.sync();
          } else {
            b.x += dx * 0.8;
            b.y += dy * 0.8;
            b.vx += (root.vx - b.vx) * 0.55;
            b.vy += (root.vy - b.vy) * 0.55;
            let a = (link.upright ? 0 : root.angle + link.angle) - b.angle;
            a = Math.atan2(Math.sin(a), Math.cos(a));
            b.angle += a * 0.7;
            b.omega = link.upright ? 0 : root.omega;
            b.sync();
            b.wake();
          }
        }
        fitParts(
          this,
          [kit.root, ...kit.links.map((link) => link.e)].filter(
            (e) => this.entities.has(e.id) && e.body.group === kit.group,
          ),
        );
      }
    };

    // Scene pieces share the existing physics, materials and destruction rules.
    G.buildCastle = function () {
      const sx = (this.W - 28) / 1000,
        sy = Math.min(sx * 1.65, (this.H - 48) / 760),
        cx = this.W / 2,
        floor = this.H - 17,
        group = 'castle-' + this.time,
        parts = [];
      const stone = ['#B6DFEE', '#A7D5EC', '#C1C9F0', '#CDE6F2'],
        roofs = ['#A99BDD', '#84BCD8', '#B4A4E9'];
      const add = (
        body,
        color,
        role = 'stone',
        material = 'candy',
        variant = 0,
      ) => {
        const e = this.addRigid(body, material, {
          color,
          hp: 2.6,
          maxHp: 2.6,
          detail: 'castle',
          face: false,
          buildDetail: { role, variant },
        });
        if (e) {
          e.structure = group;
          e.sceneCastle = true;
          body.group = group;
          body.sleeping = true;
          body.sleep = 2;
          body.bounce = 0.12;
          parts.push(e);
        }
        return e;
      };
      const box = (
        x,
        y,
        w,
        h,
        color,
        role = 'stone',
        material = 'candy',
        v = 0,
      ) =>
        add(
          Body.rectangle(cx + x * sx, floor - y * sy, w * sx, h * sy, {
            density: 1.05,
          }),
          color,
          role,
          material,
          v,
        );
      const poly = (pts, color, role = 'roof', material = 'wood', v = 0) =>
        add(
          Body.fromPolygon(
            pts.map(([x, y]) => ({ x: cx + x * sx, y: floor - y * sy })),
            { density: 0.85 },
          ),
          color,
          role,
          material,
          v,
        );
      const wall = (x, width, bottom, height, cols, rows, tone) => {
        const bw = width / cols,
          bh = height / rows;
        for (let row = 0; row < rows; row++)
          for (let col = 0; col < cols; col++) {
            const window =
              (row === 1 || row === rows - 2) &&
              ((cols === 2 && col === row % 2) ||
                (cols === 4 && (col === 0 || col === 3)));
            box(
              x - width / 2 + (col + 0.5) * bw,
              bottom + (row + 0.5) * bh,
              bw - 0.8,
              bh - 0.8,
              stone[(tone + row + col) % stone.length],
              window ? 'window' : 'stone',
              'candy',
              row + col,
            );
          }
      };
      // Rear palace and tall inner towers, followed by the lower curtain wall.
      wall(0, 236, 170, 388, 4, 5, 2);
      box(0, 566, 256, 18, '#DBD5F4', 'cornice');
      poly(
        [
          [-137, 575],
          [0, 692],
          [137, 575],
        ],
        roofs[2],
        'roof',
      );
      box(0, 700, 6, 49, '#DAAE82', 'pole', 'wood');
      poly(
        [
          [3, 727],
          [66, 715],
          [3, 700],
        ],
        '#F3AEC9',
        'flag',
      );
      for (const sign of [-1, 1]) {
        const x = sign * 186;
        wall(x, 142, 24, 481, 2, 6, sign + 1);
        box(x, 514, 164, 20, '#D8E4F3', 'cornice');
        poly(
          [
            [x - 87, 525],
            [x, 636],
            [x + 87, 525],
          ],
          roofs[sign + 1],
          'roof',
        );
        box(x, 645, 5, 47, '#DAB783', 'pole', 'wood');
        poly(
          [
            [x + 3, 670],
            [x + 53, 657],
            [x + 3, 641],
          ],
          sign < 0 ? '#A5E7D3' : '#F5C488',
          'flag',
        );
      }
      for (const sign of [-1, 1]) {
        const x = sign * 398;
        wall(x, 132, 4, 299, 2, 4, sign < 0 ? 0 : 1);
        box(x, 312, 156, 18, '#DDEDF4', 'cornice');
        poly(
          [
            [x - 82, 321],
            [x, 409],
            [x + 82, 321],
          ],
          roofs[1],
          'roof',
        );
        box(x, 419, 5, 41, '#E6C198', 'pole', 'wood');
        poly(
          [
            [x + 3, 441],
            [x + 49, 431],
            [x + 3, 416],
          ],
          sign < 0 ? '#F3B0CB' : '#A8E4D9',
          'flag',
        );
      }
      for (const sign of [-1, 1]) {
        wall(sign * 273, 164, 5, 157, 3, 3, sign < 0 ? 0 : 2);
        box(sign * 273, 171, 178, 16, '#C3D9ED', 'cornice');
        for (let i = 0; i < 4; i++)
          box(
            sign * 273 + (i - 1.5) * 45,
            193,
            24,
            29,
            '#AECEDF',
            'battlement',
          );
      }
      // A genuine open gateway with individual wedge stones and a small bridge.
      for (const sign of [-1, 1]) wall(sign * 80, 41, 4, 92, 1, 2, 2);
      const inner = 58,
        outer = 100,
        cy = 92;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI,
          b = ((i + 1) / 9) * Math.PI,
          gap = 0.004;
        poly(
          [
            [Math.cos(a + gap) * inner, cy + Math.sin(a + gap) * inner],
            [Math.cos(a + gap) * outer, cy + Math.sin(a + gap) * outer],
            [Math.cos(b - gap) * outer, cy + Math.sin(b - gap) * outer],
            [Math.cos(b - gap) * inner, cy + Math.sin(b - gap) * inner],
          ],
          i % 2 ? '#EBD8BD' : '#F0E3CB',
          'arch',
          'candy',
          i,
        );
      }
      box(0, 10, 142, 16, '#C0AAD6', 'bridge', 'wood');
      for (const x of [-47, -23, 0, 23, 47])
        box(x, 27, 15, 18, '#DDC3D7', 'tile');
      for (const sign of [-1, 1]) {
        box(sign * 109, 161, 19, 42, '#C6B3EC', 'banner');
        box(sign * 109, 186, 27, 6, '#F6DEB5', 'cornice');
      }
      if (
        Math.abs(this.world.gravityX) > 0.5 ||
        Math.abs(this.world.gravity - 850) > 0.5
      )
        this.releaseKit(group);
      return parts;
    };
    G.buildOrbit = function () {
      const count = this.W > 600 ? 3 : 2,
        planets = [];
      for (let i = 0; i < count; i++) {
        const e = this.spawnRingPlanet();
        if (!e) continue;
        const b = e.body;
        b.x = this.W * (count === 2 ? (i ? 0.73 : 0.28) : 0.23 + i * 0.27);
        b.y = this.H * (i % 2 ? 0.53 : 0.36);
        b.vx = i % 2 ? -35 : 35;
        b.vy = -40;
        b.sync();
        e.planet.lastVX = b.vx;
        e.planet.lastVY = b.vy;
        planets.push(e);
      }
      const n = this.W > 600 ? 37 : 25;
      for (let i = 0; i < n; i++) {
        const p = planets[i % planets.length];
        if (!p) break;
        const a = i * 2.399963,
          orb = p.body.circle + 34 + (i % 4) * 17,
          r = rand(12, 23),
          x = clamp(p.body.x + Math.cos(a) * orb, r + 8, this.W - r - 8),
          y = clamp(p.body.y + Math.sin(a) * orb, r + 23, this.H - r - 22),
          e = this.spawn(
            i % 4 === 0 ? 'superball' : i % 3 ? 'glass' : 'candy',
            x,
            y,
            r,
            pick(['triangle', 'circle', 'hexagon']),
            { color: pick(config.palette) },
          );
        if (e) {
          const speed = rand(190, 350),
            sign = i % 2 ? 1 : -1;
          e.body.vx = -Math.sin(a) * speed * sign;
          e.body.vy = Math.cos(a) * speed * sign;
          e.body.omega = rand(-4, 4);
        }
      }
      const ship = this.spawnFlyingSaucer();
      if (ship) {
        ship.body.x = this.W * 0.56;
        ship.body.y = Math.max(50, this.H * 0.16);
        ship.body.vx = 0;
        ship.body.sync();
      }
    };
    G.buildCarnival = function () {
      const W = this.W,
        H = this.H,
        unit = Math.min(W / 450, H / 510),
        r = 128 * unit,
        x = W * 0.37,
        y = H - 21 - r - 100 * unit,
        group = 'wheel-' + this.time,
        list = [];
      const add = (body, color, role, mat = 'candy', variant = 0) => {
        const e = this.addRigid(body, mat, {
          color,
          hp: 3.5,
          maxHp: 3.5,
          detail: 'carnival',
          face: false,
          buildDetail: { role, variant },
        });
        if (e) {
          e.structure = group;
          body.group = group;
          body.bounce = 0.18;
          list.push(e);
        }
        return e;
      };
      const anchor = (e) => {
        if (!e) return;
        e.sceneAnchored = true;
        const b = e.body;
        b._sceneInvInertia = b.invInertia;
        b.static = true;
        b.invMass = b.invInertia = 0;
      };
      const root = add(
        Body.circle(x, y, 14 * unit, { density: 1.5 }),
        '#F2C985',
        'hub',
        'wood',
      );
      if (!root) return;
      anchor(root);
      root.sceneMotor = { radius: r, speed: 0.38, group, unit };
      const support = [];
      for (const sign of [-1, 1]) {
        const footX = x + sign * r * 0.56,
          footY = H - 27,
          dx = x - footX,
          dy = y - footY,
          len = Math.hypot(dx, dy),
          b = Body.rectangle((x + footX) / 2, (y + footY) / 2, 12 * unit, len, {
            density: 1.2,
          });
        b.angle = Math.atan2(dy, dx) + Math.PI / 2;
        b.sync();
        const e = add(b, '#9CD5D3', 'support', 'wood');
        anchor(e);
        if (e) support.push(e);
      }
      const feet = add(
        Body.rectangle(x, H - 22, r * 1.48, 11 * unit),
        '#ADCBDC',
        'platform',
        'wood',
      );
      anchor(feet);
      if (feet) support.push(feet);
      const links = [],
        colors = [
          '#F1B5D2',
          '#91DCD1',
          '#AFBDEB',
          '#F4CD92',
          '#96CDEE',
          '#C6ADE8',
          '#F5BCA9',
          '#AFDEB2',
        ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU,
          dx = Math.cos(a),
          dy = Math.sin(a),
          b = Body.rectangle(x + dx * r * 0.5, y + dy * r * 0.5, 5 * unit, r, {
            density: 0.65,
          });
        b.angle = a - Math.PI / 2;
        b.sync();
        const arm = add(b, i % 2 ? '#B5BDDF' : '#E9CFA2', 'spoke', 'wood');
        if (arm)
          links.push({
            e: arm,
            dx: dx * r * 0.5,
            dy: dy * r * 0.5,
            angle: b.angle,
          });
        const bx = x + dx * r,
          by = y + dy * r,
          cabin = add(
            Body.rectangle(bx, by + 13 * unit, 37 * unit, 29 * unit, {
              density: 0.6,
            }),
            colors[i],
            'cabin',
            'candy',
            i,
          );
        if (cabin)
          links.push({
            e: cabin,
            dx: dx * r,
            dy: dy * r + 13 * unit,
            angle: 0,
            upright: true,
            orbitDX: dx * r,
            orbitDY: dy * r,
            drop: 13 * unit,
          });
        const lid = add(
          Body.rectangle(bx, by - 3 * unit, 43 * unit, 5 * unit),
          colors[(i + 3) % 8],
          'canopy',
          'wood',
          i,
        );
        if (lid)
          links.push({
            e: lid,
            dx: dx * r,
            dy: dy * r - 3 * unit,
            angle: 0,
            upright: true,
            orbitDX: dx * r,
            orbitDY: dy * r,
            drop: -3 * unit,
          });
      }
      (this.eggAssemblies ??= []).push({ root, links, group, motor: true });
      const settle = (list) => {
        if (
          Math.abs(this.world.gravityX) < 0.5 &&
          Math.abs(this.world.gravity - 850) < 0.5
        )
          for (const e of list || []) {
            e.body.sleeping = true;
            e.body.sleep = 2;
          }
      };
      settle(
        this.buildToy(
          'train',
          W * 0.79,
          H - 49 * unit,
          Math.min(W * 0.32, 190 * unit),
        ),
      );
      settle(
        this.makeEggToy('mushroom', W * 0.87, H * 0.38, 68 * unit, 2, 0, [
          '#F0B9CD',
          '#FAE0DC',
          '#A7D9D0',
        ]),
      );
      settle(
        this.makeEggToy('flower', W * 0.11, H * 0.26, 70 * unit, 3, 0.12, [
          '#C0ACEA',
          '#EDDFFB',
          '#F3D18F',
        ]),
      );
      for (let i = 0; i < 6; i++) {
        const size = Math.max(9, 14 * unit);
        const e = this.spawn(
          'rubber',
          10 + size * 0.5 + (i % 2) * (size + 2),
          H - 16 - size * 0.5 - Math.floor(i / 2) * (size + 2),
          size,
          'circle',
          { color: colors[i % 8] },
        );
        if (e) settle([e]);
      }
    };

    // Decorating existing bodies avoids invisible or decorative physics objects.
    R.buildingDetail = function (c, e) {
      const b = e.body,
        d = e.buildDetail,
        { w, h } = b.visualMetrics();
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.angle);
      if (!b.circle) {
        c.beginPath();
        for (let i = 0; i < b.local.length; i++) {
          const p = b.local[i];
          if (i) c.lineTo(p.x, p.y);
          else c.moveTo(p.x, p.y);
        }
        c.closePath();
        c.clip();
      }
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(0.7, Math.min(w, h) * 0.035);
      const window = (x, y, ww, hh) => {
        c.fillStyle = '#7FAAC6';
        c.strokeStyle = '#EEF9FF';
        c.beginPath();
        c.moveTo(x - ww / 2, y + hh / 2);
        c.lineTo(x - ww / 2, y - hh * 0.17);
        c.quadraticCurveTo(x, y - hh * 0.9, x + ww / 2, y - hh * 0.17);
        c.lineTo(x + ww / 2, y + hh / 2);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = '#C7F5F5';
        c.fillRect(x - ww * 0.33, y - hh * 0.09, ww * 0.2, hh * 0.42);
        c.strokeStyle = '#E2F7FC';
        c.beginPath();
        c.moveTo(x, y - hh * 0.27);
        c.lineTo(x, y + hh * 0.45);
        c.moveTo(x - ww * 0.4, y + hh * 0.15);
        c.lineTo(x + ww * 0.4, y + hh * 0.15);
        c.stroke();
      };
      if (d.role === 'stone' || d.role === 'window') {
        c.strokeStyle = '#82A5C333';
        c.beginPath();
        c.moveTo(-w / 2, h * 0.15);
        c.lineTo(w / 2, h * 0.15);
        c.moveTo(w * (d.variant % 2 ? -0.21 : 0.19), h * 0.15);
        c.lineTo(w * (d.variant % 2 ? -0.21 : 0.19), h / 2);
        c.stroke();
        c.strokeStyle = '#FFFFFF70';
        c.beginPath();
        c.moveTo(-w * 0.41, -h * 0.4);
        c.lineTo(w * 0.41, -h * 0.4);
        c.stroke();
        if (d.role === 'window') window(0, -h * 0.08, w * 0.42, h * 0.69);
        else {
          c.fillStyle = '#ABC7DD28';
          c.beginPath();
          c.ellipse(w * 0.22, -h * 0.19, w * 0.05, h * 0.035, 0, 0, TAU);
          c.fill();
        }
      }
      if (d.role === 'roof') {
        c.strokeStyle = '#7F80A140';
        c.lineWidth = 0.8;
        for (let i = -4; i <= 4; i++) {
          const yy = i * h * 0.13;
          c.beginPath();
          c.moveTo(-w, yy);
          c.lineTo(w, yy);
          c.stroke();
          for (let j = -3; j <= 3; j++) {
            const xx = (j + (i % 2) * 0.5) * w * 0.19;
            c.beginPath();
            c.moveTo(xx, yy);
            c.lineTo(xx - w * 0.018, yy + h * 0.13);
            c.stroke();
          }
        }
        c.strokeStyle = '#FFFFFF9C';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(-w * 0.31, h * 0.22);
        c.lineTo(-w * 0.035, -h * 0.56);
        c.stroke();
      }
      if (
        ['cornice', 'battlement', 'arch', 'bridge', 'platform'].includes(d.role)
      ) {
        c.strokeStyle = '#8BA5BC44';
        c.beginPath();
        c.moveTo(-w * 0.46, h * 0.19);
        c.lineTo(w * 0.46, h * 0.19);
        c.stroke();
        c.strokeStyle = '#FFFFFFAA';
        c.beginPath();
        c.moveTo(-w * 0.44, -h * 0.29);
        c.lineTo(w * 0.44, -h * 0.29);
        c.stroke();
        if (d.role === 'bridge') {
          for (let i = -3; i <= 3; i++) {
            c.strokeStyle = '#947C9E55';
            c.beginPath();
            c.moveTo(i * w * 0.13, -h / 2);
            c.lineTo(i * w * 0.13, h / 2);
            c.stroke();
          }
        }
      }
      if (d.role === 'flag' || d.role === 'banner') {
        c.strokeStyle = '#FFFFFF88';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-w * 0.15, -h * 0.13);
        c.quadraticCurveTo(w * 0.08, -h * 0.25, w * 0.27, -h * 0.11);
        c.stroke();
        c.fillStyle = '#FFF3DAB3';
        c.beginPath();
        c.moveTo(-w * 0.12, 0);
        c.lineTo(0, -h * 0.17);
        c.lineTo(w * 0.12, 0);
        c.lineTo(0, h * 0.17);
        c.closePath();
        c.fill();
      }
      if (d.role === 'cabin') {
        c.fillStyle = '#EBF9FDAF';
        c.beginPath();
        c.roundRect(
          -w * 0.36,
          -h * 0.32,
          w * 0.72,
          h * 0.38,
          Math.min(3, w * 0.08),
        );
        c.fill();
        c.strokeStyle = '#7AADC280';
        c.beginPath();
        c.moveTo(0, -h * 0.3);
        c.lineTo(0, h * 0.04);
        c.stroke();
        c.fillStyle = '#FFFFFF98';
        c.fillRect(-w * 0.33, h * 0.25, w * 0.66, Math.max(0.9, h * 0.05));
        c.strokeStyle = '#8ABACB';
        c.beginPath();
        c.moveTo(-w * 0.27, -h * 0.5);
        c.lineTo(-w * 0.16, -h * 0.84);
        c.lineTo(w * 0.16, -h * 0.84);
        c.lineTo(w * 0.27, -h * 0.5);
        c.stroke();
      }
      if (d.role === 'hub') {
        c.strokeStyle = '#FFFCF2';
        c.lineWidth = 1.3;
        c.beginPath();
        c.arc(0, 0, w * 0.34, 0, TAU);
        c.stroke();
        c.fillStyle = '#C2A071';
        c.beginPath();
        c.arc(0, 0, w * 0.095, 0, TAU);
        c.fill();
      }
      if (d.role === 'support' || d.role === 'spoke') {
        c.strokeStyle = '#FFFFFF77';
        c.beginPath();
        c.moveTo(-w * 0.23, -h * 0.42);
        c.lineTo(-w * 0.23, h * 0.42);
        c.stroke();
      }
      c.restore();
    };

    // Facial state changes follow gameplay rather than a new random face each frame.
    G.updatePlanetExpression = function (e, dt, heldIDs, nearby) {
      const b = e.body,
        p = e.planet,
        speed = Math.hypot(b.vx, b.vy),
        grabbed = heldIDs.has(e.id);
      let mood;
      if (e.abduction) mood = 'surprise';
      else if (e.hp < e.maxHp * 0.34) mood = 'panic';
      else if (this.time < (p.hurtUntil || 0))
        mood = e.hp < e.maxHp * 0.65 ? 'angry' : 'hurt';
      else if (Math.abs(b.omega) > 5.5 || (grabbed && speed > 490))
        mood = 'dizzy';
      else if (grabbed) mood = speed > 170 ? 'surprise' : 'happy';
      else if (speed > 470) mood = 'surprise';
      else if (nearby > 2) mood = 'delight';
      else if (nearby) mood = 'curious';
      else {
        const phase = (this.time + e.seed * 29) % 13;
        mood =
          phase > 11.8
            ? 'sleepy'
            : phase > 9.9
              ? 'wink'
              : p.face === 4
                ? 'smug'
                : 'calm';
      }
      if (p.nextMood !== mood) {
        p.nextMood = mood;
        p.moodSince = this.time;
      }
      if (
        !p.mood ||
        e.abduction ||
        ['panic', 'hurt', 'angry'].includes(mood) ||
        this.time - p.moodSince > 0.1
      )
        p.mood = mood;
      const pointer = this.pointers.get(this.primary),
        target = pointer || p.neighbor || b,
        dx = clamp((target.x - b.x) / Math.max(1, b.circle * 3), -1, 1),
        dy = clamp((target.y - b.y) / Math.max(1, b.circle * 3), -1, 1),
        k = 1 - Math.exp(-8 * dt);
      p.lookX = (p.lookX || 0) + (dx - (p.lookX || 0)) * k;
      p.lookY = (p.lookY || 0) + (dy - (p.lookY || 0)) * k;
    };
    G.chooseSaucerTarget = function (e, targets, heldIDs, claimed) {
      const b = e.body,
        u = e.ufo,
        r = u.radius,
        old = this.entities.get(u.targetID);
      let best = null,
        bestScore = Infinity;
      for (const q of targets) {
        if (
          q === e ||
          q.ufo ||
          q.bomb ||
          q.abduction ||
          q.sceneAnchored ||
          heldIDs.has(q.id) ||
          claimed.has(q.id)
        )
          continue;
        const p = this.position(q);
        if (p.y < this.world.ceiling + r * 0.65 + 22) continue;
        const dx = p.x - b.x,
          dy = p.y - b.y,
          score =
            dx * dx +
            dy * dy * 0.2 +
            (q === old ? -8500 : 0) +
            (q.planet ? 1800 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = q;
        }
      }
      u.targetID = best?.id || 0;
      if (best) claimed.add(best.id);
      u.nextScan = this.time + 0.22;
      return best;
    };
    G.rayHitsSpecial = function (e, a, b) {
      const body = e.body,
        c = Math.cos(body.angle),
        s = Math.sin(body.angle),
        local = (p) => ({
          x: (p.x - body.x) * c + (p.y - body.y) * s,
          y: -(p.x - body.x) * s + (p.y - body.y) * c,
        }),
        p = local(a),
        q = local(b);
      const ellipse = (rx, ry, cy = 0) => {
        const ax = p.x / rx,
          ay = (p.y - cy) / ry,
          dx = (q.x - p.x) / rx,
          dy = (q.y - p.y) / ry,
          t = clamp(
            -(ax * dx + ay * dy) / Math.max(0.00001, dx * dx + dy * dy),
            0,
            1,
          );
        return (ax + t * dx) ** 2 + (ay + t * dy) ** 2 <= 1.035;
      };
      if (e.planet) return ellipse(body.circle, body.circle);
      const r = e.ufo.radius;
      return (
        ellipse(r, r * 0.32, r * 0.05) || ellipse(r * 0.53, r * 0.5, -r * 0.15)
      );
    };
    G.tickEggs = function (dt) {
      if (
        this.time < (this.rainUntil || 0) &&
        this.time >= (this.nextRain || 0)
      ) {
        this.nextRain = this.time + 1 / 35;
        this.emitToyRain();
      }
      const snapshot = this._eggSnapshot || (this._eggSnapshot = []),
        heldIDs = this._eggHeld || (this._eggHeld = new Set()),
        claimed = this._eggClaims || (this._eggClaims = new Set()),
        counts = this._eggCounts || (this._eggCounts = new Map());
      snapshot.length = 0;
      heldIDs.clear();
      claimed.clear();
      counts.clear();
      for (const e of this.entities.values()) {
        snapshot.push(e);
        if (e.abduction)
          counts.set(e.abduction.ship, (counts.get(e.abduction.ship) || 0) + 1);
      }
      for (const grip of this.grips.values()) heldIDs.add(grip.entity.id);
      const gx = this.world.gravityX,
        gy = this.world.gravity;
      for (const e of snapshot) {
        if (!this.entities.has(e.id)) continue;
        if (e.rain && this.time < e.rain.until) {
          for (const b of this.bodies(e)) {
            b.vx *= Math.exp(-8 * dt);
            b.vy = Math.max(b.vy, e.rain.speed);
            b.force(-gx * b.mass, (60 - gy) * b.mass);
          }
        }
        if (
          e.flight &&
          this.time < e.flight.until &&
          !heldIDs.has(e.id) &&
          e.body.group
        ) {
          const b = e.body,
            f = e.flight;
          b.force(
            ((f.dx * f.speed - b.vx) * 8 - gx) * b.mass,
            ((f.dy * f.speed - b.vy) * 8 - gy) * b.mass,
          );
          b.omega *= 0.9;
        }
        if (e.sceneMotor && e.body.group === e.sceneMotor.group) {
          e.body.angle += e.sceneMotor.speed * dt;
          e.body.sync();
        }
        if (e.planet) {
          const b = e.body,
            p = e.planet;
          p.ringVelocity += clamp(
            (b.vx - p.lastVX) * 0.006 + (b.vy - p.lastVY) * 0.003,
            -1.6,
            1.6,
          );
          p.lastVX = b.vx;
          p.lastVY = b.vy;
          p.ringVelocity +=
            ((p.baseAngle - p.ringAngle) * 22 - p.ringVelocity * 4.8) * dt;
          p.ringAngle = clamp(p.ringAngle + p.ringVelocity * dt, -1.1, 0.7);
          p.ringVelocity = clamp(p.ringVelocity, -6, 6);
          const reach = b.circle + 245,
            rr = reach * reach;
          let nearby = 0,
            closest = Infinity;
          p.neighbor = null;
          if (!e.abduction)
            for (const q of snapshot) {
              if (
                q === e ||
                q.abduction ||
                q.ufo ||
                q.sceneAnchored ||
                heldIDs.has(q.id)
              )
                continue;
              const pos = this.position(q),
                dx = b.x - pos.x,
                dy = b.y - pos.y,
                ds = dx * dx + dy * dy;
              if (ds >= rr || ds < 25) continue;
              const d = Math.sqrt(ds);
              if (ds < closest) {
                closest = ds;
                p.neighbor = pos;
              }
              if (d < b.circle + 115) nearby++;
              const strength = 1080 * (1 - d / reach) ** 1.25;
              for (const body of this.bodies(q))
                body.force(
                  (dx / d) * strength * body.mass,
                  (dy / d) * strength * body.mass,
                );
            }
          this.updatePlanetExpression(e, dt, heldIDs, nearby);
        }
        if (e.ufo && !e.abduction) {
          const u = e.ufo,
            b = e.body,
            r = u.radius;
          u.heat = Math.max(0, (u.heat || 0) - dt * 0.27);
          if (!heldIDs.has(e.id)) {
            let target = this.entities.get(u.targetID);
            if (
              !target ||
              target.abduction ||
              heldIDs.has(target.id) ||
              this.time >= (u.nextScan || 0)
            )
              target = this.chooseSaucerTarget(e, snapshot, heldIDs, claimed);
            else claimed.add(target.id);
            if (target) {
              const p = this.position(target),
                v = target.kind === 'soft' ? target.soft.center : target.body,
                lead = clamp(Math.abs(p.x - b.x) / 420, 0.08, 0.28),
                hover = clamp(r + 66 + Math.abs(p.x - b.x) * 0.12, 75, 155);
              u.target = {
                x: clamp(p.x + v.vx * lead, r + 10, this.W - r - 10),
                y: clamp(
                  p.y - hover,
                  this.world.ceiling + r * 0.68 + 6,
                  this.H - r * 0.6 - 46,
                ),
              };
              u.mode = 'hunt';
              u.speed = 310 + Math.min(120, Math.abs(p.x - b.x) * 0.22);
            } else if ((counts.get(e.id) || 0) > 0) {
              u.target = {
                x: clamp(b.x, r + 10, this.W - r - 10),
                y: clamp(
                  b.y - 8,
                  this.world.ceiling + r * 0.68 + 6,
                  this.H * 0.55,
                ),
              };
              u.mode = 'feed';
              u.speed = 170;
            } else {
              u.mode = 'search';
              if (
                !u.target ||
                this.time >= (u.nextTurn || 0) ||
                Math.hypot(u.target.x - b.x, u.target.y - b.y) < 25
              ) {
                u.target = {
                  x: rand(r + 14, this.W - r - 14),
                  y: rand(r + 35, Math.max(r + 36, this.H * 0.48)),
                };
                u.nextTurn = this.time + rand(1.1, 1.8);
                u.speed = 215;
              }
            }
            const dx = u.target.x - b.x,
              dy = u.target.y - b.y,
              d = Math.max(1, Math.hypot(dx, dy)),
              speed = Math.min(u.speed, d * 5);
            b.force(
              (((dx / d) * speed - b.vx) * 6 - gx) * b.mass,
              (((dy / d) * speed - b.vy) * 6 - gy) * b.mass,
            );
            const tilt = clamp(b.vx / 1300, -0.22, 0.22);
            b.torque +=
              ((tilt - b.angle) * 25 - b.omega * 7) /
              Math.max(b.invInertia, 0.00001);
          }
          const startY = b.y + r * 0.28,
            len = Math.max(0, Math.min(310, this.H - 17 - startY));
          u.beamLength = len;
          let captures = counts.get(e.id) || 0;
          for (const q of snapshot) {
            if (
              !this.entities.has(q.id) ||
              q === e ||
              q.ufo ||
              q.abduction ||
              q.bomb ||
              q.sceneAnchored ||
              heldIDs.has(q.id)
            )
              continue;
            const pos = this.position(q),
              dy = pos.y - startY;
            if (dy < 0 || dy > len + 2) continue;
            const width = r * 0.35 + dy * 0.18;
            if (Math.abs(pos.x - b.x) > width) continue;
            for (const body of this.bodies(q))
              body.force(
                ((b.x - body.x) * 7 - body.vx * 2.5) * body.mass,
                (-560 - gy - body.vy * 2.7) * body.mass,
              );
            if (captures < 3) {
              this.captureEntity(q, e);
              captures++;
              counts.set(e.id, captures);
            }
          }
        }
      }
      for (const e of snapshot) {
        if (!this.entities.has(e.id) || !e.abduction) continue;
        const a = e.abduction,
          ship = this.entities.get(a.ship);
        if (!ship) {
          this.releaseAbduction(e);
          continue;
        }
        a.progress = Math.min(1, a.progress + dt / (e.planet ? 2.8 : 1.45));
        const t = a.progress,
          b = ship.body,
          phase = a.phase + t * TAU * 1.8,
          orbit = (1 - t) * Math.min(28, Math.abs(a.startX - b.x) + 14),
          target = {
            x: b.x + Math.cos(phase) * orbit,
            y: a.startY + (b.y + 5 - a.startY) * (1 - (1 - t) ** 1.5),
          },
          p = this.position(e),
          dx = target.x - p.x,
          dy = target.y - p.y;
        for (const body of this.bodies(e)) {
          body.x += dx;
          body.y += dy;
          body.vx = body.vy = 0;
          body.sync();
        }
        if (t >= 1) {
          this.fx.burst(b.x, b.y + 5, e.color, 'spark', 8, 0.6);
          if (e.planet) this.detonatePlanet(e);
          else {
            this.remove(e);
          }
          if (this.entities.has(ship.id)) ship.ufo.pulse = this.time + 0.3;
        }
      }
      const blasts = this.planetBlasts || [];
      for (let i = blasts.length - 1; i >= 0; i--)
        if (this.time - blasts[i].born >= 1.2) blasts.splice(i, 1);
    };
    R.planetFace = function (c, e) {
      const r = e.body.circle,
        p = e.planet,
        s = r * 0.3,
        m = e.abduction ? 'surprise' : p.mood || 'calm',
        y = r * 0.12,
        t = this.game.time;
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
              m === 'panic'
                ? -0.26
                : m === 'curious' && sign > 0
                  ? -0.42
                  : -0.3,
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
    };

    function planetTexture(color, seed) {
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
    G.spawnRingPlanet = function () {
      if (!this.reserveEgg(1)) return null;
      this.waitingForInput = false;
      const r = clamp(rand(27, 59), 20, Math.min(this.W * 0.19, this.H * 0.2)),
        color = pick(['#B2A2E7', '#87CFE0', '#EFA8C3', '#96D1AD', '#E6B482']),
        seed = Math.random();
      const e = this.addRigid(
        Body.circle(
          rand(r + 12, this.W - r - 12),
          rand(r + 28, Math.max(r + 29, this.H * 0.68 - r)),
          r,
          { density: 3 },
        ),
        'rubber',
        {
          color,
          hp: 28,
          maxHp: 28,
          detail: 'planet',
          face: false,
          seed,
          planet: {
            ring: true,
            ringAngle: rand(-0.5, -0.18),
            ringVelocity: 0,
            baseAngle: rand(-0.4, -0.2),
            face: Math.floor(rand(0, 5)),
            texture: planetTexture(color, seed),
            lastVX: 0,
            lastVY: 0,
            ringColor: pick(['#F0CE8D', '#ABDCE6', '#EAC3DF', '#C8B6EB']),
          },
        },
      );
      if (e) {
        e.body.bounce = 0.46;
        e.body.friction = 0.25;
        e.body.vy = -70;
        this.fx.ring(e.body.x, e.body.y, color, r * 1.5);
      }
      return e;
    };
    G.breakPlanetRing = function (e) {
      if (!e.planet?.ring) return;
      e.planet.ring = false;
      const b = e.body,
        r = b.circle;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        this.fx.burst(
          b.x + Math.cos(a) * r * 1.55,
          b.y + Math.sin(a) * r * 0.42,
          e.planet.ringColor,
          'glass',
          2,
          1.25,
        );
      }
      this.fx.ring(b.x, b.y, e.planet.ringColor, r * 1.7);
      this.audio.play('glass', 0.8);
    };
    G.detonatePlanet = function (e) {
      if (!this.entities.has(e.id) || e.detonating) return;
      e.detonating = true;
      const b = e.body,
        x = b.x,
        y = b.y,
        r = b.circle,
        color = e.color;
      this.breakPlanetRing(e);
      this.remove(e);
      (this.planetBlasts ??= []).push({ x, y, r, color, born: this.time });
      this.planetBlasts = this.planetBlasts.slice(-6);
      this.explode(x, y, 2.3);
      this.fx.burst(x, y, '#FBEDBE', 'rainbow', 110, 2.8);
      this.fx.burst(x, y, color, 'glass', 60, 2.5);
      this.fx.ring(x, y, '#C8FAFF', 350);
      this.fx.ring(x, y, '#F7D6E9', 260);
      this.fx.kick(9);
      for (let i = 0; i < 9 && this.limitOK(); i++) {
        const a = (i / 9) * TAU,
          q = this.spawn(
            'ice',
            clamp(x + Math.cos(a) * r * 0.4, 16, this.W - 16),
            clamp(y + Math.sin(a) * r * 0.4, 28, this.H - 28),
            rand(12, 23),
            'hexagon',
            { color, gen: 2, hp: 1, ttl: 5 },
          );
        if (q) {
          q.body.vx = Math.cos(a) * rand(320, 680);
          q.body.vy = Math.sin(a) * rand(320, 680);
          q.body.omega = rand(-12, 12);
        }
      }
    };
    G.spawnFlyingSaucer = function () {
      if (!this.reserveEgg(1)) return null;
      this.waitingForInput = false;
      const r = clamp(rand(32, 49), 23, this.W * 0.16),
        pal = pick(palettes);
      const e = this.addRigid(
        oval(
          rand(r + 12, this.W - r - 12),
          rand(55, Math.max(56, this.H * 0.42)),
          r,
          r * 0.43,
          { density: 2.8 },
        ),
        'rubber',
        {
          color: pal[0],
          hp: 32,
          maxHp: 32,
          detail: 'ufo',
          face: false,
          ufo: {
            radius: r,
            pal,
            target: null,
            nextTurn: 0,
            pulse: 0,
            hitUntil: 0,
            blink: rand(0, TAU),
          },
        },
      );
      if (e) {
        e.body.bounce = 0.55;
        e.body.vx = rand(-150, 150);
        this.fx.ring(e.body.x, e.body.y, pal[0], r * 1.7);
      }
      return e;
    };
    G.releaseAbduction = function (e) {
      if (!e.abduction) return;
      delete e.abduction;
      if (e.kind === 'soft') this.world.addSoft(e.soft);
      else this.world.add(e.body);
      for (const b of this.bodies(e)) {
        b.wake();
        b.vy = 100;
        b.vx = rand(-65, 65);
        b.sync();
      }
    };
    G.captureEntity = function (e, ship) {
      if (e.abduction || e.ufo || e.bomb || held(this, e)) return;
      if (e.structure) this.releaseKit(e.structure);
      const p = this.position(e);
      e.abduction = {
        ship: ship.id,
        progress: 0,
        startX: p.x,
        startY: p.y,
        phase: rand(0, TAU),
      };
      if (e.kind === 'soft') this.world.removeSoft(e.soft);
      else this.world.remove(e.body);
      this.fx.burst(p.x, p.y, '#A9E7E0', 'spark', 6, 0.25);
    };
    const damage = G.damage;
    G.damage = function (e, amount, p, source) {
      if (!this.entities.has(e.id)) return;
      if (e.planet || e.ufo) {
        if (e.abduction) this.releaseAbduction(e);
        e.hp -= amount * 0.68;
        e.flash = 1;
        if (e.planet) {
          e.planet.hurtUntil = this.time + 0.8;
          e.planet.ringVelocity += rand(-3.8, 3.8);
          e.planet.mood =
            e.hp < e.maxHp * 0.34
              ? 'panic'
              : e.hp < e.maxHp * 0.65
                ? 'angry'
                : 'hurt';
          if (e.hp < e.maxHp * 0.34) this.breakPlanetRing(e);
        } else {
          e.ufo.hitUntil = this.time + 0.6;
          e.ufo.nextScan = 0;
          this.fx.ring(e.body.x, e.body.y, '#B4F0EF', Math.sqrt(e.body.area));
        }
        this.fx.burst(p.x, p.y, e.color, 'spark', 9, 0.65);
        this.audio.play('hit', 0.8);
        if (e.hp <= 0) this.shatter(e, p, source);
        return;
      }
      return damage.call(this, e, amount, p, source);
    };
    const shatter = G.shatter;
    G.shatter = function (e, p, source) {
      if (e.planet) return this.detonatePlanet(e);
      if (e.ufo) {
        const b = e.body;
        this.fx.burst(b.x, b.y, e.color, 'glass', 36, 1.6);
        this.fx.ring(b.x, b.y, '#AEE9E3', 170);
        this.fx.kick(4);
        this.remove(e);
        return;
      }
      return shatter.call(this, e, p, source);
    };
    const impact = G.onImpact;
    G.onImpact = function (a, b, s, p) {
      for (const body of [a, b]) {
        const e = body.entity;
        if ((e?.planet || e?.ufo) && s > 180) {
          e.flash = Math.max(e.flash, Math.min(1, s / 600));
          if (e.planet) {
            e.planet.ringVelocity += clamp(
              body.vx * 0.007 + body.vy * 0.005,
              -2,
              2,
            );
            e.planet.hurtUntil = this.time + 0.35;
          }
          if (e.ufo) e.ufo.hitUntil = this.time + 0.4;
          if (s > 470 && this.time - e.lastImpact > 0.23) {
            e.lastImpact = this.time;
            this.damageQueue.set(e.id, {
              e,
              damage: (s - 470) / 620,
              p,
              source: 'collision',
            });
          }
        }
      }
      return impact.call(this, a, b, s, p);
    };
    const remove = G.remove;
    G.remove = function (e) {
      if (e?.ufo)
        for (const q of this.entities.values())
          if (q.abduction?.ship === e.id) this.releaseAbduction(q);
      return remove.call(this, e);
    };
    const clear = G.clear;
    G.clear = function () {
      this.rainUntil = 0;
      this.nextRain = 0;
      this.eggAssemblies = [];
      this.planetBlasts = [];
      this._eggSnapshot = [];
      this._eggHeld?.clear();
      this._eggClaims?.clear();
      this._eggCounts?.clear();
      return clear.call(this);
    };

    R.cryFace = function (c, x, y, r) {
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
    };
    const face = R.face;
    R.face = function (c, x, y, r, ...args) {
      if (this.currentEntity?.abduction) return this.cryFace(c, x, y, r);
      return face.call(this, c, x, y, r, ...args);
    };
    R.ringPlanet = function (c, e, time) {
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
      this.cracks(c, e, r * 2, r * 2);
      if (e.flash > 0) {
        c.fillStyle = '#FFFFFF';
        c.globalAlpha = e.flash * 0.5;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      }
      c.restore();
      this.planetFace(c, e);
      ring(true);
      if (e.hp < e.maxHp * 0.35) {
        c.strokeStyle = '#FFD9AE';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(0, 0, r + 3, -1.2 + time * 2, -0.5 + time * 2);
        c.stroke();
      }
      c.restore();
    };
    R.flyingSaucer = function (c, e, time) {
      const b = e.body,
        u = e.ufo,
        r = u.radius,
        hit = this.game.time < u.hitUntil,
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
      this.face(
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
    };
    const rigid = R.rigid;
    R.rigid = function (c, e, time) {
      if (e.planet) return this.ringPlanet(c, e, time);
      if (e.ufo) return this.flyingSaucer(c, e, time);
      return rigid.call(this, c, e, time);
    };
    const texture = R.texture;
    R.texture = function (c, e, time) {
      if (e.planet || e.ufo) return;
      if (e.buildDetail) {
        this.buildingDetail(c, e);
        return;
      }
      texture.call(this, c, e, time);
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
          c.ellipse(
            cx,
            cy,
            w * (0.035 + (i % 2) * 0.012),
            h * 0.1,
            -0.2,
            0,
            TAU,
          );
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
        this.face(c, 0, 0, w * 0.2, 0, false);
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
    };
    R.eggBackdrop = function (c, time) {
      const g = this.game;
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
            u.beamLength ??
            Math.max(0, Math.min(310, g.H - 17 - (b.y + r * 0.28))),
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
    };
    R.eggForeground = function (c, time) {
      const g = this.game;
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
    };
  })();
  const G = Game.prototype;
  const { clamp } = math;
  const held = (game, entity) =>
    [...game.grips.values()].some((grip) => grip.entity === entity);
  const kitParts = {
    robot: 11,
    rocket: 9,
    flower: 12,
    bridge: 11,
    train: 12,
    cake: 11,
    house: 11,
  };

  G.ownedBodyCount = function () {
    let count = 0;
    for (const entity of this.entities.values())
      count += this.bodies(entity).length;
    return count;
  };
  G.hasCapacity = function (bodies, entities = 1, soft = 0) {
    return (
      this.entities.size + entities <= config.maxEntities &&
      this.ownedBodyCount() + bodies <= config.maxPhysicsBodies &&
      [...this.entities.values()].filter((entity) => entity.kind === 'soft')
        .length +
        soft <=
        config.maxSoftBodies
    );
  };
  // Captured bodies still belong to the scene and must reserve their budget.
  G.limitOK = function (extra = 1, soft = false) {
    while (!this.hasCapacity(extra, 1, soft ? 1 : 0)) {
      const fragment = [...this.entities.values()].find(
        (entity) => entity.gen > 0 && !entity.abduction && !held(this, entity),
      );
      if (!fragment) return false;
      this.remove(fragment);
    }
    return true;
  };
  G.reserveEgg = function (bodies, soft = false) {
    while (!this.hasCapacity(bodies, soft ? 1 : bodies, soft ? 1 : 0)) {
      const candidates = [...this.entities.values()].filter(
        (entity) => !entity.abduction && !held(this, entity),
      );
      const softFull =
        soft &&
        [...this.entities.values()].filter((entity) => entity.kind === 'soft')
          .length >= config.maxSoftBodies;
      const entity = softFull
        ? candidates.find((candidate) => candidate.kind === 'soft')
        : candidates[0];
      if (!entity) return false;
      this.crowdPop(entity);
    }
    return true;
  };
  G.makeRoom = function (material) {
    const soft = !!config.materials[material]?.soft;
    return this.reserveEgg(soft ? 21 : kitParts[material] || 1, soft);
  };
  G.linkAssembly = function (list, group) {
    if (!list.length) return;
    const root = list[0].body,
      c = Math.cos(-root.angle),
      s = Math.sin(-root.angle);
    const links = list.slice(1).map((entity) => {
      const dx = entity.body.x - root.x,
        dy = entity.body.y - root.y;
      return {
        e: entity,
        dx: dx * c - dy * s,
        dy: dx * s + dy * c,
        angle: entity.body.angle - root.angle,
      };
    });
    (this.eggAssemblies ??= []).push({ root: list[0], links, group });
  };
  G.setSlow = function (enabled) {
    this.slow = Boolean(enabled);
    this.onChange();
  };
  const step = G.step;
  G.step = function (dt) {
    if (this.paused) return;
    this.updateGravity();
    this.movePress(dt);
    this.tickEggs(dt);
    step.call(this, dt);
    this.solveEggAssemblies();
    this.enforcePress(dt);
  };

  // Resize all assembled geometry together so the wheel and toys stay in view.
  const resizeExtras = G.resize;
  G.resize = function () {
    const oldW = this.W,
      oldH = this.H;
    resizeExtras.call(this);
    if (
      !this.entities.size ||
      (Math.abs(oldW - this.W) < 2 && Math.abs(oldH - this.H) < 2)
    )
      return;
    const scales = new Map();
    for (const entity of this.entities.values()) {
      if (!(
        entity.planet ||
        entity.ufo ||
        entity.eggPart ||
        entity.buildDetail ||
        (entity.sceneToy && entity.kind === 'rigid') ||
        entity.detail === 'kit'
      ))
        continue;
      entity.sizeReference ??= { width: oldW, height: oldH, scale: 1 };
      const reference = entity.sizeReference,
        targetScale = Math.min(
          this.W / reference.width,
          (this.H - this.world.ceiling - 20) /
            Math.max(1, reference.height - this.world.ceiling - 20),
        ),
        scale = targetScale / reference.scale;
      reference.scale = targetScale;
      scales.set(entity.id, scale);
      const body = entity.body;
      body.circle *= scale;
      body.local = body.local.map((point) => ({
        x: point.x * scale,
        y: point.y * scale,
      }));
      body.area *= scale ** 2;
      body.mass *= scale ** 2;
      body.invMass = body.static ? 0 : 1 / body.mass;
      body.invInertia /= scale ** 4;
      if (body._sceneInvInertia) body._sceneInvInertia /= scale ** 4;
      if (entity.ufo) entity.ufo.radius *= scale;
      if (entity.sceneMotor) {
        entity.sceneMotor.radius *= scale;
        entity.sceneMotor.unit *= scale;
      }
      body.sync();
      this.world.contain(body);
    }
    for (const assembly of this.eggAssemblies || []) {
      const scale = scales.get(assembly.root.id) || 1;
      for (const link of assembly.links) {
        for (const field of ['dx', 'dy', 'orbitDX', 'orbitDY', 'drop'])
          if (link[field] !== undefined) link[field] *= scale;
      }
    }
    for (const entity of this.entities.values())
      if (entity.abduction) {
        const p = this.position(entity);
        entity.abduction.startX = clamp(p.x, 0, this.W);
        entity.abduction.startY = clamp(p.y, this.world.ceiling, this.H - 15);
      }
    this.renderer?.draw(this.time);
  };
}
