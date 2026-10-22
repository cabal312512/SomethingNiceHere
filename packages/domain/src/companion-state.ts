import {
  companionCatalog,
  collectibleCompanionKinds,
  emptyHabitat,
  normalizeHabitatState,
  piecesFor,
  type CompanionKind,
  type HabitatAction,
  type HabitatState,
  type HabitatObject,
} from '@snh/contracts/companions';
import { DomainError } from './errors';
import { objectHealth } from '@snh/contracts/entity-attributes';

export function chooseCompanion(
  random: () => number = Math.random,
  excluded: ReadonlySet<CompanionKind> = new Set(),
) {
  const pool = collectibleCompanionKinds.filter((k) => !excluded.has(k));
  if (!pool.length) throw new DomainError('COMPANION_LIMIT', 409);
  let target =
    random() * pool.reduce((n, k) => n + companionCatalog[k].weight, 0);
  for (const k of pool) {
    target -= companionCatalog[k].weight;
    if (target < 0) return k;
  }
  return pool.at(-1)!;
}
function synchronized(
  previous: HabitatState,
  input: Extract<HabitatAction, { action: 'sync' | 'break-machine' }>,
): HabitatState {
  const state = normalizeHabitatState(previous),
    next = normalizeHabitatState(input.state);
  if (input.version === null && state.draws === 0 && next.draws === 0)
    state.generation = next.generation;
  if (
    next.generation !== state.generation ||
    next.draws !== state.draws ||
    next.members.length !== state.members.length
  )
    throw new DomainError('VERSION_CONFLICT', 409);
  if (next.machine!.hp > state.machine!.hp)
    throw new DomainError('INVALID_INPUT', 400);
  for (const m of next.members) {
    const old = state.members.find((v) => v.id === m.id);
    if (!old || old.kind !== m.kind || m.hp > old.hp)
      throw new DomainError('INVALID_INPUT', 400);
  }
  for (const source of ['house', 'tree', 'flower', 'machine'] as const) {
    const old = state.objects.filter((o) => o.source === source),
      now = next.objects.filter((o) => o.source === source),
      whole = old.find((o) => o.kind !== 'piece');
    if (source === 'machine' && next.machine!.hp > 0) {
      if (now.length) throw new DomainError('INVALID_INPUT', 400);
      continue;
    }
    if (now.length === 1 && whole && now[0]!.kind === source) {
      if (
        now[0]!.id !== whole.id ||
        now[0]!.hp > whole.hp ||
        now[0]!.part !== 0
      )
        throw new DomainError('INVALID_INPUT', 400);
    } else if (
      now.length !== piecesFor(source) ||
      now.some(
        (o) =>
          o.kind !== 'piece' ||
          o.id !== `${source}-${o.part}` ||
          o.hp >
            (old.find((p) => p.id === o.id && p.kind === 'piece')?.hp ??
              objectHealth.fragment) ||
          o.part >= piecesFor(source),
      ) ||
      new Set(now.map((o) => o.part)).size !== now.length
    )
      throw new DomainError('INVALID_INPUT', 400);
  }
  return next;
}
export function changeHabitat(
  previous: HabitatState,
  input: HabitatAction,
  random: () => number = Math.random,
): HabitatState {
  if (input.action === 'reset') return emptyHabitat();
  if (input.action === 'sync') return synchronized(previous, input);
  const state =
    input.action === 'break-machine' || (input.action === 'draw' && input.state)
      ? synchronized(
          previous,
          input.action === 'break-machine'
            ? input
            : { ...input, action: 'sync', state: input.state! },
        )
      : normalizeHabitatState(previous);
  if (input.action === 'break-machine' && state.machine!.hp !== 0)
    throw new DomainError('INVALID_INPUT', 400);
  if (input.action === 'draw' && state.machine!.hp === 0)
    throw new DomainError('COMPANION_LIMIT', 409);
  const count = input.action === 'break-machine' ? 5 - state.draws : 1;
  if (state.draws + count > 5) throw new DomainError('COMPANION_LIMIT', 409);
  const excluded = new Set(state.members.map((m) => m.kind));
  for (let i = 0; i < count; i++) {
    const kind = chooseCompanion(random, excluded);
    excluded.add(kind);
    state.members.push({
      id: crypto.randomUUID(),
      kind,
      hp: companionCatalog[kind].hp,
      x: 350 + state.draws * 65,
      y: 780,
      angle: 0,
    });
    state.draws++;
  }
  return state;
}
export function brokenPieces(object: HabitatObject): HabitatObject[] {
  return Array.from({ length: piecesFor(object.source) }, (_, part) => ({
    id: `${object.source}-${part}`,
    kind: 'piece',
    source: object.source,
    part,
    hp: objectHealth.fragment,
    x: Math.max(30, Math.min(970, object.x + ((part % 3) - 1) * 45)),
    y: Math.max(30, Math.min(950, object.y - Math.floor(part / 3) * 40)),
    angle: part % 2 ? 12 : -12,
  }));
}
export { emptyHabitat };
