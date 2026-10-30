import type { Contribution, ContentRecord } from '@snh/contracts';
import { DomainError } from './errors';

export function deliveryTime(
  input: Pick<Contribution, 'kind' | 'delayDays' | 'deliverAt'>,
  now: number,
) {
  if (input.kind !== 'letter') return now;
  if (input.deliverAt !== undefined) {
    if (input.deliverAt <= now || input.deliverAt > now + 36600 * 86400000)
      throw new DomainError('INVALID_INPUT', 400);
    return input.deliverAt;
  }
  return now + input.delayDays * 86400000;
}

export function visibleInPocket(
  row: Pick<ContentRecord, 'letterToSelf' | 'availableAt'>,
  now: number,
) {
  return !row.letterToSelf || row.availableAt <= now;
}
