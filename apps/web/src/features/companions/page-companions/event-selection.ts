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
  { id: 'solo-visitor' },
  { id: 'pudding-hello' },
  { id: 'catch-a-star' },
  { id: 'sprout-follow' },
  { id: 'mushroom-watch' },
  { id: 'playful-bumps' },
  { id: 'none' },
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
  'solo-visitor': ['sprout', 'cloud'],
  'pudding-hello': ['pudding'],
  'catch-a-star': ['comet'],
  'sprout-follow': ['sprout'],
  'mushroom-watch': ['moss'],
  'playful-bumps': ['ember', 'pebble'],
  none: [],
} as const satisfies Record<PageEventId, readonly CompanionKind[]>;

/** Extra residents belong to the page layer, never to an authored performance's cast. */
const encounterCasts = {
  'companion-battle': [...pageEventCasts['companion-battle'], 'calculator'],
  'bring-a-friend': [...pageEventCasts['bring-a-friend'], 'calculator'],
  'endless-chase': [...pageEventCasts['endless-chase'], 'calculator'],
  'brothers-tug': [...pageEventCasts['brothers-tug'], 'calculator'],
  'solo-visitor': [...pageEventCasts['solo-visitor'], 'calculator'],
} as const;
export const pageEncounterEvents = Object.keys(encounterCasts) as PageEventId[];
export const pageEventDisplayCasts = { ...pageEventCasts, ...encounterCasts };

export function choosePageEvent(
  random: () => number = Math.random,
  peaceful = false,
) {
  const choices = peaceful
    ? pageEventChoices.filter(
        ({ id }) => id !== 'companion-battle' && id !== 'calculator-ambush',
      )
    : pageEventChoices;
  const index = Math.min(
    choices.length - 1,
    Math.max(0, Math.floor(random() * choices.length)),
  );
  return choices[index]!.id;
}
