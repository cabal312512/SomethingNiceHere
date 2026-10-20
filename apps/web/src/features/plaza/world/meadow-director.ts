import type { CoreItem as Item } from './core-types';
import type { ActivityHost } from './activity-host';
import { sceneProps } from './scenes';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Picnic choreography; world services keep physics, interaction and persistence ownership. */
export class MeadowDirector {
  constructor(private host: ActivityHost) {}
  initialize() {
    const sprout = this.host.items.get('actor-sprout')!,
      table = this.host.items.get('table')!;
    sprout.body.x = table.body.x;
    sprout.body.y = this.host.floor - (240 + 100 * 0.92) * this.host.size;
    sprout.homeX = sprout.body.x;
    sprout.homeY = sprout.body.y;
    sprout.arrival = { from: 2600, until: 4500 };
    sprout.fixed = true;
    sprout.body.static = true;
    sprout.body.invMass = sprout.body.invInertia = 0;
    this.host.world.remove(sprout.body);
    sprout.body.sync();
    for (const p of sceneProps.meadow)
      if (p.on) {
        const i = this.host.items.get(p.id)!,
          parent = this.host.items.get(p.on)!;
        i.support = {
          id: parent.id,
          dx: (p.offset ?? 0) * parent.w,
          dy: -parent.h * 0.46 - i.h * 0.46,
        };
        parent.body.group = 120;
        i.body.group = 120;
      }
    this.host.supports();
  }
  private returnPicnicProp(id: string, at: number, cue: number, table: Item) {
    const prop = this.host.items.get(id),
      setting = sceneProps.meadow.find((p) => p.id === id);
    if (!prop || !setting) return;
    this.host.cue(cue, at, () => {
      prop.levitation = {
        from: this.host.time,
        until: this.host.time + 4700,
        x: prop.body.x,
        y: prop.body.y,
        angle: prop.body.angle,
      };
      prop.fixed = prop.body.static = true;
      prop.body.invMass = prop.body.invInertia = 0;
      prop.body.group = 120;
      prop.body.vx = prop.body.vy = prop.body.omega = 0;
    });
    const flight = prop.levitation;
    if (!flight) return;
    const t = clamp(
        (this.host.time - flight.from) / (flight.until - flight.from),
        0,
        1,
      ),
      ease = t * t * (3 - 2 * t),
      dx = (setting.offset ?? 0) * table.w,
      dy = -table.h * 0.46 - prop.h * 0.46,
      a = table.body.angle,
      x = table.body.x + dx * Math.cos(a) - dy * Math.sin(a),
      y = table.body.y + dx * Math.sin(a) + dy * Math.cos(a);
    prop.body.x = flight.x + (x - flight.x) * ease;
    prop.body.y =
      flight.y +
      (y - flight.y) * ease -
      Math.sin(t * Math.PI) ** 2 * 130 * this.host.size;
    prop.body.angle =
      flight.angle +
      Math.atan2(Math.sin(a - flight.angle), Math.cos(a - flight.angle)) * ease;
    prop.body.sync();
    if (t >= 1) {
      prop.support = { id: table.id, dx, dy };
      prop.levitation = undefined;
    }
  }

