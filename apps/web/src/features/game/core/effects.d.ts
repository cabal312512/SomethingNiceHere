export type PowerLight = {
  x: number;
  y: number;
  radius: number;
  phase: number;
  life: number;
  max: number;
};
export class Effects {
  constructor(maxParticles?: number);
  blooms: PowerLight[];
  winds: PowerLight[];
  bloom(x: number, y: number, radius: number, limit?: number): void;
  wind(x: number, y: number, radius: number, phase: number): void;
  update(dt: number, height: number): void;
  clear(): void;
}
