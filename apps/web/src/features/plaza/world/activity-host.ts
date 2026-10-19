import type { CompanionExpression } from '../../companions/companion-expressions';
import type { CoreItem } from './core-types';
import type { SceneHost } from './scene-host';

/** Shared services for the two original activities; entity state stays in the world snapshot. */
export type ActivityHost = Pick<
  SceneHost,
  | 'time'
  | 'dt'
  | 'height'
  | 'locale'
  | 'activity'
  | 'items'
  | 'world'
  | 'cues'
  | 'guide'
  | 'unlock'
  | 'expression'
  | 'finish'
> & {
  readonly size: number;
  readonly floor: number;
  cue(id: number, at: number, run: () => void): void;
  speak(item: CoreItem | undefined, line: number, authored?: boolean): boolean;
  hop(
    actors: (CoreItem | undefined)[],
    power: number,
    expression?: CompanionExpression,
  ): void;
  effect(item: CoreItem): void;
  burst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
  ): void;
  interrupt(): void;
  held(item: CoreItem): boolean;
  clearReply(): void;
  delaySpeech(until: number): void;
  supports(): void;
};
