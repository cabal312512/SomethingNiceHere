import { describe, expect, it } from 'vitest';
import {
  registerPlazaVisit,
  visitCountKey,
  introductoryVisits,
} from '../../apps/web/src/features/plaza/world/scene-visits';
import { anotherScene } from '../../apps/web/src/features/plaza/world/scenes';

function store() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
describe('introductory homepage visits', () => {
  it('counts reloads and new documents towards the three introductory visits', () => {
    const local = store();
    expect(registerPlazaVisit(local)).toBe(1);
    expect(registerPlazaVisit(local)).toBe(2);
    expect(registerPlazaVisit(local)).toBe(3);
    expect(registerPlazaVisit(local)).toBe(4);
    expect(local.getItem(visitCountKey)).toBe('4');
    expect(introductoryVisits).toBe(3);
  });
  it('shares the document count across new tabs', () => {
    const local = store();
    registerPlazaVisit(local);
    expect(registerPlazaVisit(local)).toBe(2);
  });
  it('starts at one with corrupt counters or a cleared visit history', () => {
    const local = store();
    local.setItem(visitCountKey, 'NaN');
    expect(registerPlazaVisit(local)).toBe(1);
  });
  it('switches to a different available scene', () => {
    expect(anotherScene('meadow', () => 0.1)).toBe('beach');
    expect(anotherScene('beach', () => 0.5)).toBe('pond');
    expect(anotherScene('beach', () => 0.9)).toBe('raft');
  });
});
