import {
  companionKinds,
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import type { CompanionExpression } from '../companions/CompanionArt';
import { workshopCast } from './scene-dialogue';

export type CompanionPlacement = 'inside' | 'outside' | 'absent';
export type CompanionInstance = {
  readonly id: string;
  readonly kind: CompanionKind;
  placement: CompanionPlacement;
  expression: CompanionExpression;
  tone: number;
};
export type CompanionHandoff = {
  kind: CompanionKind;
  from: 'inside' | 'outside';
  to: 'inside' | 'outside';
};

/** One logical companion per game session; physics worlds are replaceable adapters. */
export class WorkshopCompanionRoster {
  private members = new Map<CompanionKind, CompanionInstance>();
  private cast: CompanionKind[] = [];
  get insideKinds(): readonly CompanionKind[] {
    return this.cast;
  }
  readonly session = crypto.randomUUID();
  handoffs: CompanionHandoff[] = [];
  constructor() {
    for (const kind of companionKinds)
      this.members.set(kind, {
        id: `${this.session}:${kind}`,
        kind,
        placement: 'absent',
        expression: 'idle',
        tone: 0,
      });
  }
  get(kind: CompanionKind) {
    return this.members.get(kind)!;
  }
  setScene(preset: string) {
    this.handoffs = [];
    const inside = (this.cast = [...new Set(workshopCast[preset] ?? [])]);
    for (const member of this.members.values()) {
      const next: CompanionPlacement = inside.includes(member.kind)
        ? 'inside'
        : preset !== 'entry' && defaultFlyingCompanions.includes(member.kind)
          ? 'outside'
          : 'absent';
      if (
        member.placement !== 'absent' &&
        next !== 'absent' &&
        next !== member.placement
      )
        this.handoffs.push({
          kind: member.kind,
          from: member.placement,
          to: next,
        });
      member.placement = next;
    }
  }
  remember(kind: CompanionKind, expression: CompanionExpression, tone = 0) {
    Object.assign(this.get(kind), { expression, tone });
  }
}
