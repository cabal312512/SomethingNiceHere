import type { EntityLife } from '../../entities/damage';
import type { PageCompanionWorld } from '../../companions/page-companions/world';
import type { PagePoint } from '../../companions/page-companions/obstacles';

/** A single owner changes physics adapters; identity, colour and health stay inside the core world. */
export interface HomeSproutPort {
  readonly canTravelSprout: boolean;
  readonly sproutOutside: boolean;
  readonly sproutTone: number;
  leaveSprout(): PagePoint | undefined;
  recallSprout(animate?: boolean): PagePoint | undefined;
  leaveCalculator?(): { from: PagePoint; life: EntityLife } | undefined;
  recallCalculator?(): void;
}

export class HomeSproutTravel {
  private owner?: HomeSproutPort;
  private next = Infinity;
  private calculatorArrival?: number;
  private ready = false;
  constructor(private random = Math.random) {}
  step(world: PageCompanionWorld, port: HomeSproutPort | null) {
    if (port !== this.owner) {
      if (this.owner?.sproutOutside) this.owner.recallSprout(false);
      this.owner?.recallCalculator?.();
      this.calculatorArrival = undefined;
      world.resetHome();
      this.owner = port ?? undefined;
      this.ready = false;
      this.next = Infinity;
    }
    if (!port) return;
    const calculator = world.actors.find((a) => a.kind === 'calculator');
    if (calculator?.visible && calculator.appearAt !== this.calculatorArrival) {
      this.calculatorArrival = calculator.appearAt;
      const departure = port.leaveCalculator?.();
      if (departure) world.adoptHomeCalculator(departure.from, departure.life);
    }
    if (!port.sproutOutside && !this.ready && port.canTravelSprout) {
      this.ready = true;
      this.next = world.time + 8000 + this.random() * 10000;
    }
    if (world.time < this.next || world.isHolding) return;
    this.next = world.time + 9000 + this.random() * 12000;
    if (port.sproutOutside) {
      if (this.random() >= 0.42) return;
      const to = port.recallSprout();
      if (to) world.returnHome(to);
    } else if (port.canTravelSprout && this.random() < 0.38) {
      const from = port.leaveSprout();
      if (from) {
        world.enterHome(from);
        this.next = world.time + 17000 + this.random() * 18000;
      }
    }
  }
  dispose(world: PageCompanionWorld) {
    if (this.owner?.sproutOutside) this.owner.recallSprout(false);
    this.owner?.recallCalculator?.();
    this.owner = undefined;
    world.resetHome();
  }
}
