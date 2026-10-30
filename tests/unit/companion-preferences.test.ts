import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { booleanPreference } from '../../apps/web/src/lib/boolean-preference';
import {
  areCompanionsPeaceful,
  arePageCompanionsBlocked,
  peacefulCompanionStorageKey,
} from '../../apps/web/src/features/companions/page-companions/preferences';

describe('companion preference defaults', () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    vi.stubGlobal('window', new EventTarget());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts peacefully without blocking companions or writing a fake saved choice', () => {
    expect(areCompanionsPeaceful()).toBe(true);
    expect(arePageCompanionsBlocked()).toBe(false);
    expect(values.size).toBe(0);
  });
  it('respects an explicitly saved choice to enable battles', () => {
    values.set(peacefulCompanionStorageKey, 'false');
    expect(areCompanionsPeaceful()).toBe(false);
    values.set(peacefulCompanionStorageKey, 'true');
    expect(areCompanionsPeaceful()).toBe(true);
  });
  it('persists either choice across preference instances and falls back for invalid values', () => {
    const key = 'preference-test',
      preference = booleanPreference(key, true);
    preference.set(false);
    expect(booleanPreference(key, true).get()).toBe(false);
    preference.set(true);
    expect(booleanPreference(key, true).get()).toBe(true);
    values.set(key, 'invalid');
    expect(preference.get()).toBe(true);
  });
  it('keeps the peaceful default and working session toggles when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('Storage disabled');
      },
      setItem: () => {
        throw new Error('Storage disabled');
      },
    });
    const preference = booleanPreference('private-preference', true);
    expect(preference.get()).toBe(true);
    preference.set(false);
    expect(preference.get()).toBe(false);
    preference.set(true);
    expect(preference.get()).toBe(true);
  });
});
