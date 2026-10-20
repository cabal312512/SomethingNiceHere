import type { Locale } from '@snh/contracts';
import type { CompanionKind } from '@snh/contracts/companions';
import type { World } from '../../game/core/physics.js';
import type { CompanionExpression } from '../../companions/companion-expressions';
import type { CoreEntity, CoreItem } from './core-types';
import type { EntityDamage } from '../../entities/damage';
export type SceneHost = {
  readonly size: number;
  readonly floor: number;
  readonly height: number;
  readonly time: number;
  readonly dt: number;
  readonly locale: Locale;
  readonly activity: 'playing' | 'done' | 'interrupted';
  readonly world: World;
  readonly vitality: EntityDamage;
  showImpact: (
    item: CoreItem,
    point: { x: number; y: number },
    speed: number,
  ) => void;
  random: () => number;
  items: Map<string, CoreItem>;
  cues: Set<number>;
  add: (
    entity: CoreEntity,
    x: number,
    y: number,
    fixed?: boolean,
    floats?: boolean,
  ) => CoreItem;
  guide: (id: string, x: number, y?: number) => void;
  unlock: (item: CoreItem) => void;
  expression: (item: CoreItem, expression: CompanionExpression) => void;
  say: (
    item: CoreItem | undefined,
    line: string,
    authored?: boolean,
  ) => boolean;
  finish: (final?: Partial<Record<CompanionKind, CompanionExpression>>) => void;
  changed: () => void;
};
