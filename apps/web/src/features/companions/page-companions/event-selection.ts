import type { CompanionKind } from '@snh/contracts/companions';

export const emptyPageEventProbability = 0.2;
export const pageEventChoices = [
  { id: 'bring-a-friend', weight: 1 },
  { id: 'endless-chase', weight: 1 },
  { id: 'brothers-tug', weight: 1 },
  { id: 'companion-battle', weight: 1 },
  { id: 'cloud-patrol', weight: 1 },
] as const;
export type PageEventId = (typeof pageEventChoices)[number]['id'];
export const pageEventCasts = {
  'bring-a-friend': ['sprout', 'comet', 'ember', 'plum'],
  'endless-chase': ['comet', 'sprout', 'cloud'],
  'brothers-tug': ['pebble', 'tide', 'comet', 'sprout'],
  'companion-battle': ['sprout', 'ember', 'comet'],
  'cloud-patrol': ['sprout', 'cloud'],
} as const satisfies Record<PageEventId, readonly CompanionKind[]>;

export function choosePageEvent(random: () => number = Math.random) {
  const roll = random(),
    activeProbability = 1 - emptyPageEventProbability;
  if (roll >= activeProbability) return null;
  // Keep the empty probability fixed when more implemented events join the pool.
  let ticket =
    (roll / activeProbability) *
    pageEventChoices.reduce((sum, event) => sum + event.weight, 0);
  for (const event of pageEventChoices) {
    ticket -= event.weight;
    if (ticket < 0) return event.id;
  }
  return null;
}
