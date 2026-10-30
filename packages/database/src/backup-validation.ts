import { createHash } from 'node:crypto';
import { DomainError } from '@snh/domain/errors';
import type { SiteSnapshot } from '@snh/domain/backup';

export type Shape =
  | 'string'
  | 'boolean'
  | 'integer'
  | 'percentage'
  | 'uuid'
  | 'json'
  | { enum: readonly string[] }
  | { array: Shape }
  | { object: Record<string, Shape>; optional?: readonly string[] }
  | { nullable: Shape };

export const text: Shape = 'string';
export const integer: Shape = 'integer';
export const uuid: Shape = 'uuid';
export const bool: Shape = 'boolean';
export const nullable = (shape: Shape): Shape => ({ nullable: shape });
export const array = (shape: Shape): Shape => ({ array: shape });
export const enumeration = (...values: string[]): Shape => ({ enum: values });
export const object = (
  properties: Record<string, Shape>,
  optional: string[] = [],
): Shape => ({ object: properties, optional });

export const status = enumeration(
  'pending',
  'published',
  'rejected',
  'hidden',
  'deleted',
);
export const locale = enumeration('zh', 'en', 'ja', 'ko', 'other');
export const kind = enumeration('borrow', 'found', 'patch', 'letter');
export const scope = enumeration('mood', 'category', 'condition');
export const provenance = object({
  origin: enumeration('seed', 'admin', 'user', 'system', 'unknown', 'test'),
  adminEdited: bool,
  editedAt: nullable(integer),
});
export const geo = object({ country: text, region: text }, [
  'country',
  'region',
]);
export const origin = object(
  { country: text, region: text, label: text, custom: bool },
  ['country', 'region', 'label', 'custom'],
);
export const terms = object({
  mood: array(text),
  category: array(text),
  condition: array(text),
});
export const profile = object(
  {
    origin: object(
      { mode: enumeration('auto', 'custom', 'hidden'), label: text },
      ['mode', 'label'],
    ),
    terms,
    termLinks: array(object({ scope, term: text, target: nullable(text) })),
  },
  ['origin', 'terms', 'termLinks'],
);
export const actor = object({
  id: text,
  username: text,
  role: enumeration('owner', 'moderator'),
});
const moduleControl = object({ enabled: bool, submissions: bool });
const previousConfigFields = {
  readOnly: bool,
  submissions: bool,
  modules: object({
    borrow: moduleControl,
    found: moduleControl,
    patch: moduleControl,
    letter: moduleControl,
  }),
};
const previousConfig = object(
  previousConfigFields,
  Object.keys(previousConfigFields),
);
const discoveryConfig = object(
  {
    ...previousConfigFields,
    sameLanguagePercent: 'percentage',
  },
  [...Object.keys(previousConfigFields), 'sameLanguagePercent'],
);
export const config = object(
  {
    ...previousConfigFields,
    sameLanguagePercent: 'percentage',
    registrationEnabled: bool,
    journalEnabled: bool,
  },
  [
    ...Object.keys(previousConfigFields),
    'sameLanguagePercent',
    'registrationEnabled',
    'journalEnabled',
  ],
);
export const reasonDetails = array(
  object({ reason: text, createdAt: integer }),
);
export const contentFields: Record<string, Shape> = {
  title: text,
  body: text,
  bug: text,
  moods: array(text),
  category: text,
  minutes: integer,
  cost: integer,
  energy: enumeration('low', 'medium'),
  outdoors: bool,
  condition: text,
  seed: bool,
  seedBatch: text,
  letterToSelf: bool,
  categoryTags: array(text),
  conditionTags: array(text),
  reviewFlags: array(text),
  topics: terms,
  originSnapshot: nullable(origin),
};
export const contentOptional = [
  'reviewFlags',
  'topics',
  'originSnapshot',
  'seedBatch',
  'letterToSelf',
  'categoryTags',
  'conditionTags',
];
export const payload = object(contentFields, contentOptional);
export const translations = object({ zh: text, en: text, ja: text, ko: text }, [
  'zh',
  'en',
  'ja',
  'ko',
]);

export function invalid(): never {
  // Do not include uploaded values or secrets in validation errors.
  throw new DomainError('BACKUP_INVALID', 400);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function safeJson(value: unknown, depth = 0): void {
  if (depth > 100) invalid();
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'string') {
    if (value.includes('\0')) invalid();
    return;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) invalid();
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1) invalid();
    for (let index = 0; index < value.length; index++) {
      const property = Object.getOwnPropertyDescriptor(value, String(index));
      if (!property?.enumerable || !('value' in property)) invalid();
      safeJson(property.value, depth + 1);
    }
    return;
  }
  if (!isRecord(value)) invalid();
  for (const key of Reflect.ownKeys(value)) {
    if (
      typeof key !== 'string' ||
      ['__proto__', 'constructor', 'prototype'].includes(key)
    )
      invalid();
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (!property?.enumerable || !('value' in property)) invalid();
    safeJson(property.value, depth + 1);
  }
}

