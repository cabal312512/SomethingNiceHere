import { describe, it, expect } from 'vitest';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';
import {
  PageCardGeometry,
  walksOnCardTops,
} from '../../apps/web/src/features/companions/page-companions/card-geometry';
import { defaultFlyingCompanions } from '../../packages/contracts/src/companions';

const card = { x: 100, y: 300, width: 300, height: 240 };
function geometry() {
  const g = new PageCardGeometry();
  g.resize(900, 700, [card]);
  return g;
}
describe('page card collision policy', () => {
  it('keeps a pair on the same moving card without rerolling its seat during tab transitions', () => {
    const g = geometry(),
      support = {};
    const surfaces = [
      { ...card, identity: support },
      { x: 450, y: 350, width: 380, height: 250, identity: {} },
    ];
    g.resize(900, 700, surfaces);
    const random = () => 0.1;
    let seat = g.pairSeat(100, 60, random);
    expect(seat.support).toBe(support);
    const start = seat.x;
    for (let n = 1; n <= 40; n++) {
      g.resize(900, 700, [
        { ...surfaces[0]!, x: card.x + n, y: card.y - n },
        surfaces[1]!,
      ]);
      seat = g.pairSeat(
        100,
        60,
        () => {
          throw new Error('seat must not reroll');
        },
        seat,
      );
      expect(seat.support).toBe(support);
      expect(seat.x).toBeCloseTo(start + n);
      expect(seat.y).toBe(card.y - n);
    }
  });
  it('does not report support while a short hop is still lifting off', () => {
    const g = geometry(),
      b = Physics.Body.circle(500, 700 - 6 - 20, 20);
    b.vy = -60;
    expect(g.supports(b)).toBe(false);
    b.vy = 0;
    expect(g.supports(b)).toBe(true);
  });
  it('supports a falling walker on the upper edge, while passing upward through its bottom', () => {
    const g = geometry(),
      b = Physics.Body.circle(200, 270, 20);
    b.vy = 160;
    g.before(b);
    b.y = 290;
    g.land(b);
    expect(b.y).toBe(280);
    expect(b.vy).toBeLessThanOrEqual(0);
    b.y = 340;
    b.vy = -200;
    g.before(b);
    b.y = 290;
    g.land(b);
    expect(b.y).toBe(290);
  });
  it('has no side or lower face to block horizontal or upward travel', () => {
    const g = geometry(),
      b = Physics.Body.circle(80, 350, 20);
    b.vx = 300;
    g.before(b);
    b.x = 130;
    g.land(b);
    expect(b.x).toBe(130);
    expect(b.y).toBe(350);
    b.y = 560;
    b.vy = -400;
    g.before(b);
    b.y = 520;
    g.land(b);
    expect(b.y).toBe(520);
  });
  it('exempts all four flyers, including the calculator, and scopes temporary walking exceptions', () => {
    for (const kind of defaultFlyingCompanions)
      expect(walksOnCardTops(kind)).toBe(false);
    expect(walksOnCardTops('moss')).toBe(true);
    expect(walksOnCardTops('ember', new Set(['ember']))).toBe(false);
    expect(walksOnCardTops('ember')).toBe(true);
  });
  it('seats both visitors on one continuous card edge and excludes narrow gaps and physical scenes', () => {
    const g = new PageCardGeometry();
    g.resize(1000, 700, [
      { x: 20, y: 250, width: 110, height: 300 },
      { x: 230, y: 280, width: 400, height: 300 },
      { x: 700, y: 250, width: 280, height: 350, blocked: true },
    ]);
    for (const roll of [0, 0.2, 0.5, 0.8, 0.999]) {
      const seat = g.pairSeat(140, 60, () => roll);
      expect(seat.y).toBe(280);
      expect(seat.x - 70).toBeGreaterThanOrEqual(230);
      expect(seat.x + 70).toBeLessThanOrEqual(630);
    }
    const safe = g.project({ x: 800, y: 400 }, 50);
    expect(
      safe.x + 25 <= 700 ||
        safe.x - 25 >= 980 ||
        safe.y + 25 <= 250 ||
        safe.y - 25 >= 600,
    ).toBe(true);
  });
});
