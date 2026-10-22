import { bloom, storm } from './workshop-powers.js';

/** Runs on the game's visible simulation clock: no independent timers or input spoofing. */
export class EntryToolSequence {
  constructor(game) {
    this.game = game;
    this.clear();
  }
  clear() {
    this.blooming = null;
    this.whirling = null;
  }
  get active() {
    return {
      megabomb: this.blooming !== null,
      storm: this.whirling !== null,
    };
  }
  start(tool) {
    const game = this.game;
    if (game.preset !== 'entry' || game.paused) return false;
    if (tool === 'megabomb' && !this.blooming) {
      this.blooming = { started: game.time, emitted: 0 };
    } else if (tool === 'storm' && !this.whirling) {
      this.whirling = { started: game.time };
    } else return false;
    game.audio.init();
    game.onChange();
    return true;
  }
  step(dt) {
    const game = this.game;
    let changed = false;
    if (this.blooming) {
      const sequence = this.blooming,
        age = game.time - sequence.started;
      while (sequence.emitted < 10 && age >= sequence.emitted * 0.105) {
        // Stratify the ten random locations so a lucky roll cannot hide every burst in one corner.
        const index = sequence.emitted++;
        const u = ((index % 5) + game.random()) / 5,
          v = (Math.floor(index / 5) + game.random()) / 2;
        bloom(game, {
          x: game.W * (0.08 + u * 0.84),
          y:
            game.world.ceiling +
            (game.H - game.world.ceiling - game.world.floorInset) *
              (0.1 + v * 0.8),
        });
      }
      if (age >= 2.2) {
        this.blooming = null;
        changed = true;
      }
    }
    if (this.whirling) {
      const age = game.time - this.whirling.started;
      if (age < 5.2) {
        const angle = Math.PI + (age / 5.2) * Math.PI * 4,
          top = game.world.ceiling,
          height = game.H - top - game.world.floorInset;
        storm(
          game,
          {
            x: game.W * (0.5 + Math.cos(angle) * 0.38),
            y: top + height * (0.5 + Math.sin(angle) * 0.34),
          },
          dt,
        );
      } else if (age >= 5.9) {
        this.whirling = null;
        changed = true;
      }
    }
    if (changed) game.onChange();
  }
}
