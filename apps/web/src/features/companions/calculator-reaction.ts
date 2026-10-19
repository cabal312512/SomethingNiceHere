/** An occasional short propulsion fault, stored on the actual local entity. */
export class CalculatorReaction {
  until = 0;
  private nextRoll = 0;
  hit(now: number, random: () => number = Math.random) {
    if (now < this.nextRoll) return false;
    this.nextRoll = now + 950;
    if (random() >= 0.085) return false;
    this.until = now + 1000;
    return true;
  }
  active(now: number) {
    return now < this.until;
  }
}
const physicalReactions = new WeakMap<object, CalculatorReaction>();
export function calculatorReaction(entity: object) {
  let state = physicalReactions.get(entity);
  if (!state) {
    state = new CalculatorReaction();
    physicalReactions.set(entity, state);
  }
  return state;
}
