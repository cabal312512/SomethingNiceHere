import { normalizeTerm, type TagRecord } from '@snh/contracts';
import { DomainError } from '@snh/domain/errors';
import {
  draftTag,
  editedTag,
  publicTag,
  type TagRepository,
} from '@snh/domain/tags';

export function memoryTags(
  get: () => TagRecord[],
  persist: () => Promise<void>,
): TagRepository {
  const unique = (row: TagRecord) => {
    if (
      get().some(
        (other) =>
          other.id !== row.id &&
          other.scope === row.scope &&
          (other.normalized === row.normalized || other.value === row.value),
      )
    )
      throw new DomainError('TAG_EXISTS', 409);
  };
  return {
    async published() {
      return get()
        .filter((row) => row.status === 'published')
        .map(publicTag);
    },
    async list(query) {
      const q = normalizeTerm(query.q);
      const items = get().filter(
        (row) =>
          (!query.scope || row.scope === query.scope) &&
          (query.status === 'all' || row.status === query.status) &&
          (!q ||
            [
              row.label,
              row.value,
              ...row.aliases,
              ...Object.values(row.translations),
            ].some((v) => normalizeTerm(v).includes(q))),
      );
      items.sort((a, b) =>
        query.sort === 'oldest'
          ? a.createdAt - b.createdAt
          : query.sort === 'label'
            ? a.label.localeCompare(b.label)
            : query.sort === 'status'
              ? a.status.localeCompare(b.status) || b.updatedAt - a.updatedAt
              : b.createdAt - a.createdAt,
      );
      return {
        items: structuredClone(
          items.slice((query.page - 1) * query.limit, query.page * query.limit),
        ),
        total: items.length,
        page: query.page,
        limit: query.limit,
      };
    },
    async suggest(input) {
      const existing = get().find(
        (row) =>
          row.scope === input.scope &&
          (row.normalized === normalizeTerm(input.value) ||
            row.value === `custom:${input.value}` ||
            [...Object.values(row.translations), ...row.aliases].some(
              (v) => normalizeTerm(v) === normalizeTerm(input.value),
            )),
      );
      if (existing) return structuredClone(existing);
      const row = draftTag(
        input.scope,
        input.value,
        input.locale,
        'user',
        input.target,
      );
      unique(row);
      get().push(row);
      await persist();
      return structuredClone(row);
    },
    async create(input) {
      const draft = draftTag(
        input.scope,
        input.label,
        input.locale,
        'admin',
        input.target,
      );
      const row = editedTag(draft, { ...input, version: 0 });
      row.version = 0;
      row.provenance = { ...draft.provenance };
      unique(row);
      get().push(row);
      await persist();
      return structuredClone(row);
    },
    async update(id, input) {
      const index = get().findIndex((row) => row.id === id);
      if (index < 0) throw new DomainError('NOT_FOUND', 404);
      const row = editedTag(get()[index]!, input);
      unique(row);
      get()[index] = row;
      await persist();
      return structuredClone(row);
    },
  };
}
