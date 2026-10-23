import type { EntrySequenceHost } from './entry-tool-sequence';
export class BloomShow {
  constructor(game: EntrySequenceHost);
  readonly active: boolean;
  start(): boolean;
  step(): void;
  clear(): void;
}
