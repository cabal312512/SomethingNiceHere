export type Material =
  | 'candy'
  | 'glass'
  | 'rubber'
  | 'wood'
  | 'jelly'
  | 'clay'
  | 'foam'
  | 'superball'
  | 'ice';
export type Tool =
  | 'hand'
  | 'knife'
  | 'hammer'
  | 'bomb'
  | 'laser'
  | 'vortex'
  | 'megabomb'
  | 'storm'
  | 'crusher'
  | 'press';
export type Preset =
  | 'welcome'
  | 'glass'
  | 'jelly'
  | 'balls'
  | 'castle'
  | 'space'
  | 'clay'
  | 'orbit'
  | 'carnival';
export type Shape = 'circle' | 'square' | 'triangle' | 'hexagon';
export type Size = 'small' | 'medium' | 'large';
export class Game {
  readonly vitality: import('../../entities/damage').EntityDamage;
  constructor(
    canvas: HTMLCanvasElement,
    settings?: {
      sound?: boolean;
      lowPower?: boolean;
      entryMushroom?: boolean;
      profile?: 'entry' | 'workshop';
      locale?: Locale;
      random?: () => number;
      onActors?: (actors: WorkshopActorView[]) => void;
    },
  );
  audio: {
    setEnabled(value: boolean): void;
    init(): void;
  };
  tool: Tool;
  autoSpawn: boolean;
  slow: boolean;
  onChange: () => void;
  companionRoster: WorkshopCompanionRoster;
  getActorPositions(): {
    kind: CompanionKind;
    x: number;
    y: number;
  }[];
  setTool(tool: Tool): boolean;
  loadPreset(preset: Preset | 'entry'): void;
  addEntryToy(): void;
  setEntryMushroom(visible: boolean): void;
  readonly entryEffects: { megabomb: boolean; storm: boolean };
  triggerEntryEffect(tool: 'megabomb' | 'storm'): boolean;
  setGravity(x: number, y: number): void;
  queueSpawn(options: {
    material: Material;
    shape: Shape;
    size: Size | number;
    count: number;
  }): void;
  clear(): void;
  randomSpawn(count?: number): void;
  setAutoSpawn(enabled: boolean): void;
  setSlow(enabled: boolean): void;
  startToyRain(): void;
  spawnRingPlanet(): unknown;
  spawnCurio(kind: 'snowglobe' | 'jellyfish'): unknown;
  startBloomShow(): boolean;
  readonly bloomShowActive: boolean;
  spawnFlyingSaucer(): unknown;
  spawnEggBatch(kind: 'rocket' | 'flower' | 'mushroom'): unknown;
  pause(reason: string): void;
  renderOnce(): void;
  resume(reason: string): void;
  dispose(): void;
  setLocale(locale: Locale): void;
  bindActor(id: number, node: HTMLElement | null): void;
  bindActorBubble(id: number, node: HTMLElement | null): void;
  nudgeActor(id: number, key: string): void;
}
import type { Locale } from '@snh/contracts';
import type { WorkshopActorView } from '../WorkshopActors';
import type { CompanionKind } from '@snh/contracts/companions';
import type { WorkshopCompanionRoster } from '../workshop-companion-roster';
