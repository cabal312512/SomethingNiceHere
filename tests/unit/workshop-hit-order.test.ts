import { expect, it, vi } from 'vitest';
import { Game } from '../../apps/web/src/features/game/core/game.js';
import { EntityDamage } from '../../apps/web/src/features/entities/damage';

it('workshop settles protection before actor reactions, structural changes and particles', () => {
  const vitality = new EntityDamage();
  const entity = {
    id: 1,
    workshopActor: true,
    hp: 1000,
    flash: 0,
    color: '#fff',
    material: 'cloth',
  };
  vitality.bind('1', entity, { maxHp: 1000 });
  const hurt = vi.fn(() => expect(entity.hp).toBe(900));
  const game = {
    entities: new Map([[1, entity]]),
    vitality,
    time: 1,
    actorWorld: { canHurt: () => true, hurt },
    wakeStructure: vi.fn(),
    fx: { burst: vi.fn() },
  };
  const damage = (
    Game.prototype as unknown as {
      damage: (
        target: typeof entity,
        amount: number,
        point: { x: number; y: number },
      ) => void;
    }
  ).damage;
  vitality.statuses.grantInvulnerability('1', 'test');
  damage.call(game, entity, 100, { x: 0, y: 0 });
  expect(entity.hp).toBe(1000);
  expect(entity.flash).toBe(0);
  expect(hurt).not.toHaveBeenCalled();
  expect(game.wakeStructure).not.toHaveBeenCalled();
  expect(game.fx.burst).not.toHaveBeenCalled();
  vitality.statuses.revokeInvulnerability('1', 'test');
  damage.call(game, entity, 100, { x: 0, y: 0 });
  expect(hurt).toHaveBeenCalledOnce();
  expect(game.fx.burst).toHaveBeenCalledOnce();
  expect(entity.flash).toBe(1);
});
