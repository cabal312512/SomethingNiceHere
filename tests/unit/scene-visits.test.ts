import { describe, expect, it } from 'vitest';
import {
  registerPlazaVisit,
  visitCountKey,
  currentVisitKey,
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
  it('counts new document visits and keeps reloads in the same visit', () => {
    const local = store(),
      session = store();
    expect(registerPlazaVisit(local, session, false)).toBe(1);
    expect(registerPlazaVisit(local, session, true)).toBe(1);
    expect(registerPlazaVisit(local, session, true)).toBe(1);
    expect(registerPlazaVisit(local, session, false)).toBe(2);
    expect(local.getItem(visitCountKey)).toBe('2');
    expect(introductoryVisits).toBe(3);
  });
  it('starts a new visit in a new tab even if its session storage was copied', () => {
    const local = store(),
      session = store();
    registerPlazaVisit(local, session, false);
    expect(registerPlazaVisit(local, session, false)).toBe(2);
  });
  it('starts at one with corrupt counters or a cleared visit history', () => {
    const local = store(),
      session = store();
    local.setItem(visitCountKey, 'NaN');
    session.setItem(currentVisitKey, '50');
    expect(registerPlazaVisit(local, session, true)).toBe(1);
  });
  it('switches to a different available scene', () => {
    expect(anotherScene('meadow', () => 0.1)).toBe('beach');
    expect(anotherScene('beach', () => 0.5)).toBe('pond');
    expect(anotherScene('beach', () => 0.9)).toBe('raft');
  });
});
