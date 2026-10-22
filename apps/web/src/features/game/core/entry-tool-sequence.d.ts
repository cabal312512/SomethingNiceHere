import type { PowerHost } from './workshop-powers.js';
export type EntrySequenceHost = PowerHost & {
  world: PowerHost['world'] & { ceiling: number; floorInset: number };
  preset: string;
  paused: boolean;
  random(): number;
  audio: { init(): void };
  onChange(): void;
};
export class EntryToolSequence {
  constructor(game: EntrySequenceHost);
  readonly active: { megabomb: boolean; storm: boolean };
  start(tool: 'megabomb' | 'storm'): boolean;
  step(dt: number): void;
  clear(): void;
}
