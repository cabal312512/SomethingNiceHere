import type { CompanionKind } from '@snh/contracts/companions';

export const pageEventChoices = [
  { id: 'bring-a-friend' },
  { id: 'endless-chase' },
  { id: 'brothers-tug' },
  { id: 'companion-battle' },
  { id: 'cloud-patrol' },
  { id: 'lantern-walk' },
  { id: 'quiet-pair' },
  { id: 'calculator-ambush' },
] as const;
export type PageEventId = (typeof pageEventChoices)[number]['id'];
export const pageEventCasts = {
  'bring-a-friend': ['sprout', 'comet', 'ember', 'plum'],
  'endless-chase': ['comet', 'sprout', 'cloud'],
  'brothers-tug': ['pebble', 'tide', 'comet', 'sprout'],
  'companion-battle': ['sprout', 'ember', 'comet'],
  'cloud-patrol': ['sprout', 'cloud'],
  'lantern-walk': ['lantern', 'moss'],
  'quiet-pair': ['ember', 'plum'],
  'calculator-ambush': ['sprout', 'comet', 'calculator'],
} as const satisfies Record<PageEventId, readonly CompanionKind[]>;

export function choosePageEvent(random: () => number = Math.random) {
  const index = Math.min(
    pageEventChoices.length - 1,
    Math.max(0, Math.floor(random() * pageEventChoices.length)),
  );
  return pageEventChoices[index]!.id;
}
