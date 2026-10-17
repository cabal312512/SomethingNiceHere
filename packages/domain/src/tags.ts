import {
  normalizeTerm,
  sharedTagLinks,
  termLinkSchema,
  type TagRecord,
  type PublicTag,
  type TermLink,
  type TermScope,
  type Contribution,
  type TagQuery,
  type AdminTagInput,
  type UpdateTagInput,
} from '@snh/contracts';
import { DomainError } from './errors';
import { reviewFlags } from './moderation';

export interface TagRepository {
  published(): Promise<PublicTag[]>;
  list(query: TagQuery): Promise<{
    items: TagRecord[];
    total: number;
    page: number;
    limit: number;
  }>;
  suggest(input: {
    scope: TermScope;
    value: string;
    locale: TagRecord['locale'];
    target?: string | null;
  }): Promise<TagRecord>;
  create(input: AdminTagInput): Promise<TagRecord>;
  update(id: string, input: UpdateTagInput): Promise<TagRecord>;
}
export function publicTag(row: TagRecord): PublicTag {
  const { scope, value, label, translations, aliases, target } = row;
  return { scope, value, label, translations, aliases, target };
}
export function tagLinks(tags: PublicTag[]): TermLink[] {
  return sharedTagLinks(tags);
}
export function tagTarget(scope: TermScope, target: string | null | undefined) {
  return target == null
    ? null
    : termLinkSchema.parse({ scope, term: 'tag', target }).target;
}
export function tagFlags(
  input: Pick<AdminTagInput, 'label' | 'translations' | 'aliases'>,
) {
  return reviewFlags(
    [input.label, ...Object.values(input.translations), ...input.aliases].join(
      '\n',
    ),
  );
}
export function draftTag(
  scope: TermScope,
  label: string,
  locale: TagRecord['locale'],
  origin: TagRecord['provenance']['origin'],
  target: string | null = null,
): TagRecord {
  if (!normalizeTerm(label)) throw new DomainError('INVALID_INPUT', 400);
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    scope,
    value: `custom:${label}`,
    label,
    normalized: normalizeTerm(label),
    locale,
    translations: {},
    aliases: [],
    target: tagTarget(scope, target),
    status: 'pending',
    reviewFlags: reviewFlags(label),
    createdAt: now,
    updatedAt: now,
    version: 0,
    provenance: { origin, adminEdited: false, editedAt: null },
  };
}
export function editedTag(row: TagRecord, input: UpdateTagInput): TagRecord {
  if (!normalizeTerm(input.label)) throw new DomainError('INVALID_INPUT', 400);
  if (row.version !== input.version)
    throw new DomainError('VERSION_CONFLICT', 409);
  if (!row.value.startsWith('custom:') && input.status === 'deleted')
    throw new DomainError('PROTECTED_TAG', 409);
  if (!row.value.startsWith('custom:') && input.target !== row.value)
    throw new DomainError('PROTECTED_TAG', 409);
  const flags = tagFlags(input);
  if (input.status === 'published' && flags.length && !input.acknowledgeRisk)
    throw new DomainError('TAG_RISK_CONFIRMATION', 409);
  const now = Date.now();
  return {
    ...row,
    label: input.label,
    normalized: normalizeTerm(input.label),
    locale: input.locale,
    translations: input.translations,
    aliases: [...new Set(input.aliases)],
    target: tagTarget(row.scope, input.target),
    status: input.status,
    reviewFlags: flags,
    updatedAt: now,
    version: row.version + 1,
    provenance: { ...row.provenance, adminEdited: true, editedAt: now },
  };
}
export function assertApprovedTags(
  input: Pick<Contribution, 'kind' | 'moods' | 'category' | 'condition'>,
  tags: PublicTag[],
) {
  const scope =
    input.kind === 'found'
      ? 'category'
      : input.kind === 'letter'
        ? 'condition'
        : 'mood';
  const values =
    scope === 'category'
      ? [input.category]
      : scope === 'condition'
        ? [input.condition]
        : input.moods;
  if (
    values.some(
      (value) =>
        !tags.some((tag) => tag.scope === scope && tag.value === value),
    )
  )
    throw new DomainError('TAG_NOT_APPROVED', 400);
}
