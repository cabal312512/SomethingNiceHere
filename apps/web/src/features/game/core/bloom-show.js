import { bloom } from './workshop-powers.js';

/** Dense, finite fireworks on the existing simulation clock, including pause and cleanup. */
export class BloomShow {
  constructor(game) {
    this.game = game;
    this.clear();
  }
  clear() {
    this.sequence = null;
  }
  get active() {
    return this.sequence !== null;
  }
  start() {
    if (this.active || this.game.paused) return false;
    this.sequence = { started: this.game.time, emitted: 0 };
    this.game.audio.init();
    this.game.waitingForInput = false;
    this.game.onChange();
    return true;
  }
  step() {
    if (!this.sequence || this.game.paused) return;
    const game = this.game,
      sequence = this.sequence,
      age = game.time - sequence.started;
    while (sequence.emitted < 144 && age >= sequence.emitted / 24) {
      const index = sequence.emitted++,
        cell = (index * 17) % 40,
        x = ((cell % 8) + game.random()) / 8,
        y = (Math.floor(cell / 8) + game.random()) / 5;
      bloom(
        game,
        {
          x: game.W * (0.03 + x * 0.94),
          y:
            game.world.ceiling +
            (game.H - game.world.ceiling - game.world.floorInset) *
              (0.03 + y * 0.94),
        },
        28,
      );
    }
    if (age >= 7.2) {
      this.clear();
      game.onChange();
    }
  }
}
