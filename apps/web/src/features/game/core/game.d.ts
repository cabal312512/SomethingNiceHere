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
  | 'crusher';
export type Preset =
  'welcome' | 'glass' | 'jelly' | 'balls' | 'castle' | 'space' | 'clay';
export type Shape = 'circle' | 'square' | 'triangle' | 'hexagon';
export type Size = 'small' | 'medium' | 'large';
export class Game {
  constructor(
    canvas: HTMLCanvasElement,
    settings?: { sound?: boolean; reducedMotion?: boolean; lowPower?: boolean },
  );
  audio: { setEnabled(value: boolean): void; init(): void };
  tool: Tool;
  autoSpawn: boolean;
  onChange: () => void;
  setTool(tool: Tool): boolean;
  loadPreset(preset: Preset): void;
  setGravity(x: number, y: number): void;
  queueSpawn(options: {
    material: Material;
    shape: Shape;
    size: Size;
    count: number;
  }): void;
  clear(): void;
  randomSpawn(count?: number): void;
  setAutoSpawn(enabled: boolean): void;
  pause(reason: string): void;
  resume(reason: string): void;
  dispose(): void;
}
