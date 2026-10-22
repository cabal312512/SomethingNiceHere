import { buffAttributes, clampDefense } from '@snh/contracts/entity-attributes';

export type BuffKind = keyof typeof buffAttributes;
export type BuffState = {
  kind: BuffKind;
  start: number;
  end: number;
  ticked: number;
};
export type ElectricBuffFlash = {
  entity?: string;
  actor?: string;
  x: number;
  y: number;
  size: number;
  start: number;
  angle?: number;
};

/** Per-world transient buffs. One slot per kind/entity, independent of skill owners and persistence. */
export class EntityBuffs {
  private readonly members = new Map<string, Map<BuffKind, BuffState>>();
  readonly electric: ElectricBuffFlash[] = [];
  get empty() {
    return this.members.size === 0 && this.electric.length === 0;
  }
  add(id: string, kind: BuffKind, now: number) {
    let buffs = this.members.get(id);
    if (!buffs) this.members.set(id, (buffs = new Map()));
    buffs.set(kind, {
      kind,
      start: now,
      end: now + buffAttributes[kind].duration,
      ticked: now,
    });
  }
  has(id: string, kind: BuffKind, now: number) {
    return !!this.get(id, kind, now);
  }
  get(id: string, kind: BuffKind, now: number) {
    const buff = this.members.get(id)?.get(kind);
    return buff && now >= buff.start && now < buff.end ? buff : undefined;
  }
  remove(id: string, kind: BuffKind) {
    const buffs = this.members.get(id);
    buffs?.delete(kind);
    if (!buffs?.size) this.members.delete(id);
  }
  active(id: string, now: number): readonly BuffState[] {
    return [...(this.members.get(id)?.values() ?? [])].filter(
      (b) => now >= b.start && now < b.end,
    );
  }
  defense(id: string, base: number, now: number) {
    let multiplier = 1;
    for (const buff of this.members.get(id)?.values() ?? [])
      if (now >= buff.start && now < buff.end)
        multiplier *= buffAttributes[buff.kind].defense;
    return clampDefense(base * multiplier);
  }
  tryBurn(id: string, now: number, seconds: number, random: () => number) {
    const chance =
      1 -
      Math.exp(-buffAttributes.burning.chancePerSecond * Math.max(0, seconds));
    if (random() >= chance) return false;
    // Refresh without losing an unprocessed portion of the previous damage interval.
    const old = this.members.get(id)?.get('burning');
    if (old && old.end > now) old.end = now + buffAttributes.burning.duration;
    else this.add(id, 'burning', now);
    return true;
  }
  tryElectric(
    id: string,
    now: number,
    visual: Omit<ElectricBuffFlash, 'start' | 'entity'>,
    random: () => number,
    chance: number = buffAttributes.electrified.chance,
  ) {
    if (chance <= 0) return false;
    if (chance < 1 && random() >= chance) return false;
    this.add(id, 'electrified', now);
    this.electric.push({ ...visual, entity: id, start: now });
    if (this.electric.length > 32)
      this.electric.splice(0, this.electric.length - 32);
    return true;
  }
  /** Integrate periodic damage over exact active intervals, including expiry-crossing frames. */
  step(
    now: number,
    periodic?: (
      id: string,
      amount: number,
      time: number,
      from: number,
      to: number,
    ) => void,
  ) {
    for (const [id, buffs] of this.members) {
      const burning = buffs.get('burning');
      if (burning) {
        const end = Math.min(now, burning.end);
        let from = burning.ticked;
        while (periodic && from < end) {
          let to = end;
          for (const other of buffs.values()) {
            if (other.start > from && other.start < to) to = other.start;
            if (other.end > from && other.end < to) to = other.end;
          }
          periodic(
            id,
            ((to - from) * buffAttributes.burning.damagePerSecond) / 1000,
            (to + from) / 2,
            from,
            to,
          );
          from = to;
        }
        burning.ticked = Math.max(burning.ticked, end);
      }
      for (const [kind, buff] of buffs) if (now >= buff.end) buffs.delete(kind);
      if (!buffs.size) this.members.delete(id);
    }
    let count = 0;
    for (const flash of this.electric)
      if (now - flash.start < buffAttributes.electrified.visualDuration)
        this.electric[count++] = flash;
    this.electric.length = count;
  }
  follow(id: string, x: number, y: number) {
    for (const flash of this.electric)
      if (flash.entity === id) {
        flash.x = x;
        flash.y = y;
      }
  }
  forget(id: string) {
    this.members.delete(id);
    for (let n = this.electric.length - 1; n >= 0; n--)
      if (this.electric[n]!.entity === id) this.electric.splice(n, 1);
  }
  clear() {
    this.members.clear();
    this.electric.length = 0;
  }
}
