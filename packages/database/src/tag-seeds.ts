import presets from './preset-tags.json';
import {
  normalizeTerm,
  profileSchema,
  type TagRecord,
  type Session,
  type ContentRecord,
} from '@snh/contracts';
import { draftTag } from '@snh/domain/tags';

export function seedTags(): TagRecord[] {
  return presets.map((row) => ({
    ...row,
    scope: row.scope as TagRecord['scope'],
    locale: 'zh',
    normalized: normalizeTerm(row.label),
    aliases: row.aliases ?? [],
    status: 'published',
    reviewFlags: [],
    createdAt: 1790396102400,
    updatedAt: 1790396102400,
    version: 0,
    provenance: { origin: 'seed', adminEdited: false, editedAt: null },
  }));
}
export function legacyTags(
  sessions: Pick<Session, 'profile'>[],
  content: Pick<
    ContentRecord,
    'moods' | 'category' | 'condition' | 'locale'
  >[] = [],
): TagRecord[] {
  const known = new Set(
    seedTags().map((row) => `${row.scope}:${row.normalized}`),
  );
  const rows: TagRecord[] = [];
  const collect = (
    scope: TagRecord['scope'],
    label: string,
    locale: TagRecord['locale'],
  ) => {
    const key = `${scope}:${normalizeTerm(label)}`;
    if (normalizeTerm(label) && !known.has(key)) {
      known.add(key);
      rows.push(draftTag(scope, label, locale, 'user'));
    }
  };
  for (const session of sessions) {
    const profile = profileSchema.parse(session.profile ?? {});
    for (const scope of ['mood', 'category', 'condition'] as const) {
      for (const label of profile.terms[scope]) {
        collect(scope, label, 'zh');
      }
    }
  }
  for (const post of content) {
    for (const value of post.moods ?? [])
      if (value.startsWith('custom:'))
        collect('mood', value.slice(7), post.locale);
    if (post.category?.startsWith('custom:'))
      collect('category', post.category.slice(7), post.locale);
    if (post.condition?.startsWith('custom:'))
      collect('condition', post.condition.slice(7), post.locale);
  }
  return rows;
}