export function check(
  value: unknown,
  shape: Shape,
  allowOptionalUndefined = false,
): void {
  if (shape === 'json') {
    safeJson(value);
    return;
  }
  if (shape === 'string') {
    if (typeof value !== 'string' || value.includes('\0')) invalid();
    return;
  }
  if (shape === 'boolean') {
    if (typeof value !== 'boolean') invalid();
    return;
  }
  if (shape === 'integer') {
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) invalid();
    return;
  }
  if (shape === 'percentage') {
    if (
      typeof value !== 'number' ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      value > 100
    )
      invalid();
    return;
  }
  if (shape === 'uuid') {
    if (
      typeof value !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(
        value,
      )
    )
      invalid();
    return;
  }
  if ('nullable' in shape) {
    if (value !== null) check(value, shape.nullable, allowOptionalUndefined);
    return;
  }
  if ('enum' in shape) {
    if (typeof value !== 'string' || !shape.enum.includes(value)) invalid();
    return;
  }
  if ('array' in shape) {
    if (!Array.isArray(value)) invalid();
    for (const item of value) check(item, shape.array, allowOptionalUndefined);
    return;
  }
  if (!isRecord(value)) invalid();
  for (const key of Object.keys(value))
    if (!Object.hasOwn(shape.object, key)) invalid();
  for (const [key, field] of Object.entries(shape.object)) {
    if (!Object.hasOwn(value, key)) {
      if (!shape.optional?.includes(key)) invalid();
    } else if (!(
      allowOptionalUndefined &&
      value[key] === undefined &&
      shape.optional?.includes(key)
    ))
      check(value[key], field, allowOptionalUndefined);
  }
}

export function schemaFingerprints(
  description: unknown,
): readonly [string, ...string[]] {
  const hash = (serialized: string) =>
    createHash('sha256').update(serialized).digest('hex');
  const deliveryKeys = ['seedBatch', 'letterToSelf', 'categoryTags', 'conditionTags'];
  const withoutDelivery = JSON.stringify(description, (key, value) =>
    deliveryKeys.includes(key)
      ? undefined
      : Array.isArray(value)
        ? value.filter(
            (v) => typeof v !== 'string' || !deliveryKeys.includes(v),
          )
        : value,
  );
  const priorDelivery =
    withoutDelivery !== JSON.stringify(description)
      ? schemaFingerprints(JSON.parse(withoutDelivery))
      : [];
  const beforeFeatureControls = JSON.stringify(description).replaceAll(
    JSON.stringify(config),
    JSON.stringify(discoveryConfig),
  );
  const priorFeatureControls =
    beforeFeatureControls !== JSON.stringify(description)
      ? schemaFingerprints(JSON.parse(beforeFeatureControls))
      : [];
  const canvasNames = ['shared_canvas', 'canvas_objects', 'canvas_snapshots'];
  const withoutCanvas = JSON.stringify(description, (key, value) =>
    canvasNames.includes(key)
      ? undefined
      : Array.isArray(value)
        ? value.filter(
            (v) =>
              !(isRecord(v) && canvasNames.includes(String(v.name))) &&
              !(Array.isArray(v) && canvasNames.includes(String(v[0]))),
          )
        : value,
  );
  const priorCanvas =
    withoutCanvas !== JSON.stringify(description)
      ? schemaFingerprints(JSON.parse(withoutCanvas))
      : [];
  // Accept known additive versions: content languages, discovery preference,
  // and the relay table. Every uploaded row still uses the current validators.
  const previousLocale = enumeration('zh', 'en', 'ja', 'ko');
  const existing: [string, ...string[]] = [
    hash(JSON.stringify(description)),
    hash(
      JSON.stringify(description, (_key, value) =>
        value === locale
          ? previousLocale
          : value === config
            ? previousConfig
            : value,
      ),
    ),
    hash(
      JSON.stringify(description, (key, value) =>
        key === 'relay_workspace'
          ? undefined
          : Array.isArray(value)
            ? value.filter((v) => !isRecord(v) || v.name !== 'relay_workspace')
            : value,
      ),
    ),
    hash(
      JSON.stringify(description, (key, value) =>
        key === 'relay_workspace'
          ? undefined
          : value === locale
            ? previousLocale
            : value === config
              ? previousConfig
              : Array.isArray(value)
                ? value.filter(
                    (v) => !isRecord(v) || v.name !== 'relay_workspace',
                  )
                : value,
      ),
    ),
  ];
  // Journal is additive. Recreate the exact older descriptions (including
  // their ordering) so existing downloadable backups remain restorable.
  const withoutJournal = JSON.parse(
    JSON.stringify(description, (key, value) =>
      key === 'journal_entries'
        ? undefined
        : Array.isArray(value)
          ? value.filter(
              (v) =>
                !(isRecord(v) && v.name === 'journal_entries') &&
                !(Array.isArray(v) && v[0] === 'journal_entries'),
            )
          : value,
    ),
  );
  const previous = JSON.stringify(withoutJournal);
  const oldCurrent = hash(previous);
  const oldLocale = hash(
    previous
      .replaceAll(JSON.stringify(locale), JSON.stringify(previousLocale))
      .replaceAll(JSON.stringify(config), JSON.stringify(previousConfig)),
  );
  const noRelay = (serialized: string) =>
    JSON.stringify(JSON.parse(serialized), (key, value) =>
      key === 'relay_workspace'
        ? undefined
        : Array.isArray(value)
          ? value.filter((v) => !isRecord(v) || v.name !== 'relay_workspace')
          : value,
    );
  const withoutHabitats = JSON.stringify(description, (key, value) =>
    key === 'daily_habitats'
      ? undefined
      : Array.isArray(value)
        ? value.filter(
            (v) =>
              !(isRecord(v) && v.name === 'daily_habitats') &&
              !(Array.isArray(v) && v[0] === 'daily_habitats'),
          )
        : value,
  );
  const priorHabitats =
    withoutHabitats !== JSON.stringify(description)
      ? schemaFingerprints(JSON.parse(withoutHabitats))
      : [];
  return [
    ...existing,
    ...priorDelivery,
    ...priorFeatureControls,
    ...priorCanvas,
    ...priorHabitats,
    oldCurrent,
    oldLocale,
    hash(noRelay(previous)),
    hash(
      noRelay(
        previous
          .replaceAll(JSON.stringify(locale), JSON.stringify(previousLocale))
          .replaceAll(JSON.stringify(config), JSON.stringify(previousConfig)),
      ),
    ),
  ] as [string, ...string[]];
}