  direct() {
    const sprout = this.host.items.get('actor-sprout');
    const table = this.host.items.get('table');
    if (!table) {
      this.host.interrupt();
      return;
    }
    const ember = this.host.items.get('actor-ember'),
      plum = this.host.items.get('actor-plum');
    this.host.guide(
      'actor-ember',
      table.body.x - table.w * 0.5 - 42 * this.host.size,
    );
    this.host.guide(
      'actor-plum',
      table.body.x + table.w * 0.5 + 46 * this.host.size,
    );
    for (const [cue, at] of [
      [10, 700],
      [11, 1550],
      [12, 2400],
    ] as const)
      this.host.cue(cue, at, () =>
        this.host.hop([ember, plum], 300, 'content'),
      );
    this.host.cue(13, 3450, () => {
      for (const actor of [ember, plum])
        if (actor) {
          this.host.expression(actor, 'surprised');
          actor.body.vy = -75 * this.host.size;
          actor.until = this.host.time + 1900;
        }
    });
    if (sprout && !sprout.arrival && this.host.time < 10500) {
      sprout.mode = 'hover';
      this.host.guide(
        sprout.id,
        table.body.x,
        sprout.homeY + Math.sin(this.host.time * 0.0018) * 6,
      );
    }
    this.host.cue(14, 5600, () => {
      if (ember) this.host.expression(ember, 'happy');
      this.host.speak(ember, 10, true);
    });
    this.host.cue(15, 8250, () => {
      if (sprout) this.host.expression(sprout, 'happy');
      this.host.speak(sprout, 11, true);
    });
    this.host.cue(16, 10500, () => {
      if (sprout) {
        sprout.mode = 'hop';
        sprout.body.vy = 170 * this.host.size;
        this.host.expression(sprout, 'happy');
      }
    });
    const tabletop = table.body.y - table.h * 0.46;
    if (
      sprout &&
      this.host.cues.has(16) &&
      !this.host.cues.has(17) &&
      sprout.body.vy > 0 &&
      sprout.body.y + sprout.h * 0.38 > tabletop - 42 * this.host.size
    ) {
      this.host.cues.add(17);
      for (const [n, id] of ['basket', 'mug'].entries()) {
        const prop = this.host.items.get(id);
        if (!prop?.support) continue;
        this.host.unlock(prop);
        prop.body.vx = (n === 0 ? -180 : 210) * this.host.size;
        prop.body.vy = (-215 - n * 30) * this.host.size;
        prop.body.omega = (n === 0 ? -1 : 1) * 3;
      }
      this.host.expression(sprout, 'embarrassed');
      sprout.until = this.host.time + 4500;
      this.host.effect(sprout);
      for (const actor of [ember, plum])
        if (actor) {
          this.host.expression(
            actor,
            actor === ember ? 'excited' : 'surprised',
          );
          actor.body.vy = -120 * this.host.size;
          this.host.effect(actor);
        }
    }
    this.host.cue(18, 12800, () => {
      this.host.speak(plum, 12, true);
      if (plum) this.host.expression(plum, 'dizzy');
    });
    this.host.cue(19, 15400, () => {
      if (ember) this.host.expression(ember, 'wink');
      if (plum) this.host.expression(plum, 'shy');
    });
    if (sprout && this.host.time >= 15800) {
      this.host.cue(30, 15800, () => {
        sprout.mode = 'hover';
        sprout.until = this.host.time + 8100;
        sprout.body.vy = -220 * this.host.size;
        sprout.orbit = {
          next: this.host.time + 16000,
          until: this.host.time + 8100,
        };
        this.host.expression(sprout, 'glowing');
      });
      if (this.host.time < 23400)
        this.host.guide(
          sprout.id,
          table.body.x,
          tabletop -
            155 * this.host.size +
            Math.sin(this.host.time * 0.002) * 5 * this.host.size,
        );
      this.host.cue(31, 17400, () => {
        for (const actor of [ember, plum])
          if (actor) this.host.expression(actor, 'surprised');
      });
      this.returnPicnicProp('basket', 17400, 32, table);
      this.returnPicnicProp('mug', 17800, 33, table);
      const leftX = table.body.x - table.w * 0.5 - 142 * this.host.size;
      if (this.host.time >= 23400 && this.host.time < 26600) {
        const t = clamp((this.host.time - 23400) / 2400, 0, 1),
          ease = t * t * (3 - 2 * t);
        sprout.mode = 'fly';
        this.host.guide(
          sprout.id,
          table.body.x + (leftX - table.body.x) * ease,
          (tabletop - 155 * this.host.size) * (1 - ease) +
            (this.host.floor - sprout.h * 0.38) * ease -
            Math.sin(t * Math.PI) * 25 * this.host.size,
        );
      } else if (this.host.time >= 26600) {
        sprout.mode = 'hop';
        this.host.guide(sprout.id, leftX);
      }
    }
    for (const [cue, at] of [
      [34, 26900],
      [35, 27800],
      [36, 28700],
    ] as const)
      this.host.cue(cue, at, () => this.host.hop([ember, plum], 290));
    if (this.host.time > 30100) this.host.finish();
  }
}
