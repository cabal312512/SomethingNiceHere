/** Independent invulnerability grants. Each owner revokes only its own source. Times are milliseconds. */
export class EntityProtection {
  private readonly grants = new Map<string, Map<string, number>>();
  grantInvulnerability(id: string, source: string, until = Infinity) {
    let sources = this.grants.get(id);
    if (!sources) this.grants.set(id, (sources = new Map()));
    sources.set(source, until);
  }
  revokeInvulnerability(id: string, source: string) {
    const sources = this.grants.get(id);
    sources?.delete(source);
    if (!sources?.size) this.grants.delete(id);
  }
  isInvulnerable(id: string, now: number) {
    const sources = this.grants.get(id);
    if (!sources) return false;
    for (const until of sources.values()) if (now < until) return true;
    return false;
  }
  nextExpiry(id: string, from: number, to: number) {
    let next = to;
    for (const until of this.grants.get(id)?.values() ?? [])
      if (until > from && until < next) next = until;
    return next;
  }
  prune(now: number) {
    for (const [id, sources] of this.grants) {
      for (const [source, until] of sources)
        if (now >= until) sources.delete(source);
      if (!sources.size) this.grants.delete(id);
    }
  }
  forget(id: string) {
    this.grants.delete(id);
  }
  clear() {
    this.grants.clear();
  }
}