export function snapshotTables(
  value: SiteSnapshot,
  storage: SiteSnapshot['storage'],
  fingerprints: readonly string[],
  names: readonly string[],
): Map<string, Record<string, unknown>[]> {
  safeJson(value);
  check(
    value,
    object({
      storage: enumeration('postgres', 'local'),
      schema: text,
      tables: array(object({ name: text, rows: array('json') })),
    }),
  );
  if (value.storage !== storage || !fingerprints.includes(value.schema))
    throw new DomainError('BACKUP_INCOMPATIBLE', 400);
  const missing = names.filter(
    (name) => !value.tables.some((t) => t.name === name),
  );
  if (
    missing.length &&
    (value.schema === fingerprints[0] ||
      missing.some(
        (name) =>
          ![
            'shared_canvas',
            'canvas_objects',
            'canvas_snapshots',
            'relay_workspace',
            'journal_entries',
            'daily_habitats',
          ].includes(name),
      ))
  )
    invalid();
  if (value.tables.length !== names.length - missing.length) invalid();
  const tables = new Map<string, Record<string, unknown>[]>();
  for (const table of value.tables) {
    if (
      !names.includes(table.name) ||
      tables.has(table.name) ||
      !table.rows.every(isRecord)
    )
      invalid();
    tables.set(table.name, table.rows);
  }
  for (const name of missing) tables.set(name, []);
  return tables;
}

export function unique(
  rows: Record<string, unknown>[],
  columns: readonly string[],
): void {
  const seen = new Set<string>();
  for (const row of rows) {
    const values = columns.map((key) => row[key]);
    // PostgreSQL unique indexes allow multiple null values.
    if (values.some((value) => value === null || value === undefined)) continue;
    const key = JSON.stringify(values);
    if (seen.has(key)) invalid();
    seen.add(key);
  }
}

export function foreign(
  rows: Record<string, unknown>[],
  columns: readonly string[],
  parents: Record<string, unknown>[],
  references: readonly string[],
): void {
  const known = new Set(
    parents.map((row) =>
      JSON.stringify(references.map((column) => row[column])),
    ),
  );
  for (const row of rows) {
    const values = columns.map((column) => row[column]);
    if (values.some((value) => value === null || value === undefined)) continue;
    if (!known.has(JSON.stringify(values))) invalid();
  }
}
